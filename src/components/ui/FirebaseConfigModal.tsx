import React, { useState } from 'react';
import { X, Database, AlertCircle, Check, Copy } from 'lucide-react';
import { FirebaseConfig, saveAndReinitFirebase } from '../../lib/firebase';
import { CloudflareD1Config, getD1Config, saveD1Config } from '../../lib/cloudflareD1';

interface FirebaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentConfig: FirebaseConfig | null;
  onMigrateData?: () => void;
}

const SQL_DDL = `CREATE TABLE IF NOT EXISTS office_boy_data (
  id TEXT NOT NULL,
  collection TEXT NOT NULL,
  company_id TEXT,
  data TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (collection, id)
);`;

export default function FirebaseConfigModal({ isOpen, onClose, currentConfig, onMigrateData }: FirebaseConfigModalProps) {
  const [config, setConfig] = useState<FirebaseConfig>({
    apiKey: currentConfig?.apiKey || '',
    authDomain: currentConfig?.authDomain || '',
    projectId: currentConfig?.projectId || '',
    storageBucket: currentConfig?.storageBucket || '',
    messagingSenderId: currentConfig?.messagingSenderId || '',
    appId: currentConfig?.appId || ''
  });

  const [d1Config, setD1Config] = useState<CloudflareD1Config>(() => {
    const cur = getD1Config();
    return {
      accountId: cur?.accountId || '',
      databaseId: cur?.databaseId || '',
      apiToken: cur?.apiToken || '',
      workerUrl: cur?.workerUrl || ''
    };
  });

  const [rawJson, setRawJson] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // Autodetect and parse pasted JSON configuration block from Firebase Console
  const handleRawJsonPaste = (text: string) => {
    setRawJson(text);
    setError('');

    try {
      const extract = (key: string) => {
        const regex = new RegExp(`['"]?${key}['"]?\\s*:\\s*['"]([^'"]+)['"]`);
        const match = text.match(regex);
        return match ? match[1] : '';
      };

      const parsedConfig: FirebaseConfig = {
        apiKey: extract('apiKey'),
        authDomain: extract('authDomain'),
        projectId: extract('projectId'),
        storageBucket: extract('storageBucket'),
        messagingSenderId: extract('messagingSenderId'),
        appId: extract('appId')
      };

      if (parsedConfig.apiKey && parsedConfig.projectId) {
        setConfig(parsedConfig);
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        const cleaned = text.trim().replace(/minified[\s\S]*$/, '');
        const json = JSON.parse(cleaned);
        if (json.apiKey && json.projectId) {
          setConfig({
            apiKey: json.apiKey || '',
            authDomain: json.authDomain || '',
            projectId: json.projectId || '',
            storageBucket: json.storageBucket || '',
            messagingSenderId: json.messagingSenderId || '',
            appId: json.appId || ''
          });
          setSuccess(true);
          setTimeout(() => setSuccess(false), 3000);
        }
      }
    } catch (e) {}
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SQL_DDL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!config.apiKey || !config.projectId) {
      setError('Firebase API Key and Project ID are required for Authentication.');
      return;
    }

    if (!d1Config.workerUrl && (!d1Config.accountId || !d1Config.databaseId || !d1Config.apiToken)) {
      setError('Cloudflare D1 Account ID, Database ID, and API Token (or Worker URL) are required for Database storage.');
      return;
    }

    const firebaseSaved = saveAndReinitFirebase(config);
    const d1Saved = saveD1Config(d1Config);

    if (firebaseSaved && d1Saved) {
      try {
        localStorage.setItem('shared-credentials', JSON.stringify({ firebaseConfig: config, d1Config: d1Config }));
      } catch (e) {}

      const api = window.electronAPI as any;
      if (api?.saveCredentials) {
        api.saveCredentials({
          firebaseConfig: config,
          d1Config: d1Config
        }).then(() => {
          alert('Cloudflare D1 credentials saved! The application will now reload to apply changes.');
          window.location.reload();
        }).catch(err => {
          console.error("Failed to save shared credentials:", err);
          alert('Cloudflare D1 credentials saved locally! The application will now reload to apply changes.');
          window.location.reload();
        });
      } else {
        alert('Cloudflare D1 credentials saved! The application will now reload to apply changes.');
        window.location.reload();
      }
    } else {
      setError('Failed to save connection credentials.');
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm text-slate-900 font-sans">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col animate-in zoom-in duration-200 animate-fade-in">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/50 select-none">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 text-[#215893] rounded-xl border border-indigo-100">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm">Connection Credentials</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Firebase Auth & Cloudflare D1 Database</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto max-h-[35rem] text-left">
          
          {/* SECTION 1: CLOUDFLARE D1 CONFIGURATION */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-[#215893] border-b border-slate-100 pb-1">
              1. Cloudflare D1 Serverless Database Configuration
            </h4>
            
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1 block">Cloudflare Account ID *</label>
                <input
                  type="text"
                  placeholder="e.g. 8a9b2c3d4e5f..."
                  value={d1Config.accountId}
                  onChange={(e) => setD1Config({ ...d1Config, accountId: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-800 font-semibold font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1 block">D1 Database ID *</label>
                <input
                  type="text"
                  placeholder="e.g. 11223344-5566-7788-9900-aabbccddeeff"
                  value={d1Config.databaseId}
                  onChange={(e) => setD1Config({ ...d1Config, databaseId: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-800 font-semibold font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1 block">Cloudflare API Token *</label>
                <input
                  type="password"
                  placeholder="Bearer Token with D1 Edit access"
                  value={d1Config.apiToken}
                  onChange={(e) => setD1Config({ ...d1Config, apiToken: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-800 font-semibold font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1 block">Optional: Worker Proxy URL</label>
                <input
                  type="url"
                  placeholder="https://my-d1-proxy.subdomain.workers.dev/query"
                  value={d1Config.workerUrl || ''}
                  onChange={(e) => setD1Config({ ...d1Config, workerUrl: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-800 font-semibold font-mono"
                />
              </div>
            </div>

            {/* SQL Table DDL Guide */}
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Required Cloudflare D1 SQL Schema:
                </span>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="p-1 px-2.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[9px] font-bold text-[#215893] flex items-center gap-1 transition-all cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied!' : 'Copy SQL'}</span>
                </button>
              </div>
              <pre className="text-[9px] text-slate-200 font-mono overflow-x-auto bg-slate-900 p-3 rounded-xl max-h-28">
                {SQL_DDL}
              </pre>
              <p className="text-[9px] font-bold text-slate-400 leading-normal">
                Run this SQL query inside the Cloudflare D1 Database Console tab.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 my-4"></div>

          {/* SECTION 2: FIREBASE AUTH CONFIGURATION */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-[#215893] border-b border-slate-100 pb-1">
              2. Firebase Auth Configuration (Google Sign-In)
            </h4>

            <div className="space-y-2">
              <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block ml-1">
                Paste Firebase Web Config Block (Auto-Parse)
              </label>
              <textarea
                placeholder={`Paste config snippet here, e.g:\nconst firebaseConfig = {\n  apiKey: "AIzaSy...",\n  projectId: "office-boy-123",\n  ...\n};`}
                value={rawJson}
                onChange={(e) => handleRawJsonPaste(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-700 font-mono h-20 resize-none placeholder-slate-300"
              />
              {success && (
                <div className="text-emerald-600 text-[10px] font-bold flex items-center gap-1 ml-1 animate-pulse">
                  <Check className="w-3.5 h-3.5" />
                  <span>Parsed successfully! Fields updated.</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1 block">Firebase API Key *</label>
                <input
                  type="text"
                  value={config.apiKey}
                  onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-800 font-semibold font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1 block">Project ID *</label>
                <input
                  type="text"
                  value={config.projectId}
                  onChange={(e) => setConfig({ ...config, projectId: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-800 font-semibold font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 ml-1 block">Auth Domain</label>
                <input
                  type="text"
                  value={config.authDomain}
                  onChange={(e) => setConfig({ ...config, authDomain: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:border-[#215893] focus:bg-white text-slate-800 font-semibold font-mono"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl text-xs font-semibold text-center flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {onMigrateData && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onMigrateData();
                }}
                className="w-full py-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-2xl text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>🚀 Migrate Local Disk / Supabase Data to Cloudflare D1</span>
              </button>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl text-xs font-bold uppercase tracking-wider shadow-lg shadow-[#215893]/15 transition-all cursor-pointer"
          >
            Save Credentials & Sync Cloudflare D1
          </button>
        </form>
      </div>
    </div>
  );
}
