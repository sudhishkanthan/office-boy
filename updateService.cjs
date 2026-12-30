module.exports = function createUpdateService({app, ipcMain, autoUpdater, getWindow, checkpoint, onQuit}) {
  let updateReady = false;
  const sendUpdaterEvent = (channel, data) => {
    const mainWindow = getWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(channel, data);
    }
  };

  const setupAutoUpdater = () => {
    // Only run auto-updater in packaged production builds
    if (!app.isPackaged) return;

    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    // Log updater events for debugging
    autoUpdater.logger = console;

    autoUpdater.on('checking-for-update', () => {
      console.log('[AutoUpdater] Checking for update...');
      sendUpdaterEvent('updater-checking', null);
    });

    autoUpdater.on('update-available', (info) => {
      console.log('[AutoUpdater] Update available:', info.version);
      sendUpdaterEvent('updater-available', {
        version: info.version,
        releaseDate: info.releaseDate,
        releaseNotes: info.releaseNotes
      });
    });

    autoUpdater.on('update-not-available', (info) => {
      console.log('[AutoUpdater] No update available. Current version is latest:', info.version);
      sendUpdaterEvent('updater-not-available', { version: info.version });
    });

    autoUpdater.on('download-progress', (progressObj) => {
      const logMessage = `[AutoUpdater] Download speed: ${Math.round(progressObj.bytesPerSecond / 1024)} KB/s | ${Math.round(progressObj.percent)}% | (${Math.round(progressObj.transferred / 1024)}/${Math.round(progressObj.total / 1024)} KB)`;
      console.log(logMessage);
      sendUpdaterEvent('updater-progress', {
        percent: progressObj.percent,
        transferred: progressObj.transferred,
        total: progressObj.total,
        bytesPerSecond: progressObj.bytesPerSecond
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      updateReady = true;
      console.log('[AutoUpdater] Update downloaded:', info.version);
      sendUpdaterEvent('updater-downloaded', {
        version: info.version,
        releaseDate: info.releaseDate,
        releaseNotes: info.releaseNotes
      });
    });

    autoUpdater.on('error', (err) => {
      console.error('[AutoUpdater] Error:', err ? err.stack || err : 'unknown error');
      sendUpdaterEvent('updater-error', { message: err ? err.message : 'Unknown updater error' });
    });

    // Automatically check for updates on startup
    autoUpdater.checkForUpdatesAndNotify().catch((err) => {
      console.error('[AutoUpdater] Startup check failed:', err);
    });
  };

  // IPC: manual check for updates
  ipcMain.handle('check-for-updates', async () => {
    if (!app.isPackaged) {
      return { isDev: true, message: 'Auto-updater is disabled in development mode.' };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return { success: true, updateInfo: result?.updateInfo || null };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC: manual download of available update
  ipcMain.handle('download-update', async () => {
    if (!app.isPackaged) return { error: 'Not packaged' };
    try {
      const result = await autoUpdater.downloadUpdate();
      return { success: true, result };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC: install downloaded update and restart
  ipcMain.handle('install-update', () => {
    if (!app.isPackaged) return;
    if (!checkpoint('update')) return;
    updateReady = false;
    onQuit();
    autoUpdater.quitAndInstall(false, true);
  });

  // IPC: get current app version
  ipcMain.handle('get-app-version', () => {
    return app.getVersion();
  });
  return {
    start: setupAutoUpdater,
    beforeQuit() {
      if (updateReady && !checkpoint('update')) autoUpdater.autoInstallOnAppQuit = false;
    }
  };
};
