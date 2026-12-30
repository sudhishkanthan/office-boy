const { app, BrowserWindow, ipcMain, Menu, shell, dialog, Tray, nativeImage, screen, Notification, session, desktopCapturer } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');

// Enforce single instance lock to prevent duplicate tray icons
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, focus the main window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

if (process.env.IS_DEV_2 === 'true') {
  const currentPath = app.getPath('userData');
  app.setPath('userData', path.join(currentPath, 'dev2'));
  console.log('Isolated Dev2 UserData Path:', app.getPath('userData'));
}

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception in main process:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection in main process at:', promise, 'reason:', reason);
});

let mainWindow;
let floatingDeskWindow = null;
let tray = null;
let isQuitting = false;
let latestWorkdeskState = null;
let floatingDeskLayout = 'collapsed';
let lastFloatingDeskSize = { width: 720, height: 350 };
let notificationWindow = null;
let notificationTimeout = null;
let splashWindow = null;

const getFileDataUrl = (fileName) => {
  const fileNames = fileName === 'Company Logo.png' ? ['Company Logo.png', 'Comany Logo.png'] : [fileName];
  
  const logoPaths = [];
  for (const fn of fileNames) {
    logoPaths.push(path.join(__dirname, 'public', fn));
    logoPaths.push(path.join(app.getAppPath(), 'public', fn));
  }
  for (const fn of fileNames) {
    logoPaths.push(path.join(__dirname, 'dist', fn));
    logoPaths.push(path.join(app.getAppPath(), 'dist', fn));
    logoPaths.push(path.join(__dirname, fn));
    logoPaths.push(path.join(app.getAppPath(), fn));
  }

  for (const logoPath of logoPaths) {
    if (fs.existsSync(logoPath)) {
      try {
        const ext = path.extname(logoPath).toLowerCase().replace('.', '');
        const mimeType = ext === 'png' ? 'image/png' : (ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png');
        return `data:${mimeType};base64,${fs.readFileSync(logoPath).toString('base64')}`;
      } catch (e) {
        console.error(`Error reading ${logoPath}:`, e);
      }
    }
  }
  return '';
};

const createSplashWindow = () => {
  splashWindow = new BrowserWindow({
    width: 440,
    height: 280,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    show: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  const companyLogoDataUrl = getFileDataUrl('Company Logo.png');
  const appLogoDataUrl = getFileDataUrl('logo2.png');

  const htmlContent = `data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Welcome</title>
  <link href="https://fonts.cdnfonts.com/css/product-sans" rel="stylesheet">
  <style>
    body {
      margin: 0;
      padding: 0;
      overflow: hidden;
      background: transparent;
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      width: 100vw;
      font-family: 'Product Sans', 'Google Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .container {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    /* Stage 1: Company Logo Card */
    .company-card {
      position: absolute;
      background: #121212;
      border-radius: 10px;
      padding: 30px;
      width: 380px;
      height: 200px;
      box-sizing: border-box;
      display: flex;
      justify-content: center;
      align-items: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 12px 24px -10px rgba(0, 0, 0, 0.4);
      opacity: 0;
      transform: scale(0.95);
      animation: fadeCompany 3s cubic-bezier(0.25, 1, 0.5, 1) forwards;
      border: 1px solid rgba(255, 255, 255, 0.05);
    }
    .company-logo {
      max-width: 290px;
      max-height: 120px;
      object-fit: contain;
      image-rendering: -webkit-optimize-contrast;
    }
    @keyframes fadeCompany {
      0% { opacity: 0; transform: scale(0.95); }
      12% { opacity: 1; transform: scale(1); }
      85% { opacity: 1; transform: scale(1.02); }
      100% { opacity: 0; transform: scale(0.98); visibility: hidden; }
    }
    /* Stage 2: App Logo Card */
    .app-card {
      position: absolute;
      background: #215893;
      border-radius: 10px;
      padding: 24px 32px;
      width: 380px;
      height: 200px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 12px 24px -10px rgba(0, 0, 0, 0.4);
      opacity: 0;
      transform: scale(0.92);
      pointer-events: none;
      visibility: hidden;
      border: 1px solid rgba(255, 255, 255, 0.05);
      transition: opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1), transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .app-card.visible {
      opacity: 1;
      transform: scale(1);
      pointer-events: auto;
      visibility: visible;
    }
    .logo-wrapper {
      flex: 1;
      display: flex;
      justify-content: center;
      align-items: center;
      margin-top: 10px;
    }
    .app-logo {
      max-height: 65px;
      max-width: 280px;
      object-fit: contain;
      image-rendering: -webkit-optimize-contrast;
    }
    .loading-wrapper-circular {
      position: absolute;
      bottom: 12px;
      right: 12px;
      display: flex;
      align-items: center;
      gap: 6px;
      user-select: none;
    }
    .circular-progress {
      width: 20px;
      height: 20px;
      transform: rotate(-90deg);
      flex-shrink: 0;
    }
    .circular-progress .bg-circle {
      stroke: rgba(255, 255, 255, 0.15);
    }
    .circular-progress .fg-circle {
      stroke: #ffd133;
      stroke-dasharray: 50.26; /* 2 * Math.PI * 8 */
      stroke-dashoffset: 50.26;
      stroke-linecap: round;
      transition: stroke-dashoffset 0.08s linear;
    }
    .loading-info {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }
    .loading-text {
      color: rgba(255, 255, 255, 0.9);
      font-size: 9px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      line-height: 1;
    }
    .loading-pct {
      color: rgba(255, 255, 255, 0.6);
      font-family: monospace;
      font-size: 9px;
      margin-top: 2px;
      line-height: 1;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="company-card">
      <img class="company-logo" src="${companyLogoDataUrl}" alt="Company Logo" />
    </div>
    <div class="app-card">
      <div class="logo-wrapper">
        <img class="app-logo" src="${appLogoDataUrl}" alt="App Logo" />
      </div>
      <div class="loading-wrapper-circular">
        <svg class="circular-progress" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" class="bg-circle" stroke-width="2" fill="transparent"></circle>
          <circle cx="10" cy="10" r="8" class="fg-circle" stroke-width="2" fill="transparent"></circle>
        </svg>
        <div class="loading-info">
          <span class="loading-text">Initializing system...</span>
          <span class="loading-pct">0%</span>
        </div>
      </div>
    </div>
  </div>
  <script>
    const card = document.querySelector('.app-card');
    const textEl = document.querySelector('.loading-text');
    const pctEl = document.querySelector('.loading-pct');
    const fgCircle = document.querySelector('.circular-progress .fg-circle');
    
    setTimeout(() => {
      card.classList.add('visible');
      textEl.textContent = 'Initializing system modules...';
      
      let progress = 0;
      const interval = setInterval(() => {
        progress += 4;
        if (progress >= 100) {
          progress = 100;
          clearInterval(interval);
        }
        const dashoffset = 50.26 * (1 - progress / 100);
        fgCircle.style.strokeDashoffset = dashoffset;
        pctEl.textContent = progress + '%';
        
        if (progress === 28) {
          textEl.textContent = 'Loading user dashboard...';
        } else if (progress === 60) {
          textEl.textContent = 'Establishing secure connection...';
        } else if (progress === 88) {
          textEl.textContent = 'Ready';
        }
      }, 30);
    }, 200);
  </script>
</body>
</html>`)}`;

  splashWindow.loadURL(htmlContent);
  splashWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.show();
    }
  });

  splashWindow.on('closed', () => {
    splashWindow = null;
  });
};

const PUNCH_SIZE = 36;
const BAR_WIDTH = 44;
const BAR_HEIGHT = 280;
const PANEL_WIDTH = 300;
const FULL_WIDTH = BAR_WIDTH + PANEL_WIDTH;
const FULL_HEIGHT = 400;

const LAYOUT_SIZES = {
  collapsed: { width: PUNCH_SIZE, height: PUNCH_SIZE },
  bar: { width: BAR_WIDTH, height: BAR_HEIGHT },
  panel: { width: FULL_WIDTH, height: FULL_HEIGHT }
};

const isDev = () => process.env.NODE_ENV === 'development' || !app.isPackaged;

const getFloatingUrl = () => {
  if (isDev()) {
    return 'http://localhost:3000/#floating-desk';
  }
  return `file://${path.join(__dirname, 'dist', 'index.html')}#floating-desk`;
};

const getTrayIcon = () => {
  const iconPaths = [
    path.join(__dirname, 'public', 'icon.png'),
    path.join(__dirname, 'dist', 'icon.png'),
    path.join(app.getAppPath(), 'public', 'icon.png')
  ];
  for (const iconPath of iconPaths) {
    if (fs.existsSync(iconPath)) {
      return nativeImage.createFromPath(iconPath);
    }
  }
  return nativeImage.createEmpty();
};

const showMainWindow = () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
};

