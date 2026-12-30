import { 
  CloudflareD1Config, 
  getD1Config, 
  saveD1Config, 
  isD1Initialized, 
  saveDoc as d1SaveDoc, 
  deleteDoc as d1DeleteDoc, 
  fetchDoc as d1FetchDoc, 
  fetchDocs as d1FetchDocs, 
  mergeAndSaveDoc as d1MergeAndSaveDoc, 
  addSyncListener as d1AddSyncListener, 
  flushSyncQueue as d1FlushSyncQueue, 
  getQueue as d1GetQueue, 
  saveQueue as d1SaveQueue, 
  isDocPendingSync as d1IsDocPendingSync,
  SyncOperation as D1SyncOperation,
  SyncStatus as D1SyncStatus
} from './cloudflareD1';

export type SupabaseConfig = CloudflareD1Config;
export type SyncOperation = D1SyncOperation;
export type SyncStatus = D1SyncStatus;

export const getSupabaseConfig = getD1Config;
export const saveAndReinitSupabase = (config: CloudflareD1Config): boolean => {
  return saveD1Config(config);
};

export const supabase = null;
export const isSupabaseInitialized = (): boolean => isD1Initialized();

// Header setter retained for auth header parity
export const setSupabaseAuthHeaders = (
  userId: string | null,
  userRole: string | null,
  companyId: string | null,
  email: string | null
) => {
  // Cloudflare D1 handles company and user scope directly in query parameters
};

export const saveDoc = d1SaveDoc;
export const deleteDoc = d1DeleteDoc;
export const fetchDoc = d1FetchDoc;
export const fetchDocs = d1FetchDocs;
export const mergeAndSaveDoc = d1MergeAndSaveDoc;
export const addSyncListener = d1AddSyncListener;
export const flushSyncQueue = d1FlushSyncQueue;
export const getQueue = d1GetQueue;
export const saveQueue = d1SaveQueue;
export const isDocPendingSync = d1IsDocPendingSync;
