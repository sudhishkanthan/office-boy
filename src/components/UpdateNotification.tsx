import { useEffect, useState } from 'react';

type UpdateState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'error';

const getPillLabel = (state: UpdateState): string => {
  switch (state) {
    case 'checking':
      return 'Checking';
    case 'available':
    case 'downloading':
      return 'Updating';
    case 'downloaded':
      return 'Restarting';
    case 'error':
      return 'Update failed';
    default:
      return '';
  }
};

export default function UpdateNotification() {
  const [state, setState] = useState<UpdateState>('idle');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const api = (window as any).electronAPI?.updater;
    if (!api) return;

    const cleanups: Array<() => void> = [];

    cleanups.push(api.onChecking(() => setState('checking')));

    cleanups.push(
      api.onUpdateAvailable(() => {
        setState('available');
        api.downloadUpdate().catch((err: unknown) => {
          console.error('[UpdateNotification] Auto-download failed:', err);
        });
      })
    );

    cleanups.push(api.onUpdateNotAvailable(() => setState('idle')));

    cleanups.push(api.onDownloadProgress(() => setState('downloading')));

    cleanups.push(
      api.onUpdateDownloaded(() => {
        setState('downloaded');
        api.installUpdate().catch((err: unknown) => {
          console.error('[UpdateNotification] Auto-install failed:', err);
        });
      })
    );

    cleanups.push(
      api.onError((err: { message: string }) => {
        console.error('[UpdateNotification] Updater error:', err?.message);
        setState('error');
        window.setTimeout(() => setState('idle'), 4000);
      })
    );

    api.checkForUpdates().catch((err: unknown) => {
      console.error('[UpdateNotification] Error triggering update check:', err);
    });

    return () => cleanups.forEach((fn) => fn());
  }, []);

  useEffect(() => {
    if (state === 'idle') {
      setVisible(false);
      return;
    }

    const showTimer = window.setTimeout(() => setVisible(true), 60);
    return () => window.clearTimeout(showTimer);
  }, [state]);

  if (state === 'idle') return null;

  return (
    <>
      <style>{`
        .ob-updater-wrapper {
          position: fixed;
          bottom: 20px;
          right: 20px;
          z-index: 9999;
          pointer-events: none;
        }

        .ob-updater-pill {
          pointer-events: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 96px;
          padding: 7px 18px;
          background: #215893;
          color: #ffffff;
          border-radius: 9999px;
          font-size: 12px;
          font-weight: 600;
          line-height: 1;
          letter-spacing: 0.01em;
          box-shadow: 0 4px 14px rgba(33, 88, 147, 0.28);
          opacity: 0;
          transform: translateY(8px);
          transition:
            opacity 0.25s ease,
            transform 0.25s ease;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .ob-updater-pill.ob-visible {
          opacity: 1;
          transform: translateY(0);
        }

        .ob-updater-pill.ob-error {
          background: #dc2626;
          box-shadow: 0 4px 14px rgba(220, 38, 38, 0.24);
        }
      `}</style>

      <div className="ob-updater-wrapper">
        <div
          className={`ob-updater-pill${visible ? ' ob-visible' : ''}${state === 'error' ? ' ob-error' : ''}`}
        >
          {getPillLabel(state)}
        </div>
      </div>
    </>
  );
}