const resizeFloatingDesk = (layout) => {
  // Fixed size popup - layout resizing is no longer used for window bounds
};

const positionWindowNearTray = (trayBounds) => {
  if (!floatingDeskWindow || floatingDeskWindow.isDestroyed()) return;

  const winSize = lastFloatingDeskSize;
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const workArea = display.workArea;

  let x = workArea.x + workArea.width - winSize.width - 12;
  let y = workArea.y + workArea.height - winSize.height - 12;

  if (trayBounds) {
    if (trayBounds.y > workArea.height / 2) {
      // Taskbar at the bottom
      x = Math.max(workArea.x, Math.min(trayBounds.x + (trayBounds.width / 2) - (winSize.width / 2), workArea.x + workArea.width - winSize.width - 12));
      y = trayBounds.y - winSize.height - 4;
    } else if (trayBounds.y < workArea.height / 2 && trayBounds.y + trayBounds.height > 0) {
      // Taskbar at the top
      x = Math.max(workArea.x, Math.min(trayBounds.x + (trayBounds.width / 2) - (winSize.width / 2), workArea.x + workArea.width - winSize.width - 12));
      y = trayBounds.y + trayBounds.height + 4;
    } else if (trayBounds.x < workArea.width / 2) {
      // Taskbar on the left
      x = trayBounds.x + trayBounds.width + 4;
      y = Math.max(workArea.y, Math.min(trayBounds.y + (trayBounds.height / 2) - (winSize.height / 2), workArea.y + workArea.height - winSize.height - 12));
    } else {
      // Taskbar on the right
      x = trayBounds.x - winSize.width - 4;
      y = Math.max(workArea.y, Math.min(trayBounds.y + (trayBounds.height / 2) - (winSize.height / 2), workArea.y + workArea.height - winSize.height - 12));
    }
  }

  x = Math.max(workArea.x + 8, Math.min(x, workArea.x + workArea.width - winSize.width - 8));
  y = Math.max(workArea.y + 8, Math.min(y, workArea.y + workArea.height - winSize.height - 8));

  floatingDeskWindow.setBounds({ x, y, width: winSize.width, height: winSize.height });
};

const toggleFloatingDeskWindow = (trayBounds) => {
  if (!floatingDeskWindow || floatingDeskWindow.isDestroyed()) {
    createFloatingDeskWindow();
  }

  if (floatingDeskWindow.isVisible()) {
    floatingDeskWindow.hide();
  } else {
    positionWindowNearTray(trayBounds);
    floatingDeskWindow.show();
    floatingDeskWindow.focus();
  }
};

let dragOffset = null;
ipcMain.on('workdesk-drag-start', () => {});
ipcMain.on('workdesk-drag', () => {});
ipcMain.on('workdesk-drag-end', () => {});

const broadcastWorkdeskState = (state) => {
  latestWorkdeskState = state;
  if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) {
    floatingDeskWindow.webContents.send('workdesk-state', state);
  }
  updateTrayMenu(state);
};

const updateTrayMenu = (state) => {
  if (!tray) return;

  const punchedIn = state?.isPunchedIn;
  const punchedOut = state?.isPunchedOut;
  const userName = state?.userName || 'Office Boy';

  const contextMenu = Menu.buildFromTemplate([
    {
      label: `OBSS Office Boy — ${userName}`,
      enabled: false
    },
    { type: 'separator' },
    {
      label: 'Show Main Window',
      click: () => showMainWindow()
    },
    {
      label: 'Open Dashboard Popup',
      click: () => {
        toggleFloatingDeskWindow(null);
      }
    },
    { type: 'separator' },
    {
      label: punchedOut ? 'Already Punched Out' : (punchedIn ? 'Punch Out' : 'Punch In'),
      enabled: !!state?.isLoggedIn && !punchedOut,
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('workdesk-tray-punch', punchedIn ? 'out' : 'in');
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.setToolTip(
    state?.isLoggedIn
      ? `${userName} — ${punchedOut ? 'Punched Out' : punchedIn ? 'On Duty' : 'Off Duty'}`
      : 'OBSS Office Boy'
  );
};

const createTray = () => {
  if (tray) return;
  tray = new Tray(getTrayIcon());
  updateTrayMenu(latestWorkdeskState);
  tray.on('double-click', () => showMainWindow());

  tray.on('click', (event, bounds) => {
    if (latestWorkdeskState && latestWorkdeskState.isLoggedIn) {
      toggleFloatingDeskWindow(bounds);
    } else {
      showMainWindow();
    }
  });
};

const createFloatingDeskWindow = () => {
  if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) return;

  const winSize = lastFloatingDeskSize;
  const display = screen.getPrimaryDisplay();
  const workArea = display.workArea;

  floatingDeskWindow = new BrowserWindow({
    width: winSize.width,
    height: winSize.height,
    minWidth: 500,
    minHeight: 280,
    x: workArea.x + workArea.width - winSize.width - 16,
    y: workArea.y + workArea.height - winSize.height - 16,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    hasShadow: true,
    show: false,
    focusable: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  floatingDeskWindow.on('resize', () => {
    if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) {
      const [width, height] = floatingDeskWindow.getSize();
      lastFloatingDeskSize = { width, height };
    }
  });

  floatingDeskWindow.setAlwaysOnTop(true, 'floating');
  floatingDeskWindow.loadURL(getFloatingUrl()).catch(console.error);

  floatingDeskWindow.webContents.on('did-finish-load', () => {
    if (latestWorkdeskState) {
      floatingDeskWindow.webContents.send('workdesk-state', latestWorkdeskState);
    }
    // Send panel layout mode
    floatingDeskWindow.webContents.send('workdesk-layout', 'panel');
  });

  // Automatically hide when window blurs (loses focus)
  floatingDeskWindow.on('blur', () => {
    if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) {
      floatingDeskWindow.hide();
      // Restore focus to main window if visible
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
        mainWindow.focus();
      }
    }
  });

  floatingDeskWindow.on('closed', () => {
    floatingDeskWindow = null;
    floatingDeskLayout = 'collapsed';
  });
};

const showFloatingWindows = () => {
  // Pre-create the window in the background (hidden) so it is instant when clicked
  createFloatingDeskWindow();
};

const hideFloatingWindows = () => {
  if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) {
    floatingDeskWindow.hide();
  }
};

