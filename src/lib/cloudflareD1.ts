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

  if (body.success === false || body.result?.[0]?.success === false) throw new Error('D1 rejected query');
  // Parse result rows from Cloudflare D1 format
  if (Array.isArray(body.result) && body.result.length > 0) {
    if (Array.isArray(body.result[0].results)) return body.result[0].results;
    throw new Error('Invalid D1 result');
  } else if (Array.isArray(body.results)) {
    return body.results;
  }
  throw new Error('Missing D1 result');
};

export interface SyncOperation {
  id: string;
  type: 'upsert' | 'delete';
  collection: string;
  docId: string;
  data?: any;
  companyId?: string | null;
  timestamp: number;
  retryCount?: number;
  retryAt?: number;
  failures?: { at: number; reason: string }[];
}

export type SyncStatus = 'online' | 'offline' | 'syncing' | 'error';
type SyncListener = (status: SyncStatus, pendingCount: number) => void;

let currentSyncStatus: SyncStatus = 'online';
const syncListeners: Set<SyncListener> = new Set();
const queueKey = 'office-boy-sync-queue';
let revision = 0;
export const syncRevision = () => revision;

export const getQueue = (): SyncOperation[] => {
  const queue = JSON.parse(localStorage.getItem(queueKey) ?? '[]');
  if (!Array.isArray(queue) || queue.some(op => !op?.id || !op.docId || !op.collection ||
    !['upsert', 'delete'].includes(op.type)) || new Set(queue.map(op => op.id)).size !== queue.length) throw new Error('Invalid sync queue; original retained');
  return queue;
};

export const saveQueue = (queue: SyncOperation[]) => {
  try {
    localStorage.setItem(queueKey, JSON.stringify(queue));
    revision++;
  } catch (error) {
    updateStatus('error');
    throw error;
  }
};

// Keep network waits outside the short read-modify-write lock.
const locked = async <T>(name: string, work: () => T | Promise<T>): Promise<T> => {
  if (globalThis.navigator?.locks) return navigator.locks.request(name, work) as Promise<T>;
  return work();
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
    WHERE office_boy_data.company_id IS excluded.company_id
      AND (updated_at IS NULL OR updated_at <= excluded.updated_at)
    RETURNING id
  `;

  const rows = await executeD1Query(sql, [docId, collection, finalCompanyId || null, jsonString, updatedAt]);
  if (!rows.some(row => row.id === docId)) throw new Error('Version conflict');
};

const executeDeleteOnD1 = async (collection: string, docId: string, timestamp: number, companyId?: string | null) => {
  const rows = await executeD1Query(
    `DELETE FROM office_boy_data WHERE collection = ? AND id = ? AND (updated_at IS NULL OR updated_at <= ?)
      ${companyId ? 'AND company_id = ?' : ''} RETURNING id`,
    [collection, docId, new Date(timestamp).toISOString(), ...(companyId ? [companyId] : [])]);
  if (!rows.length && await fetchDoc(collection, docId)) throw new Error('Version conflict');
};

let activeFlush: Promise<void> | undefined;
let requested = false;
let forceRetry = false;

const drain = async () => {
  while (requested) {
    requested = false;
    const force = forceRetry;
    forceRetry = false;
    if (!isD1Initialized() || !isAppOnline()) return updateStatus('offline');
    updateStatus('syncing');
    for (const op of getQueue()) {
      if (!force && (op.retryAt ?? 0) > Date.now()) continue;
      if (!getQueue().some(item => item.id === op.id)) continue;
      let failure: string | undefined;
      try {
        if (op.type === 'upsert') {
          await executeSaveOnD1(op.collection, op.docId, op.data, op.companyId, op.timestamp);
        } else {
          await executeDeleteOnD1(op.collection, op.docId, op.timestamp, op.companyId);
        }
      } catch (error) {
        const message = String(error);
        failure = message.includes('Version conflict') ? 'conflict' :
          message.includes('413') ? 'payload too large' : 'write failed';
      }
      await locked(queueKey, () => {
        const live = getQueue();
        const index = live.findIndex(item => item.id === op.id);
        if (index < 0) return; // A newer edit has replaced this operation.
        if (failure) {
          const item = live[index];
          item.retryCount = (item.retryCount ?? 0) + 1;
          item.retryAt = Date.now() + Math.min(900000, 15000 * 2 ** (item.retryCount - 1));
          item.failures = [...(item.failures ?? []), { at: Date.now(), reason: failure }].slice(-10);
        } else {
          rememberCloudId(op);
          live.splice(index, 1);
        }
        saveQueue(live);
        notifyListeners();
      });
    }
    updateStatus(getQueue().length ? 'error' : 'online');
  }
};

export const flushSyncQueue = (force = true): Promise<void> => {
  requested = true;
  forceRetry ||= force;
  if (!activeFlush) {
    activeFlush = locked(queueKey + '-sender', drain).finally(() => {
      activeFlush = undefined;
      if (requested) return flushSyncQueue(false);
    });
  }
  return activeFlush;
};

const addToQueue = (op: SyncOperation) => locked(queueKey, () => {
  const queue = getQueue();
  const index = queue.findIndex(item => item.collection === op.collection && item.docId === op.docId &&
    (item.companyId ?? null) === (op.companyId ?? null));
  if (index < 0) queue.push(op);
  else {
    op.companyId ??= queue[index].companyId;
    queue[index] = op;
  }
  saveQueue(queue);
  notifyListeners();
});

export const triggerFlush = () => {
  flushSyncQueue(false).catch(error => console.error('D1 sync failed', error));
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

  await addToQueue(op);
  triggerFlush();
};

export const deleteDoc = async (collection: string, docId: string, companyId?: string) => {
  const op: SyncOperation = {
    id: `op-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'delete',
    companyId,
    collection,
    docId,
    timestamp: Date.now()
  };

  await addToQueue(op);
  triggerFlush();
};

