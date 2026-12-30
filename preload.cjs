// Preload script running in sandboxed context isolation
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  selectFile: () => ipcRenderer.invoke('select-file'),
  openFile: (payload) => ipcRenderer.invoke('open-file', payload),
  loadAppData: () => ipcRenderer.invoke('load-app-data'),
  backupCheckpoint: (reason) => ipcRenderer.invoke('backup-checkpoint', reason),
  saveAppData: (data) => ipcRenderer.invoke('save-app-data', data),
  loadCredentials: () => ipcRenderer.invoke('load-credentials'),
  saveCredentials: (data) => ipcRenderer.invoke('save-credentials', data),
  executeD1Query: (payload) => ipcRenderer.invoke('execute-d1-query', payload),
  startGoogleSignIn: (config) => ipcRenderer.invoke('start-google-sign-in', config),
  openWindow: (route, options) => ipcRenderer.send('open-custom-window', route, options),
  syncToGoogleDrive: (payload) => ipcRenderer.invoke('sync-to-google-drive', payload),
  createGoogleDriveFolder: (payload) => ipcRenderer.invoke('create-google-drive-folder', payload),
  openGoogleDriveSyncFolder: () => ipcRenderer.invoke('open-google-drive-sync-folder'),
  workdesk: {
    showFloating: () => ipcRenderer.send('workdesk-show-floating'),
    hideFloating: () => ipcRenderer.send('workdesk-hide-floating'),
    triggerNotification: (data) => ipcRenderer.send('workdesk-trigger-notification', data),
    clickNotification: (taskId) => ipcRenderer.send('workdesk-notification-click', taskId),
    closeNotification: () => ipcRenderer.send('workdesk-notification-close'),
    onNotificationData: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('notification-data', handler);
      return () => ipcRenderer.removeListener('notification-data', handler);
    },
    setAlwaysOnTop: (alwaysOnTop) => ipcRenderer.send('workdesk-set-always-on-top', alwaysOnTop),
    openDevTools: () => ipcRenderer.send('workdesk-open-devtools'),
    syncState: (state) => ipcRenderer.send('workdesk-sync-state', state),
    setLayout: (layout) => ipcRenderer.send('workdesk-set-layout', layout),
    setExpanded: (expanded) => ipcRenderer.send('workdesk-set-expanded', expanded),
    hideWidget: () => ipcRenderer.send('workdesk-hide-widget'),
    startDrag: () => ipcRenderer.send('workdesk-drag-start'),
    drag: () => ipcRenderer.send('workdesk-drag'),
    endDrag: () => ipcRenderer.send('workdesk-drag-end'),
    punchAction: (action) => ipcRenderer.send('workdesk-punch-action', action),
    updateTask: (payload) => ipcRenderer.send('workdesk-update-task', payload),
    updateTicket: (payload) => ipcRenderer.send('workdesk-update-ticket', payload),
    sendChat: (payload) => ipcRenderer.send('workdesk-send-chat', payload),
    openTaskInApp: (taskId) => ipcRenderer.send('workdesk-open-task', taskId),
    openMainApp: () => ipcRenderer.send('workdesk-show-main'),
    quitApp: () => ipcRenderer.send('workdesk-quit'),
    onStateUpdate: (callback) => {
      const handler = (_event, state) => callback(state);
      ipcRenderer.on('workdesk-state', handler);
      return () => ipcRenderer.removeListener('workdesk-state', handler);
    },
    onLayout: (callback) => {
      const handler = (_event, layout) => callback(layout);
      ipcRenderer.on('workdesk-layout', handler);
      return () => ipcRenderer.removeListener('workdesk-layout', handler);
    },
    onExpand: (callback) => {
      const handler = (_event, expanded) => callback(expanded);
      ipcRenderer.on('workdesk-expand', handler);
      return () => ipcRenderer.removeListener('workdesk-expand', handler);
    },
    onPunchAction: (callback) => {
      const handler = (_event, action) => callback(action);
      ipcRenderer.on('workdesk-punch-action', handler);
      return () => ipcRenderer.removeListener('workdesk-punch-action', handler);
    },
    onOpenTask: (callback) => {
      const handler = (_event, taskId) => callback(taskId);
      ipcRenderer.on('workdesk-open-task', handler);
      return () => ipcRenderer.removeListener('workdesk-open-task', handler);
    },
    onTrayPunch: (callback) => {
      const handler = (_event, action) => callback(action);
      ipcRenderer.on('workdesk-tray-punch', handler);
      return () => ipcRenderer.removeListener('workdesk-tray-punch', handler);
    },
    onUpdateTask: (callback) => {
      const handler = (_event, payload) => callback(payload);
      ipcRenderer.on('workdesk-update-task', handler);
      return () => ipcRenderer.removeListener('workdesk-update-task', handler);
    },
    onUpdateTicket: (callback) => {
      const handler = (_event, payload) => callback(payload);
      ipcRenderer.on('workdesk-update-ticket', handler);
      return () => ipcRenderer.removeListener('workdesk-update-ticket', handler);
    },
    onSendChat: (callback) => {
      const handler = (_event, payload) => callback(payload);
      ipcRenderer.on('workdesk-send-chat', handler);
      return () => ipcRenderer.removeListener('workdesk-send-chat', handler);
    },
    onTrayToggleWidget: (callback) => {
      const handler = () => callback();
      ipcRenderer.on('workdesk-tray-toggle-widget', handler);
      return () => ipcRenderer.removeListener('workdesk-tray-toggle-widget', handler);
    }
  },
  updater: {
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
    downloadUpdate: () => ipcRenderer.invoke('download-update'),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    onChecking: (callback) => {
      const handler = () => callback();
      ipcRenderer.on('updater-checking', handler);
      return () => ipcRenderer.removeListener('updater-checking', handler);
    },
    onUpdateAvailable: (callback) => {
      const handler = (_event, info) => callback(info);
      ipcRenderer.on('updater-available', handler);
      return () => ipcRenderer.removeListener('updater-available', handler);
    },
    onUpdateNotAvailable: (callback) => {
      const handler = (_event, info) => callback(info);
      ipcRenderer.on('updater-not-available', handler);
      return () => ipcRenderer.removeListener('updater-not-available', handler);
    },
    onDownloadProgress: (callback) => {
      const handler = (_event, progress) => callback(progress);
      ipcRenderer.on('updater-progress', handler);
      return () => ipcRenderer.removeListener('updater-progress', handler);
    },
    onUpdateDownloaded: (callback) => {
      const handler = (_event, info) => callback(info);
      ipcRenderer.on('updater-downloaded', handler);
      return () => ipcRenderer.removeListener('updater-downloaded', handler);
    },
    onError: (callback) => {
      const handler = (_event, err) => callback(err);
      ipcRenderer.on('updater-error', handler);
      return () => ipcRenderer.removeListener('updater-error', handler);
    }
  }
});

window.addEventListener('DOMContentLoaded', () => {
  console.log('OBSS Office Boy Electron Preload initialized.');
});