ipcMain.on('workdesk-show-floating', () => {
  showFloatingWindows();
});

const showNotificationToast = (notificationData) => {
  const { title, description, taskId } = notificationData;

  if (Notification.isSupported()) {
    const notification = new Notification({
      title: title || 'OBSS Office Boy',
      body: description || '',
      icon: getTrayIcon()
    });

    notification.on('click', () => {
      showMainWindow();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('workdesk-open-task', taskId);
      }
    });

    notification.show();
  }
};

ipcMain.on('workdesk-trigger-notification', (_event, data) => {
  showNotificationToast(data);
});

ipcMain.on('workdesk-notification-click', (_event, taskId) => {
  if (notificationWindow && !notificationWindow.isDestroyed()) {
    notificationWindow.close();
  }
  showMainWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('workdesk-open-task', taskId);
  }
});

ipcMain.on('workdesk-notification-close', () => {
  if (notificationWindow && !notificationWindow.isDestroyed()) {
    notificationWindow.close();
  }
});

ipcMain.on('workdesk-hide-floating', () => {
  hideFloatingWindows();
});

ipcMain.on('workdesk-sync-state', (_event, state) => {
  broadcastWorkdeskState(state);
});

ipcMain.on('workdesk-set-layout', (_event, layout) => {
  // Stubbed - layout is fixed
});

ipcMain.on('workdesk-set-expanded', (_event, expanded) => {
  // Stubbed - layout is fixed
});

ipcMain.on('workdesk-set-always-on-top', (_event, alwaysOnTop) => {
  if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) {
    floatingDeskWindow.setAlwaysOnTop(alwaysOnTop, 'floating');
  }
});

ipcMain.on('workdesk-open-devtools', () => {
  if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) {
    floatingDeskWindow.webContents.openDevTools();
  }
});

ipcMain.on('workdesk-hide-widget', () => {
  if (floatingDeskWindow && !floatingDeskWindow.isDestroyed()) {
    floatingDeskWindow.hide();
  }
});

ipcMain.on('workdesk-punch-action', (_event, action) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('workdesk-punch-action', action);
  }
});

ipcMain.on('workdesk-update-task', (_event, payload) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('workdesk-update-task', payload);
  }
});

ipcMain.on('workdesk-update-ticket', (_event, payload) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('workdesk-update-ticket', payload);
  }
});

ipcMain.on('workdesk-send-chat', (_event, payload) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('workdesk-send-chat', payload);
  }
});

ipcMain.on('workdesk-open-task', (_event, taskId) => {
  showMainWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('workdesk-open-task', taskId);
  }
});

ipcMain.on('workdesk-show-main', () => {
  showMainWindow();
});

ipcMain.on('workdesk-quit', () => {
  isQuitting = true;
  app.quit();
});

// Register IPC window control handlers
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('select-file', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    title: 'Select Digital Document',
    buttonLabel: 'Select Document'
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0];
});

const getGoogleDriveDir = () => {
  const homeDir = app.getPath('home');
  const possiblePaths = [
    path.join(homeDir, 'Google Drive', 'My Drive'),
    path.join(homeDir, 'Google Drive'),
    path.join(homeDir, 'GoogleDrive'),
    path.join(homeDir, 'GoogleDriveSync')
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  const fallback = path.join(homeDir, 'GoogleDriveSync');
  if (!fs.existsSync(fallback)) {
    fs.mkdirSync(fallback, { recursive: true });
  }
  return fallback;
};

const getMimeType = (fileName) => {
  const ext = path.extname(fileName).toLowerCase();
  switch (ext) {
    case '.xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case '.xls':
      return 'application/vnd.ms-excel';
    case '.pdf':
      return 'application/pdf';
    case '.docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.doc':
      return 'application/msword';
    case '.csv':
      return 'text/csv';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.txt':
      return 'text/plain';
    default:
      return 'application/octet-stream';
  }
};

const fetchWithTimeout = async (url, options = {}) => {
  const { timeout = 8000, ...fetchOptions } = options;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal
    });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
};

const getOrCreateFolder = async (folderName, parentFolderId, googleAccessToken) => {
  const escapedName = folderName.replace(/'/g, "\\'");
  let query = `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  if (parentFolderId) {
    query += ` and '${parentFolderId}' in parents`;
  } else {
    query += ` and 'root' in parents`;
  }
  
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`;
  const searchRes = await fetchWithTimeout(searchUrl, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${googleAccessToken}`
    }
  });
  
  if (!searchRes.ok) {
    const errText = await searchRes.text();
    throw new Error(`Folder search failed: ${searchRes.statusText} - ${errText}`);
  }
  
  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }
  
  const createMetadata = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder'
  };
  if (parentFolderId) {
    createMetadata.parents = [parentFolderId];
  } else {
    createMetadata.parents = ['root'];
  }
  
  const createRes = await fetchWithTimeout('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${googleAccessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(createMetadata)
  });
  
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Folder creation failed: ${createRes.statusText} - ${errText}`);
  }
  
  const createData = await createRes.json();
  return createData.id;
};

const getOrCreateFolderHierarchy = async (folderPathArray, googleAccessToken) => {
  let parentId = null;
  
  // 1. Ensure root "Office Boy" folder exists
  parentId = await getOrCreateFolder('Office Boy', null, googleAccessToken);
  
  // 2. Iterate through subfolders
  for (const folderName of folderPathArray) {
    if (folderName && folderName.trim()) {
      parentId = await getOrCreateFolder(folderName.trim(), parentId, googleAccessToken);
    }
  }
  
  return parentId;
};