export const fetchDoc = async (collection: string, docId: string, companyId?: string | null) => {
  if (!isD1Initialized()) {
    return null;
  }

  const sql = `SELECT data FROM office_boy_data WHERE collection = ? AND id = ? ${companyId ? "AND company_id = ?" : ""} LIMIT 1`;
  const rows = await executeD1Query(sql, [collection, docId, ...(companyId ? [companyId] : [])]);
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
      current = await fetchDoc(collection, docId, companyId) || {};
    } catch (e) {
      console.warn("Failed to fetch doc during merge save:", e);
    }
  }

  const pending = getQueue().find(op => op.collection === collection && op.docId === docId &&
    (!companyId || op.companyId === companyId));
  const merged = { ...current, ...pending?.data, ...partialData };
  await saveDoc(collection, docId, merged, companyId);
};

// Global network listener
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === queueKey) { revision++; notifyListeners(); }
  });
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

const snapshotKey = (company: string, collection: string) =>
  'office-boy-seen:' + JSON.stringify([company, collection]);

// Keep an acknowledged ID until the next full snapshot, even if it was
// created and deleted between polls. Legacy local-only IDs remain untouched.
function rememberCloudId(op: SyncOperation) {
  if (!op.companyId) return;
  const key = snapshotKey(op.companyId, op.collection);
  const ids: string[] = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (!ids.includes(op.docId)) localStorage.setItem(key, JSON.stringify([...ids, op.docId]));
}

// Track only previously observed cloud IDs. A missing ID is not evidence
// of deletion for legacy records that have never been uploaded.
export function prepareSnapshot(company: string, collection: string, remote: any[], queue = getQueue()) {
  const key = snapshotKey(company, collection);
  const previous = localStorage.getItem(key) ?? '[]';
  const seen = new Set<string>(JSON.parse(previous));
  const rows = new Map<string, any>();
  for (const record of remote) {
    if (!record?.id) throw new Error('Incomplete collection response');
    rows.set(record.id, record);
  }
  const known = new Set(rows.keys());
  const pending = queue.filter(op => op.collection === collection &&
    (op.companyId === company || (!op.companyId && (seen.has(op.docId) || rows.has(op.docId)))));
  const deleted = new Set<string>();
  for (const op of pending) {
    if (op.data?.companyId && op.data.companyId !== company) continue;
    if (op.type === 'delete') {
      deleted.add(op.docId);
      rows.delete(op.docId);
    } else if (op.companyId || rows.has(op.docId) || seen.has(op.docId)) {
      rows.set(op.docId, op.data);
    }
  }
  const encoded = JSON.stringify([...known]);
  if (encoded !== previous) localStorage.setItem(key, encoded);
  return <T extends { id: string }>(local: T[] = []): T[] => [
    ...rows.values(),
    ...local.filter(item => !rows.has(item.id) && !seen.has(item.id) && !deleted.has(item.id))
  ];
}

export async function requireSynced() {
  await flushSyncQueue();
  if (getQueue().length) throw new Error('Pending changes remain. Check sync status and retry.');
}

export async function resolvePending(op: SyncOperation, choice: 'local' | 'cloud' | 'merge', reviewed?: unknown) {
  if (reviewed !== undefined && !isD1Initialized()) throw Error('Database disconnected.');
  const remote = reviewed !== undefined || choice === 'merge' ? await fetchDoc(op.collection, op.docId, op.companyId) : null;
  if (reviewed !== undefined && JSON.stringify(remote) !== JSON.stringify(reviewed))
    throw Error('Cloud record changed. Review it again before resolving.');
  await locked(queueKey, () => {
    const queue = getQueue();
    const index = queue.findIndex(item => item.id === op.id);
    if (index < 0) throw new Error('Operation changed. Refresh before resolving.');
    if (choice === 'cloud') {
      rememberCloudId(op);
      queue.splice(index, 1);
    }
    else {
      const data = choice === 'merge' && op.type === 'upsert' ? { ...remote, ...op.data } : op.data;
      queue[index] = { ...op, id: crypto.randomUUID(), data, timestamp: Date.now(), retryAt: 0 };
    }
    saveQueue(queue);
    notifyListeners();
  });
  if (choice !== 'cloud') await requireSynced();
}
