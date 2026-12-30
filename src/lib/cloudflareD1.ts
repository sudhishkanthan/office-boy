import { Capacitor, CapacitorHttp } from '@capacitor/core';

export interface CloudflareD1Config {
  accountId: string;
  databaseId: string;
  apiToken: string;
  workerUrl?: string;
}

const HARDCODED_D1_CONFIG: CloudflareD1Config | null = {
  accountId: "f792658275b34ea68bc36c1cd5c996f1",
  databaseId: "9ede5505-b2f9-4685-83a3-520b845b8951",
  apiToken: (import.meta as any).env?.VITE_CLOUDFLARE_D1_TOKEN || "",
  workerUrl: ""
};
let activeD1MemoryConfig: CloudflareD1Config | null = null;

export const getD1Config = (): CloudflareD1Config | null => {
  if (activeD1MemoryConfig && ((activeD1MemoryConfig.accountId && activeD1MemoryConfig.databaseId && activeD1MemoryConfig.apiToken) || activeD1MemoryConfig.workerUrl)) {
    return activeD1MemoryConfig;
  }

  // 1. Try LocalStorage first (User saved config in UI)
  const localRaw = localStorage.getItem('cloudflare-d1-config');
  if (localRaw) {
    try {
      const parsed = JSON.parse(localRaw) as CloudflareD1Config;
      if (parsed && ((parsed.accountId && parsed.databaseId && parsed.apiToken) || parsed.workerUrl)) {
        activeD1MemoryConfig = parsed;
        return parsed;
      }
    } catch (e) {
      console.error("Failed to parse cloudflare-d1-config from localStorage", e);
    }
  }

  // 2. Try shared-credentials in localStorage
  const sharedRaw = localStorage.getItem('shared-credentials');
  if (sharedRaw) {
    try {
      const parsed = JSON.parse(sharedRaw);
      const d1 = parsed?.d1Config || parsed?.cloudflareD1Config;
      if (d1 && ((d1.accountId && d1.databaseId && d1.apiToken) || d1.workerUrl)) {
        activeD1MemoryConfig = d1;
        return d1;
      }
    } catch (e) {}
  }

  // 3. Environment Variables fallback
  const envConfig: CloudflareD1Config = {
    accountId: import.meta.env.VITE_CLOUDFLARE_ACCOUNT_ID || '',
    databaseId: import.meta.env.VITE_CLOUDFLARE_DATABASE_ID || '',
    apiToken: import.meta.env.VITE_CLOUDFLARE_API_TOKEN || '',
    workerUrl: import.meta.env.VITE_CLOUDFLARE_WORKER_URL || ''
  };

  if ((envConfig.accountId && envConfig.databaseId && envConfig.apiToken) || envConfig.workerUrl) {
    activeD1MemoryConfig = envConfig;
    return envConfig;
  }

  // 4. Hardcoded Fallback
  return HARDCODED_D1_CONFIG;
};

export const saveD1Config = (config: CloudflareD1Config): boolean => {
  try {
    activeD1MemoryConfig = config;
    localStorage.setItem('cloudflare-d1-config', JSON.stringify(config));
    return true;
  } catch (e) {
    console.error("Failed to save cloudflare-d1-config to localStorage", e);
    return false;
  }
};

export const isD1Initialized = (): boolean => {
  return !!getD1Config();
};

/**
 * Execute SQL query against Cloudflare D1 REST API or Cloudflare Worker
 */