const uploadToGoogleDrive = async (filePath, fileName, googleAccessToken, parentFolderId = null) => {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Local file not found: ${filePath}`);
  }

  const ext = path.extname(filePath).toLowerCase();
  let driveFileName = fileName;
  if (ext && !driveFileName.toLowerCase().endsWith(ext)) {
    driveFileName = fileName + ext;
  }

  const mimeType = getMimeType(filePath);
  const fileMetadata = {
    name: driveFileName,
    mimeType: mimeType
  };
  if (parentFolderId) {
    fileMetadata.parents = [parentFolderId];
  }

  const fileContent = fs.readFileSync(filePath);
  const boundary = 'foo_bar_boundary_office_boy';
  const startBoundary = `--${boundary}\r\n`;
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartRequestBody = Buffer.concat([
    Buffer.from(startBoundary + 'Content-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(fileMetadata)),
    Buffer.from(delimiter + `Content-Type: ${mimeType}\r\n\r\n`),
    fileContent,
    Buffer.from(closeDelimiter)
  ]);

  const response = await fetchWithTimeout('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${googleAccessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
      'Content-Length': multipartRequestBody.length.toString()
    },
    body: multipartRequestBody
  });

  if (!response.ok) {
    const errText = await response.text();
    let detail = errText;
    try {
      const parsed = JSON.parse(errText);
      if (parsed.error && parsed.error.message) {
        detail = parsed.error.message;
      }
    } catch (e) {}
    throw new Error(`Google Drive upload failed: ${response.status} ${response.statusText} - ${detail}`);
  }

  const result = await response.json();
  return {
    fileId: result.id,
    webViewLink: result.webViewLink
  };
};

const shareGoogleDriveFile = async (fileId, email, googleAccessToken) => {
  const response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${googleAccessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      role: 'reader',
      type: 'user',
      emailAddress: email
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    let detail = errText;
    try {
      const parsed = JSON.parse(errText);
      if (parsed.error && parsed.error.message) {
        detail = parsed.error.message;
      }
    } catch (e) {}
    console.error(`Failed to share Google Drive file ${fileId} with ${email}: ${response.status} - ${detail}`);
  } else {
    console.log(`Successfully shared Google Drive file ${fileId} with ${email}`);
  }
};

const makeGoogleDriveFilePublic = async (fileId, googleAccessToken) => {
  const response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${googleAccessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      role: 'reader',
      type: 'anyone'
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error(`Failed to make Google Drive file public ${fileId}: ${response.status} - ${errText}`);
  } else {
    console.log(`Successfully made Google Drive file public: ${fileId}`);
  }
};

const downloadFromGoogleDrive = async (fileId, downloadPath, googleAccessToken) => {
  let response;

  if (googleAccessToken) {
    try {
      console.log(`Attempting authenticated Google Drive download for file ID: ${fileId}`);
      response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${googleAccessToken}`
        }
      });
    } catch (e) {
      console.error("Authenticated download error, falling back to public download:", e);
    }
  }

  if (!response || !response.ok) {
    console.log(`Attempting public download for file ID: ${fileId}`);
    response = await fetchWithTimeout(`https://drive.google.com/uc?export=download&id=${fileId}`, {
      method: 'GET'
    });
  }

  if (!response.ok) {
    const errText = await response.text();
    let detail = errText;
    try {
      const parsed = JSON.parse(errText);
      if (parsed.error && parsed.error.message) {
        detail = parsed.error.message;
      }
    } catch (e) {}
    throw new Error(`Google Drive download failed: ${response.status} ${response.statusText} - ${detail}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  fs.writeFileSync(downloadPath, buffer);
};

ipcMain.handle('open-file', async (event, payload) => {
  try {
    let filePath = typeof payload === 'string' ? payload : payload.filePath;
    let googleDriveFileId = typeof payload === 'string' ? null : payload.googleDriveFileId;
    let googleAccessToken = typeof payload === 'string' ? null : payload.googleAccessToken;

    if (filePath && (filePath.startsWith('http://') || filePath.startsWith('https://'))) {
      await shell.openExternal(filePath);
      return { success: true };
    }

    let targetPath = filePath;
    const fileName = path.basename(filePath);
    const driveDir = getGoogleDriveDir();
    let downloadedFromCloud = false;

    // Check if the original file path exists.
    // If it doesn't, try to fetch it.
    if (!fs.existsSync(filePath)) {
      // 1. Primary: Download from Google Drive cloud using API
      if (googleDriveFileId && googleAccessToken) {
        try {
          console.log(`Attempting real Google Drive download for file ID: ${googleDriveFileId}`);
          const downloadsDir = app.getPath('downloads');
          const localDownloadPath = path.join(downloadsDir, fileName);
          
          await downloadFromGoogleDrive(googleDriveFileId, localDownloadPath, googleAccessToken);
          targetPath = localDownloadPath;
          downloadedFromCloud = true;

          if (Notification.isSupported()) {
            new Notification({
              title: 'Google Drive Cloud Downloaded',
              body: `Document "${fileName}" was downloaded from Google Drive Cloud to your Downloads folder.`,
              icon: path.join(__dirname, 'public', 'icon.png')
            }).show();
          }
        } catch (err) {
          console.error('Google Drive Cloud download failed, trying local drive fallback:', err);
        }
      }

      // 2. Fallback: Check if it exists in the local Google Drive Sync directory.
      if (!downloadedFromCloud) {
        const driveFilePath = path.join(driveDir, fileName);
        if (fs.existsSync(driveFilePath)) {
          // Automatically download to user's local Downloads folder!
          const downloadsDir = app.getPath('downloads');
          const localDownloadPath = path.join(downloadsDir, fileName);
          
          fs.copyFileSync(driveFilePath, localDownloadPath);
          targetPath = localDownloadPath;
          
          // Show native Windows notification about the auto-download
          if (Notification.isSupported()) {
            new Notification({
              title: 'Google Drive Auto-Download',
              body: `Document "${fileName}" was downloaded from Google Drive to your Downloads folder.`,
              icon: path.join(__dirname, 'public', 'icon.png')
            }).show();
          }
        }
      }
    }

    const error = await shell.openPath(targetPath);
    if (error) {
      return { success: false, error };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('sync-to-google-drive', async (event, { docId, filePath, fileName, assignedEmails, googleAccessToken, folderPath }) => {
  try {
    let fileId = `drive-${Date.now()}`;
    let webViewLink = `https://drive.google.com/open?id=${fileId}`;
    let uploadSuccess = false;
    let errorMsg = null;

    if (googleAccessToken) {
      try {
        let parentFolderId = null;
        if (folderPath && folderPath.length > 0) {
          try {
            console.log(`[Google Drive] Ensuring folder hierarchy exists: ${folderPath.join('/')}`);
            parentFolderId = await getOrCreateFolderHierarchy(folderPath, googleAccessToken);
            console.log(`[Google Drive] Resolved parent folder ID: ${parentFolderId}`);
          } catch (folderErr) {
            console.error('Failed to resolve Google Drive folder path, uploading to root:', folderErr);
          }
        }

        console.log(`Attempting real Google Drive upload for file: ${fileName}`);
        const uploadResult = await uploadToGoogleDrive(filePath, fileName, googleAccessToken, parentFolderId);
        fileId = uploadResult.fileId;
        webViewLink = uploadResult.webViewLink;
        uploadSuccess = true;

        // Make the file public (anyone with link can read/download)
        await makeGoogleDriveFilePublic(fileId, googleAccessToken);

        // Share the file with assigned staff emails
        if (assignedEmails && assignedEmails.length > 0) {
          for (const email of assignedEmails) {
            await shareGoogleDriveFile(fileId, email, googleAccessToken);
          }
        }
      } catch (err) {
        console.error('Google Drive API upload failed, falling back to local copy:', err);
        errorMsg = err.message;
      }
    } else {
      errorMsg = 'No Google access token available. Please log in with Google.';
    }

    // Always do the local sync directory backup as well (for offline/dual compatibility)
    const driveDir = getGoogleDriveDir();
    const targetPath = path.join(driveDir, fileName);
    if (filePath && fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, targetPath);
    } else {
      // Create mock placeholder file if the original file path isn't local
      fs.writeFileSync(targetPath, `Simulated Google Drive file contents for document ${docId}.\nOriginal Path: ${filePath}`);
    }

    // Create sync metadata file
    const metaPath = path.join(driveDir, `${fileName}.meta.json`);
    const meta = {
      docId,
      fileName,
      filePath,
      syncedAt: new Date().toISOString(),
      assignedEmails: assignedEmails || [],
      googleDriveFileId: uploadSuccess ? fileId : null
    };
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));

    // Show native system notification for successful sync
    if (Notification.isSupported()) {
      new Notification({
        title: uploadSuccess ? 'Google Drive Cloud Synced' : 'Google Drive Synced',
        body: uploadSuccess 
          ? `Document "${fileName}" was uploaded to your Google Drive and shared with assigned staff.`
          : `Document "${fileName}" was successfully synced locally. (Cloud upload failed: ${errorMsg || 'No token'})`,
        icon: path.join(__dirname, 'public', 'icon.png')
      }).show();
    }

    return {
      success: uploadSuccess,
      fileId: uploadSuccess ? fileId : null,
      webViewLink: uploadSuccess ? webViewLink : null,
      error: errorMsg
    };
  } catch (err) {
    console.error('Error syncing to Google Drive:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('create-google-drive-folder', async (event, { folderPath, googleAccessToken }) => {
  try {
    if (!googleAccessToken) {
      return { success: false, error: 'No Google access token available.' };
    }
    if (!folderPath || folderPath.length === 0) {
      return { success: false, error: 'No folder path provided.' };
    }
    console.log(`[Google Drive] Proactively creating folder hierarchy: ${folderPath.join('/')}`);
    const folderId = await getOrCreateFolderHierarchy(folderPath, googleAccessToken);
    return { success: true, folderId };
  } catch (err) {
    console.error('Error in create-google-drive-folder handler:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('open-google-drive-sync-folder', async () => {
  try {
    const driveDir = getGoogleDriveDir();
    await shell.openPath(driveDir);
    return { success: true };
  } catch (err) {
    console.error('Error opening Drive sync folder:', err);
    return { success: false, error: err.message };
  }
});

const { createStore, decode } = require('./backup.cjs');
const workspace = createStore(app.getPath('userData'));
let updateReady = false;
let saveWarning = false;

function checkpoint(reason) {
  try {
    if (!workspace.backup(reason) && reason !== 'update') throw Error('No workspace saved yet.');
    return true;
  } catch (error) {
    console.error('[Backup]', error);
    dialog.showErrorBox('Office Boy backup failed', error.message);
    return false;
  }
}

function restoreAtStartup() {
  const selected = dialog.showOpenDialogSync({
    title: 'Restore Office Boy backup', defaultPath: workspace.dir,
    properties: ['openFile'], filters: [{name:'Office Boy backup',extensions:['json']}]
  });
  if (!selected?.length) return;
  const raw = fs.readFileSync(selected[0], 'utf8');
  const source = decode(raw,true);
  const action = source.scope === 'companies' ? 'Replace the included companies' : 'Replace the entire local workspace';
  const choice = dialog.showMessageBoxSync({
    type:'warning', title:'Office Boy recovery', buttons:['Cancel','Restore'], defaultId:0, cancelId:0,
    message: action + ' from ' + path.basename(selected[0]) + '?',
    detail: [source.format ? 'Verified snapshot from ' + source.createdAt : 'Legacy file without a checksum. Use only a trusted copy.',
      'Companies: ' + source.data.companies.length,
      'A valid current workspace will be backed up first. Cloud data and pending sync operations are unchanged.',
      'Restart offline to inspect recovered records before reconnecting.'].join('\n')
  });
  if (choice !== 1) return;
  workspace.restore(raw);
  dialog.showMessageBoxSync({type:'info',message:'Local restore completed. Restart Office Boy offline to review your data.'});
}

ipcMain.handle('load-app-data', () => {
  try { return {success:true,...workspace.load()}; }
  catch (error) { return {success:false,error:error.message}; }
});

ipcMain.handle('save-app-data', (event,data) => {
  if (event.sender !== mainWindow?.webContents) return {success:false,error:'Only the main window can save the workspace.'};
  try {
    workspace.save(data);
    saveWarning = false;
    return {success:true};
  } catch (error) {
    if (!saveWarning) dialog.showErrorBox('Office Boy could not save the workspace',error.message);
    saveWarning = true;
    return {success:false,error:error.message};
  }
});

ipcMain.handle('backup-checkpoint', (event,reason) =>
  event.sender === mainWindow?.webContents && ['reset','delete'].includes(reason) && checkpoint(reason));

const getCredentialsPath = () => {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  return isDev
    ? path.join(app.getAppPath(), 'credentials.json')
    : path.join(app.getPath('userData'), 'credentials.json');
};

ipcMain.handle('load-credentials', async () => {
  try {
    const credsPath = getCredentialsPath();
    if (fs.existsSync(credsPath)) {
      const raw = fs.readFileSync(credsPath, 'utf-8');
      return { success: true, data: JSON.parse(raw) };
    }
    return { success: true, data: null };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-credentials', async (event, data) => {
  try {
    const credsPath = getCredentialsPath();
    fs.writeFileSync(credsPath, JSON.stringify(data, null, 2), 'utf-8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: execute Cloudflare D1 query via main process without CORS restrictions
ipcMain.handle('execute-d1-query', async (event, { endpoint, headers, body }) => {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: headers || { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const status = res.status;
    const ok = res.ok;
    const text = await res.text();

    return { ok, status, text };
  } catch (err) {
    return { ok: false, status: 500, error: err.message || String(err) };
  }
});

const http = require('http');
let authServer = null;

ipcMain.handle('start-google-sign-in', (event, arg) => {
  return new Promise((resolve, reject) => {
    let config, silent = false;
    if (arg && arg.config) {
      config = arg.config;
      silent = !!arg.silent;
    } else {
      config = arg;
    }

    let isCompleted = false;
    let authWindow = null;

    const cleanup = () => {
      if (authWindow && !authWindow.isDestroyed()) {
        authWindow.destroy();
        authWindow = null;
      }
      if (authServer) {
        try {
          authServer.close();
        } catch (e) {}
        authServer = null;
      }
    };

    const resolvePromise = (val) => {
      if (isCompleted) return;
      isCompleted = true;
      resolve(val);
      cleanup();
    };

    const rejectPromise = (err) => {
      if (isCompleted) return;
      isCompleted = true;
      reject(err);
      cleanup();
    };

    if (authServer) {
      try {
        authServer.close();
      } catch (e) { }
      authServer = null;
    }

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <title>OBSS Office Boy - Secure Login</title>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #090d16;
      color: #f1f5f9;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      overflow: hidden;
      position: relative;
    }
    
    /* Background Glow Blobs */
    .bg-glow {
      position: absolute;
      width: 100%;
      height: 100%;
      top: 0;
      left: 0;
      z-index: 0;
      overflow: hidden;
    }
    .blob {
      position: absolute;
      border-radius: 50%;
      filter: blur(140px);
      opacity: 0.25;
      mix-blend-mode: screen;
    }
    .blob-1 {
      width: 500px;
      height: 500px;
      background: radial-gradient(circle, #215893 0%, #0c2b4c 100%);
      top: -150px;
      left: -150px;
      animation: float1 12s infinite alternate ease-in-out;
    }
    .blob-2 {
      width: 600px;
      height: 600px;
      background: radial-gradient(circle, #ffd133 0%, #9e7f12 100%);
      bottom: -200px;
      right: -150px;
      animation: float2 15s infinite alternate ease-in-out;
    }
    .blob-3 {
      width: 400px;
      height: 400px;
      background: radial-gradient(circle, #215893 0%, #ffd133 100%);
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      opacity: 0.1;
      animation: float3 20s infinite linear;
    }

    @keyframes float1 {
      0% { transform: translate(0, 0) scale(1); }
      100% { transform: translate(60px, 40px) scale(1.1); }
    }
    @keyframes float2 {
      0% { transform: translate(0, 0) scale(1); }
      100% { transform: translate(-80px, -50px) scale(1.05); }
    }
    @keyframes float3 {
      0% { transform: translate(-50%, -50%) rotate(0deg); }
      100% { transform: translate(-50%, -50%) rotate(360deg); }
    }

    /* Glassmorphic Container */
    .card {
      position: relative;
      z-index: 10;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(24px);
      -webkit-backdrop-filter: blur(24px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 48px 40px;
      border-radius: 28px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5), 
                  0 0 40px rgba(59, 130, 246, 0.05);
      text-align: center;
      max-width: 440px;
      width: 90%;
      box-sizing: border-box;
      transition: all 0.5s cubic-bezier(0.16, 1, 0.3, 1);
    }
    
    .logo-container {
      display: flex;
      justify-content: center;
      margin-bottom: 28px;
    }

    h1 {
      font-size: 32px;
      font-weight: 800;
      margin: 0 0 12px 0;
      background: linear-gradient(135deg, #ffffff 0%, #94a3b8 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      letter-spacing: -0.5px;
    }
    p {
      color: #94a3b8;
      font-size: 15px;
      line-height: 1.6;
      margin: 0 0 32px 0;
      font-weight: 400;
    }
    
    /* Interactive Button */
    .btn {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 16px 32px;
      font-size: 15px;
      font-weight: 600;
      border-radius: 16px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      width: 100%;
      box-sizing: border-box;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15), 
                  0 0 0 1px rgba(255, 255, 255, 0.05) inset;
    }
    .btn:hover:not(:disabled) {
      background: #f8fafc;
      transform: translateY(-2px);
      box-shadow: 0 12px 20px -5px rgba(0, 0, 0, 0.3), 
                  0 0 12px rgba(59, 130, 246, 0.3);
    }
    .btn:active:not(:disabled) {
      transform: translateY(0);
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.15);
    }
    .btn:disabled {
      background: rgba(255, 255, 255, 0.1);
      color: #64748b;
      border-color: rgba(255, 255, 255, 0.05);
      cursor: not-allowed;
      box-shadow: none;
    }
    
    .spinner {
      width: 20px;
      height: 20px;
      border: 2px solid rgba(255, 255, 255, 0.1);
      border-top-color: #3b82f6;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      display: inline-block;
    }
    .btn-spinner {
      border-top-color: #0f172a;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Statuses & Notifications */
    .status-container {
      margin-top: 24px;
      min-height: 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
    }
    .status-text {
      font-size: 14px;
      font-weight: 500;
      color: #64748b;
      transition: all 0.3s ease;
      word-break: break-all;
    }
    
    .alert {
      background: rgba(239, 68, 68, 0.08);
      border: 1px solid rgba(239, 68, 68, 0.2);
      border-radius: 14px;
      padding: 14px 18px;
      color: #fca5a5;
      font-size: 13.5px;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      text-align: left;
      width: 100%;
      box-sizing: border-box;
      animation: alertSlideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    @keyframes alertSlideIn {
      from { transform: translateY(10px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    .alert-icon {
      flex-shrink: 0;
      color: #ef4444;
      margin-top: 2px;
    }
    
    /* Transitions */
    #loginFlow {
      transition: opacity 0.3s ease, transform 0.3s ease;
    }
    #successFlow {
      display: none;
      opacity: 0;
      transform: scale(0.95);
      transition: opacity 0.4s ease, transform 0.4s ease;
    }
    
    /* Success View */
    .success-icon-wrapper {
      width: 72px;
      height: 72px;
      background: rgba(16, 185, 129, 0.08);
      border: 1px solid rgba(16, 185, 129, 0.2);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px auto;
      box-shadow: 0 0 24px rgba(16, 185, 129, 0.15);
      animation: pulseSuccess 2s infinite;
    }
    @keyframes pulseSuccess {
      0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4); }
      70% { box-shadow: 0 0 0 16px rgba(16, 185, 129, 0); }
      100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
    }
    .success-icon {
      color: #10b981;
    }
    .success-title {
      color: #10b981;
      font-size: 22px;
      font-weight: 700;
      margin-bottom: 12px;
    }
    .success-desc {
      color: #94a3b8;
      font-size: 15px;
      line-height: 1.6;
    }
  </style>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js"></script>
</head>
<body>
  <!-- Ambient background glow elements -->
  <div class="bg-glow">
    <div class="blob blob-1"></div>
    <div class="blob blob-2"></div>
    <div class="blob blob-3"></div>
  </div>

  <div class="card">
    <div id="loginFlow">
      <div class="logo-container">
        <img src="NPS.png" alt="NPS Logo" style="height: 64px; width: auto; object-fit: contain; image-rendering: -webkit-optimize-contrast;" />
      </div>
      <h1>OBSS Office Boy</h1>
      <p>Authenticate using your Google Account to sign into the Office Boy desktop application securely.</p>
      
      <button class="btn" id="loginBtn" disabled>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
        </svg>
        <span id="btnText">Checking Google Session...</span>
      </button>

      <div class="status-container">
        <div id="statusText" class="status-text">Checking for existing Google session...</div>
        <div id="errorBanner" style="display: none; width: 100%;"></div>
      </div>
    </div>

    <div id="successFlow">
      <div class="success-icon-wrapper">
        <svg class="success-icon" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </div>
      <div class="success-title">Success!</div>
      <div class="success-desc">
        Authentication was successful. You can now safely close this browser tab and return to the Office Boy desktop application.
      </div>
    </div>
  </div>

  <script>
    const firebaseConfig = CONFIG_PLACEHOLDER;
    firebase.initializeApp(firebaseConfig);
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    
    const urlParams = new URLSearchParams(window.location.search);
    const isSilent = urlParams.get('silent') === 'true';
    
    if (isSilent) {
      // Allow silent sign-in
    } else {
      provider.setCustomParameters({ prompt: 'select_account' });
    }

    const loginBtn = document.getElementById('loginBtn');
    const btnText = document.getElementById('btnText');
    const statusText = document.getElementById('statusText');
    const errorBanner = document.getElementById('errorBanner');
    const loginFlow = document.getElementById('loginFlow');
    const successFlow = document.getElementById('successFlow');

    const GOOGLE_ICON_HTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">' +
      '<path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>' +
      '<path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>' +
      '<path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>' +
      '<path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>' +
      '</svg>';

    function showError(message) {
      errorBanner.innerHTML = '<div class="alert">' +
        '<svg class="alert-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="10"></circle>' +
          '<line x1="12" y1="8" x2="12" y2="12"></line>' +
          '<line x1="12" y1="16" x2="12.01" y2="16"></line>' +
        '</svg>' +
        '<div id="errorText"></div>' +
      '</div>';
      document.getElementById("errorText").textContent = message;
      errorBanner.style.display = "block";
      statusText.innerText = "";
    }

    function sendTokenToApp(user, token) {
      statusText.innerText = 'Authenticated! Connecting to application...';
      
      fetch('/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          name: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || undefined,
          googleAccessToken: token
        })
      }).then((res) => {
        if (!res.ok) throw new Error('Failed to transmit authorization to application.');
        
        if (isSilent) {
          // Success
        } else {
          loginFlow.style.opacity = '0';
          loginFlow.style.transform = 'scale(0.95)';
          setTimeout(() => {
            loginFlow.style.display = 'none';
            successFlow.style.display = 'block';
            successFlow.offsetHeight;
            successFlow.style.opacity = '1';
            successFlow.style.transform = 'scale(1)';
          }, 300);
        }
      }).catch(err => {
        if (!isSilent) {
          loginBtn.disabled = false;
          loginBtn.innerHTML = GOOGLE_ICON_HTML + '<span>Continue with Google</span>';
          showError('Communication error: ' + err.message);
        } else {
          fetch('/callback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: err.message })
          });
        }
      });
    }

    // Redirect flow listener
    firebase.auth().getRedirectResult()
      .then((result) => {
        if (result && result.credential) {
          const token = result.credential.accessToken;
          if (token) {
            sendTokenToApp(result.user, token);
            return;
          }
        }
        
        if (isSilent) {
          statusText.innerText = 'Refreshing Google Drive connection silently...';
          firebase.auth().signInWithRedirect(provider);
        }
      })
      .catch((error) => {
        console.error("Redirect result error:", error);
        if (isSilent) {
          fetch('/callback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: error.message })
          });
        } else {
          showError(error.message);
        }
      });

    // Observe Firebase Auth state and prompt user to proceed (only for popup mode)
    firebase.auth().onAuthStateChanged((user) => {
      if (isSilent) return;
      loginBtn.disabled = false;
      loginBtn.innerHTML = GOOGLE_ICON_HTML + '<span>Continue with Google</span>';
      if (user) {
        statusText.innerText = 'Google session active (' + user.email + '). Click Continue to link.';
      } else {
        statusText.innerText = '';
      }
    });

    loginBtn.addEventListener('click', () => {
      errorBanner.style.display = 'none';
      errorBanner.innerHTML = '';
      
      loginBtn.disabled = true;
      loginBtn.innerHTML = '<div class="spinner btn-spinner"></div><span>Signing in...</span>';
      statusText.innerText = 'Opening Google Sign-In popup...';

      firebase.auth().signInWithPopup(provider)
        .then((result) => {
          const user = result.user;
          const credential = result.credential;
          const token = credential ? credential.accessToken : null;
          
          if (!token) {
            loginBtn.disabled = false;
            loginBtn.innerHTML = GOOGLE_ICON_HTML + '<span>Continue with Google</span>';
            showError("Google Access Token is missing from the authentication result. Please try signing in again.");
            return;
          }

          sendTokenToApp(user, token);
        })
        .catch((error) => {
          loginBtn.disabled = false;
          loginBtn.innerHTML = GOOGLE_ICON_HTML + '<span>Continue with Google</span>';
          showError(error.message);
        });
    });
  </script>
</body>
</html>`;

    const requestHandler = (req, res) => {
      if (req.url.startsWith('/login') && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(htmlContent.replace('CONFIG_PLACEHOLDER', JSON.stringify(config)));
      } else if (req.url === '/NPS.png' && req.method === 'GET') {
        const pathsToTry = [
          path.join(__dirname, 'public', 'NPS.png'),
          path.join(__dirname, 'dist', 'NPS.png'),
          path.join(__dirname, 'NPS.png'),
          path.join(app.getAppPath(), 'public', 'NPS.png'),
          path.join(app.getAppPath(), 'dist', 'NPS.png')
        ];
        let fileContent = null;
        for (const p of pathsToTry) {
          if (fs.existsSync(p)) {
            fileContent = fs.readFileSync(p);
            break;
          }
        }
        if (fileContent) {
          res.writeHead(200, { 'Content-Type': 'image/png' });
          res.end(fileContent);
        } else {
          res.writeHead(404);
          res.end();
        }
      } else if (req.url === '/callback' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => {
          body += chunk.toString();
        });
        req.on('end', () => {
          try {
            const userProfile = JSON.parse(body);
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ status: 'ok' }));

            if (userProfile.error) {
              rejectPromise(new Error(userProfile.error));
            } else {
              setTimeout(() => {
                resolvePromise(userProfile);
              }, silent ? 0 : 1000);
            }
          } catch (e) {
            res.writeHead(400);
            res.end();
            rejectPromise(e);
          }
        });
      } else {
        res.writeHead(404);
        res.end();
      }
    };

    const openAuthWindow = (port) => {
      const url = `http://localhost:${port}/login` + (silent ? '?silent=true' : '');
      
      if (silent) {
        authWindow = new BrowserWindow({
          width: 500,
          height: 650,
          show: false,
          title: 'OBSS Office Boy - Google Authentication',
          autoHideMenuBar: true,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
          }
        });
        
        authWindow.webContents.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");
        
        authWindow.loadURL(url);
        
        authWindow.on('closed', () => {
          authWindow = null;
          rejectPromise(new Error('Window closed by user'));
        });
      } else {
        shell.openExternal(url).catch((err) => {
          rejectPromise(new Error('Failed to open external browser: ' + err.message));
        });
      }
    };

    const portsToTry = [51234, 51235, 51236, 51237, 51238];
    let portIndex = 0;

    const createAndStartServer = () => {
      authServer = http.createServer(requestHandler);

      authServer.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          portIndex++;
          if (portIndex < portsToTry.length) {
            console.warn(`Port ${portsToTry[portIndex - 1]} in use, trying port ${portsToTry[portIndex]}...`);
            createAndStartServer();
          } else {
            console.warn('All preferred ports in use, trying a random port...');
            startRandomServer();
          }
        } else {
          authServer = null;
          rejectPromise(err);
        }
      });

      const port = portsToTry[portIndex];
      authServer.listen(port, '127.0.0.1', () => {
        console.log('Temporary auth loopback server listening on port ' + port);
        openAuthWindow(port);
      });
    };

    const startRandomServer = () => {
      authServer = http.createServer(requestHandler);

      authServer.on('error', (err) => {
        authServer = null;
        rejectPromise(err);
      });

      authServer.listen(0, '127.0.0.1', () => {
        const port = authServer.address().port;
        console.log('Temporary auth loopback server listening on random port ' + port);
        openAuthWindow(port);
      });
    };

    createAndStartServer();
  });
});

ipcMain.on('window-minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.minimize();
});

ipcMain.on('window-maximize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  }
});

ipcMain.on('window-close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.close();
});

const customWindows = new Set();

ipcMain.on('open-custom-window', (event, route, options = {}) => {
  const isDevMode = process.env.NODE_ENV === 'development' || !app.isPackaged;
  const url = isDevMode 
    ? `http://localhost:3000/#${route}` 
    : `file://${path.join(__dirname, 'dist', 'index.html')}#${route}`;

  const win = new BrowserWindow({
    width: options.width || 1024,
    height: options.height || 768,
    frame: false,
    autoHideMenuBar: true,
    title: options.title || 'Office Boy Window',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  win.loadURL(url).catch(console.error);
  customWindows.add(win);

  win.on('closed', () => {
    customWindows.delete(win);
  });
});

function createWindow(showInitially = false) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    frame: false, // Create a frameless window
    transparent: false,
    backgroundColor: '#ebebf0',
    show: showInitially,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs')
    },
    // Modern titlebar styling matching OBSS brand color
    title: 'OBSS Office Boy'
  });

  if (showInitially) {
    // Maximize window on start to fill the screen
    mainWindow.maximize();
  }

  // Force focus to web contents on window focus/restore to prevent Alt-Tab focus locking
  mainWindow.on('restore', () => {
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.focus();
    }
  });

  mainWindow.on('focus', () => {
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.focus();
    }
  });

  // Scale up the application contents by 15% for better readability on high-DPI screens
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.setZoomFactor(1.15);
  });

  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    const devUrl = 'http://localhost:3000';

    // Retry loop to wait for Vite development server
    const loadURLWithRetry = (url) => {
      mainWindow.loadURL(url).catch((err) => {
        console.log('Vite server not ready yet, retrying in 1s...');
        setTimeout(() => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            loadURLWithRetry(url);
          }
        }, 1000);
      });
    };

    loadURLWithRetry(devUrl);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html')).catch((err) => {
      console.error('Failed to load production index.html:', err);
    });
  }

  mainWindow.on('close', (event) => {
    const isDevMode = process.env.NODE_ENV === 'development' || !app.isPackaged;
    if (!isQuitting && !isDevMode) {
      event.preventDefault();
      mainWindow.hide();
    } else {
      app.quit();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  if (!gotTheLock) return;
  if (process.argv.includes('--restore-backup')) {
    try { restoreAtStartup(); }
    catch (error) { dialog.showErrorBox('Restore failed',error.message); }
    app.quit();
    return;
  }
  try {
    const loaded = workspace.load();
    if (loaded.recovered) dialog.showMessageBoxSync({type:'warning',
      message:'Recovered local records from ' + loaded.recovered,
      detail:'Please review the latest entries. Damaged files are retained in ' + workspace.dir});
    if (loaded.legacy) workspace.backup('upgrade');
  } catch (error) {
    dialog.showErrorBox('Workspace unavailable', error.message + '\nStart Office Boy with --restore-backup to select a backup.');
    app.quit();
    return;
  }
  setInterval(() => {
    try { workspace.backup(); }
    catch (error) { console.error('[Scheduled backup]',error); dialog.showErrorBox('Scheduled backup failed',error.message); }
  }, 3600000).unref();

  // Set display media request handler for WebRTC screen sharing in Electron
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    desktopCapturer.getSources({ types: ['screen'] }).then((sources) => {
      const screenSource = sources.find(s => s.name === 'Entire Screen' || s.name.toLowerCase().includes('screen') || s.id.startsWith('screen:'));
      const selectedSource = screenSource || sources[0];
      if (selectedSource) {
        callback({ video: selectedSource });
      } else {
        callback({ error: 'No screen source found' });
      }
    }).catch((err) => {
      console.error('[Electron Main] Error in setDisplayMediaRequestHandler:', err);
      callback({ error: err.message });
    });
  });

  Menu.setApplicationMenu(null);
  createTray();
  setupAutoUpdater();
  
  // Register startup settings
  if (app.isPackaged) {
    app.setLoginItemSettings({
      openAtLogin: false,
      path: process.execPath
    });
  }
  
  // Create main window and show immediately
  createWindow(true);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(true);
    } else {
      showMainWindow();
    }
  });
});

app.on('before-quit', () => {
  if (updateReady && !checkpoint('update')) autoUpdater.autoInstallOnAppQuit = false;
  isQuitting = true;
});

app.on('window-all-closed', () => {
  // Keep app running in tray when main window is hidden
});

// ─── AUTO-UPDATER ─────────────────────────────────────────────────────────────

const sendUpdaterEvent = (channel, data) => {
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
  autoUpdater.logger = require('electron').app ? console : null;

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
  isQuitting = true;
  autoUpdater.quitAndInstall(false, true);
});

// IPC: get current app version
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});