export const executeD1Query = async (sql: string, params: any[] = []): Promise<any[]> => {
  const config = getD1Config();
  if (!config) {
    throw new Error("Cloudflare D1 configuration missing.");
  }

  let endpoint = '';
  let headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (config.workerUrl) {
    endpoint = config.workerUrl;
    if (config.apiToken) {
      headers['Authorization'] = `Bearer ${config.apiToken}`;
    }
  } else {
    endpoint = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/d1/database/${config.databaseId}/query`;
    headers['Authorization'] = `Bearer ${config.apiToken}`;
  }

  let resData: { ok: boolean; status: number; text?: string; error?: string };

  const electronAPI = (typeof window !== 'undefined' ? (window as any).electronAPI : null);
  if (electronAPI?.executeD1Query) {
    resData = await electronAPI.executeD1Query({ endpoint, headers, body: { sql, params } });
  } else if (Capacitor.isNativePlatform()) {
    try {
      const resp = await CapacitorHttp.post({
        url: endpoint,
        headers,
        data: { sql, params }
      });
      resData = {
        ok: resp.status >= 200 && resp.status < 300,
        status: resp.status,
        text: typeof resp.data === 'string' ? resp.data : JSON.stringify(resp.data)
      };
    } catch (e: any) {
      throw new Error(`Cloudflare D1 native mobile connection failed: ${e.message || String(e)}`);
    }
  } else {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ sql, params })
      });
      const text = await res.text();
      resData = { ok: res.ok, status: res.status, text };
    } catch (e: any) {
      throw new Error(`Cloudflare D1 connection failed [CORS/Network]: ${e.message || String(e)}`);
    }
  }

  if (!resData.ok) {
    throw new Error(`Cloudflare D1 Query Failed [${resData.status}]: ${resData.error || resData.text}`);
  }

  const body = JSON.parse(resData.text || '{}');
  if (body.errors && body.errors.length > 0) {
    throw new Error(`Cloudflare D1 Error: ${body.errors[0].message || JSON.stringify(body.errors)}`);
  }

  // Parse result rows from Cloudflare D1 format
  if (Array.isArray(body.result) && body.result.length > 0) {
    return body.result[0].results || [];
  } else if (body.results) {
    return body.results;
  }
  return [];
};

export interface SyncOperation {
  id: string;
  type: 'upsert' | 'delete';
  collection: string;
  docId: string;
  data?: any;
  companyId?: string | null;
  timestamp: number;
}

export type SyncStatus = 'online' | 'offline' | 'syncing' | 'error';
type SyncListener = (status: SyncStatus, pendingCount: number) => void;

let currentSyncStatus: SyncStatus = 'online';
const syncListeners: Set<SyncListener> = new Set();
let isFlushing = false;

export const getQueue = (): SyncOperation[] => {
  try {
    const raw = localStorage.getItem('office-boy-sync-queue');
    if (!raw) return [];
    const parsed: SyncOperation[] = JSON.parse(raw);
    // Sanitize any poisoned legacy items that exceed 400KB JSON payload
    const sanitized = parsed.filter(item => {
      try {
        const itemStr = JSON.stringify(item);
        if (itemStr.length > 400000) {
          console.warn(`[Sync Manager] Dropping legacy oversized queue item (${Math.round(itemStr.length / 1024)}KB) for ${item.collection}/${item.docId}`);
          return false;
        }
        return true;
      } catch (e) {
        return false;
      }
    });
    if (sanitized.length !== parsed.length) {
      localStorage.setItem('office-boy-sync-queue', JSON.stringify(sanitized));
    }
    return sanitized;
  } catch (e) {
    return [];
  }
};

export const saveQueue = (queue: SyncOperation[]) => {
  try {
    localStorage.setItem('office-boy-sync-queue', JSON.stringify(queue));
  } catch (e) {
    console.error("Failed to save sync queue", e);
  }
};

const isAppOnline = (): boolean => {
  if (typeof navigator !== 'undefined' && 'onLine' in navigator) {
    return navigator.onLine;
  }
  return true;
};

const notifyListeners = () => {
  const queue = getQueue();
  syncListeners.forEach(listener => {
    try {
      listener(currentSyncStatus, queue.length);
    } catch (e) {}
  });
};

const updateStatus = (newStatus: SyncStatus) => {
  currentSyncStatus = newStatus;
  notifyListeners();
};

export const addSyncListener = (fn: SyncListener) => {
  syncListeners.add(fn);
  fn(currentSyncStatus, getQueue().length);
  return () => {
    syncListeners.delete(fn);
  };
};

export const isDocPendingSync = (collection: string, docId: string): boolean => {
  const queue = getQueue();
  return queue.some(op => op.collection === collection && op.docId === docId);
};

const executeSaveOnD1 = async (collection: string, docId: string, data: any, companyId?: string | null, timestamp?: number) => {
  let finalCompanyId = companyId;
  if (!finalCompanyId) {
    if (collection === 'companies') {
      finalCompanyId = docId;
    } else {
      finalCompanyId = data?.companyId || data?.company_id || null;
    }
  }

  const jsonString = typeof data === 'string' ? data : JSON.stringify(data);
  const updatedAt = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();

  const sql = `
    INSERT INTO office_boy_data (id, collection, company_id, data, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(collection, id) DO UPDATE SET
      company_id = excluded.company_id,
      data = excluded.data,
      updated_at = excluded.updated_at
  `;

  await executeD1Query(sql, [docId, collection, finalCompanyId || null, jsonString, updatedAt]);
};

const executeDeleteOnD1 = async (collection: string, docId: string) => {
  const sql = `DELETE FROM office_boy_data WHERE collection = ? AND id = ?`;
  await executeD1Query(sql, [collection, docId]);
};

export const flushSyncQueue = async () => {
  if (isFlushing) return;
  if (!isD1Initialized()) {
    updateStatus('offline');
    return;
  }

  if (!isAppOnline()) {
    updateStatus('offline');
    return;
  }

  const queue = getQueue();
  if (queue.length === 0) {
    updateStatus('online');
    return;
  }

  isFlushing = true;
  updateStatus('syncing');

  try {
    while (queue.length > 0) {
      const op = queue[0];
      try {
        if (op.type === 'upsert') {
          await executeSaveOnD1(op.collection, op.docId, op.data, op.companyId, op.timestamp);
        } else if (op.type === 'delete') {
          await executeDeleteOnD1(op.collection, op.docId);
        }
        queue.shift();
        saveQueue(queue);
        notifyListeners();
      } catch (err: any) {
        console.warn(`[Sync Manager] Error during Cloudflare D1 sync for ${op.collection}/${op.docId}:`, err);
        const errMsg = (err?.message || String(err)).toLowerCase();
        const isFatalPayload = errMsg.includes('413') || errMsg.includes('too large') || errMsg.includes('entity too large') || errMsg.includes('limit') || errMsg.includes('syntax');
        const retries = ((op as any).retryCount || 0) + 1;
        (op as any).retryCount = retries;

        if (isFatalPayload || retries >= 3) {
          console.error(`[Sync Manager] Discarding operation ${op.collection}/${op.docId} due to fatal error or max retries:`, err);
          queue.shift();
          saveQueue(queue);
          notifyListeners();
          continue;
        } else {
          saveQueue(queue);
          updateStatus('offline');
          break;
        }
      }
    }

    if (queue.length === 0) {
      updateStatus('online');
    }
  } finally {
    isFlushing = false;
  }
};

const addToQueue = (op: SyncOperation) => {
  const queue = getQueue();
  const existingIdx = queue.findIndex(item => item.collection === op.collection && item.docId === op.docId);

  if (existingIdx !== -1) {
    if (op.type === 'delete') {
      queue[existingIdx] = op;
    } else {
      queue[existingIdx] = {
        ...queue[existingIdx],
        data: op.data,
        timestamp: op.timestamp
      };
    }
  } else {
    queue.push(op);
  }

  saveQueue(queue);
  notifyListeners();
};

export const triggerFlush = () => {
  flushSyncQueue().catch(err => {
    console.error("[Sync Manager] Unhandled D1 flush error:", err);
  });
};

export const saveDoc = async (collection: string, docId: string, data: any, companyId?: string) => {
  const op: SyncOperation = {
    id: `op-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'upsert',
    collection,
    docId,
    data,
    companyId: companyId || data?.companyId || data?.company_id || null,
    timestamp: Date.now()
  };

  addToQueue(op);
  triggerFlush();
};

export const deleteDoc = async (collection: string, docId: string) => {
  const op: SyncOperation = {
    id: `op-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'delete',
    collection,
    docId,
    timestamp: Date.now()
  };

  addToQueue(op);
  triggerFlush();
};

export const fetchDoc = async (collection: string, docId: string) => {
  if (!isD1Initialized()) {
    return null;
  }

  const sql = `SELECT data FROM office_boy_data WHERE collection = ? AND id = ? LIMIT 1`;
  const rows = await executeD1Query(sql, [collection, docId]);
  if (!rows || rows.length === 0) return null;

  const rawData = rows[0].data;
  return typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
};

export const fetchDocs = async (collection: string, companyId?: string) => {
  if (!isD1Initialized()) {
    return [];
  }

  let sql = `SELECT data FROM office_boy_data WHERE collection = ?`;
  const params: any[] = [collection];

  if (companyId) {
    sql += ` AND company_id = ?`;
    params.push(companyId);
  }

  const rows = await executeD1Query(sql, params);
  if (!rows) return [];

  return rows.map((row: any) => typeof row.data === 'string' ? JSON.parse(row.data) : row.data);
};

export const mergeAndSaveDoc = async (collection: string, docId: string, partialData: any, companyId?: string) => {
  let current: any = {};
  if (isD1Initialized() && isAppOnline()) {
    try {
      current = await fetchDoc(collection, docId) || {};
    } catch (e) {
      console.warn("Failed to fetch doc during merge save:", e);
    }
  }

  const merged = { ...current, ...partialData };
  await saveDoc(collection, docId, merged, companyId);
};

// Global network listener
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log("[Sync Manager] Network online. Flushing D1 queue...");
    triggerFlush();
  });

  setInterval(() => {
    const queue = getQueue();
    if (queue.length > 0 && isAppOnline()) {
      triggerFlush();
    }
  }, 15000);
}
