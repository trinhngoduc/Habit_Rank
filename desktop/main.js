'use strict';

const fs = require('fs');
const path = require('path');
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  screen,
  shell,
  session,
  nativeImage,
} = require('electron');

const PARTITION = 'persist:focus-main';
const WIDGET_SIZES = {
  std: { width: 230, height: 126 },
  mini: { width: 148, height: 54 },
};

// Prevent Chromium from throttling Pomodoro timers when main window is hidden in Tray
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

let mainWindow = null;
let widgetWindow = null;
let tray = null;
let isQuitting = false;
let currentWidgetSize = 'std';
let latestTimerState = {
  mode: 'f',
  run: false,
  left: 25 * 60,
  total: 25 * 60,
  task: '',
  todayMin: 0,
  todayCount: 0,
  isLong: false,
};
let lastTrayMenuSig = '';

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

function readConfig() {
  const cfgPath = path.join(__dirname, 'config.json');
  let fileCfg = {};
  try {
    fileCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  } catch {
    fileCfg = {};
  }

  const appUrl = (process.env.FOCUS_URL || fileCfg.appUrl || '').trim();
  const isPlaceholder = !appUrl || appUrl.includes('YOUR_DOMAIN_HERE');

  let parsedAppUrl = null;
  if (!isPlaceholder) {
    try {
      const u = new URL(appUrl);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        parsedAppUrl = u;
      }
    } catch {
      parsedAppUrl = null;
    }
  }

  let widgetUrl = (process.env.FOCUS_WIDGET_URL || fileCfg.widgetUrl || '').trim();
  if (!widgetUrl && parsedAppUrl) {
    try {
      widgetUrl = new URL('widget.html', parsedAppUrl).toString();
    } catch {
      widgetUrl = '';
    }
  }

  return {
    appUrl: parsedAppUrl ? parsedAppUrl.toString() : '',
    appOrigin: parsedAppUrl ? parsedAppUrl.origin : '',
    widgetUrl,
    isPlaceholder,
    rawAppUrl: appUrl,
  };
}

const APP_CFG = readConfig();

function buildCleanUserAgent() {
  const raw = app.userAgentFallback || '';
  const appName = (app.getName() || 'focus-desktop').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cleaned = raw
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(new RegExp(`\\s*${appName}\\/[^\\s]+`, 'gi'), '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!/Chrome\/\d+/i.test(cleaned)) {
    return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
  }
  return cleaned;
}

const CLEAN_UA = buildCleanUserAgent();
app.userAgentFallback = CLEAN_UA;

function getWidgetStateFile() {
  return path.join(app.getPath('userData'), 'widget-state.json');
}

function loadWidgetState() {
  try {
    const raw = JSON.parse(fs.readFileSync(getWidgetStateFile(), 'utf8'));
    return {
      x: Number.isFinite(raw?.x) ? Math.round(raw.x) : null,
      y: Number.isFinite(raw?.y) ? Math.round(raw.y) : null,
      size: raw?.size === 'mini' ? 'mini' : 'std',
    };
  } catch {
    return { x: null, y: null, size: 'std' };
  }
}

function saveWidgetState(partial) {
  const prev = loadWidgetState();
  const next = { ...prev, ...partial };
  try {
    fs.writeFileSync(getWidgetStateFile(), JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Ignore disk write errors
  }
}

function clampWidgetPosition(x, y, width, height) {
  const displays = screen.getAllDisplays();
  if (!displays.length) return { x: 40, y: 40 };

  if (Number.isFinite(x) && Number.isFinite(y)) {
    const matching = displays.find((d) => {
      const wa = d.workArea;
      const overlapX = Math.min(x + width, wa.x + wa.width) - Math.max(x, wa.x);
      const overlapY = Math.min(y + height, wa.y + wa.height) - Math.max(y, wa.y);
      return overlapX >= Math.min(80, width * 0.5) && overlapY >= Math.min(40, height * 0.5);
    });
    if (matching) {
      const wa = matching.workArea;
      return {
        x: Math.max(wa.x, Math.min(x, wa.x + wa.width - width)),
        y: Math.max(wa.y, Math.min(y, wa.y + wa.height - height)),
      };
    }
  }

  const primary = screen.getPrimaryDisplay().workArea;
  return {
    x: primary.x + Math.max(12, primary.width - width - 24),
    y: primary.y + Math.max(12, primary.height - height - 24),
  };
}

function getAppIconPath() {
  const ico = path.join(__dirname, 'assets', 'icon.ico');
  if (fs.existsSync(ico)) return ico;
  return path.join(__dirname, 'assets', 'icon.png');
}

function getTrayIcon() {
  const candidates = [
    path.join(__dirname, 'assets', 'tray.png'),
    path.join(__dirname, 'assets', 'icon.png'),
    path.join(__dirname, 'assets', 'icon.ico'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    }
  }
  return nativeImage.createEmpty();
}

function isAuthPopupUrl(rawUrl) {
  if (!rawUrl || rawUrl === 'about:blank') return true;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    if (APP_CFG.appOrigin && u.origin === APP_CFG.appOrigin) return true;
    if (u.pathname.startsWith('/__/auth/')) return true;
    if (u.hostname === 'accounts.google.com' || u.hostname.endsWith('.google.com')) return true;
    if (u.hostname.endsWith('.firebaseapp.com') || u.hostname.endsWith('.web.app')) return true;
    return false;
  } catch {
    return false;
  }
}

function setupWindowOpenRules(wc, parentWin) {
  wc.setWindowOpenHandler(({ url }) => {
    if (isAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 500,
          height: 680,
          parent: parentWin && !parentWin.isDestroyed() ? parentWin : undefined,
          autoHideMenuBar: true,
          icon: getAppIconPath(),
          webPreferences: {
            partition: PARTITION,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }

    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        shell.openExternal(url);
      }
    } catch {
      // Ignore invalid URLs
    }
    return { action: 'deny' };
  });

  wc.on('did-create-window', (childWin) => {
    childWin.webContents.setUserAgent(CLEAN_UA);
    setupWindowOpenRules(childWin.webContents, childWin);
  });
}

function sendToMain(command) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('focus:command', command);
  }
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

function buildTrayMenu() {
  const isBreak = latestTimerState.mode === 'b';
  const modeLabel = isBreak ? (latestTimerState.isLong ? 'Nghỉ dài' : 'Nghỉ ngơi') : 'Tập trung';
  const timeLabel = formatTime(latestTimerState.left);
  const statusText = `${modeLabel} · ${timeLabel}${latestTimerState.run ? ' (Đang chạy)' : ' (Đang dừng)'}`;
  const widgetOpen = !!(widgetWindow && !widgetWindow.isDestroyed());

  return Menu.buildFromTemplate([
    { label: statusText, enabled: false },
    { type: 'separator' },
    {
      label: 'Hiện app chính',
      click: () => showMainWindow(),
    },
    {
      label: widgetOpen ? 'Ẩn / Đóng Đồng hồ nổi' : 'Mở Đồng hồ nổi',
      click: () => {
        if (widgetWindow && !widgetWindow.isDestroyed()) {
          closeWidgetWindow();
        } else {
          openWidgetWindow();
        }
      },
    },
    {
      label: latestTimerState.run ? 'Tạm dừng đồng hồ' : 'Tiếp tục / Bắt đầu',
      click: () => sendToMain('toggle'),
    },
    {
      label: 'Bỏ qua giờ nghỉ',
      visible: isBreak,
      click: () => sendToMain('skip'),
    },
    { type: 'separator' },
    {
      label: 'Thoát hẳn Focus',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
}

function updateTrayDisplay(forceMenu = false) {
  if (!tray) return;
  const modeLabel = latestTimerState.mode === 'b'
    ? (latestTimerState.isLong ? 'Nghỉ dài' : 'Nghỉ ngơi')
    : 'Tập trung';
  const tip = `Focus — ${modeLabel} ${formatTime(latestTimerState.left)}`;
  tray.setToolTip(tip);

  const widgetOpen = !!(widgetWindow && !widgetWindow.isDestroyed());
  const sig = `${latestTimerState.mode}|${latestTimerState.run}|${latestTimerState.isLong}|${widgetOpen}`;
  if (forceMenu || sig !== lastTrayMenuSig) {
    lastTrayMenuSig = sig;
    tray.setContextMenu(buildTrayMenu());
  }
}

function createTray() {
  if (tray) return;
  tray = new Tray(getTrayIcon());
  updateTrayDisplay(true);

  tray.on('click', () => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && mainWindow.isFocused()) {
      mainWindow.hide();
    } else {
      showMainWindow();
    }
  });

  tray.on('right-click', () => {
    tray.setContextMenu(buildTrayMenu());
    tray.popUpContextMenu();
  });
}

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function loadConfigNotice(win, failedUrl) {
  const msg = APP_CFG.isPlaceholder
    ? 'Bạn chưa điền URL web Focus vào file <code>desktop/config.json</code>.'
    : `Không thể tải trang web tại: <code>${escHtml(failedUrl || APP_CFG.rawAppUrl)}</code>`;

  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Focus Desktop — Cấu hình URL</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f8fafc;color:#151a26;padding:24px}
    @media(prefers-color-scheme:dark){body{background:#121722;color:#eef2fa}.card{background:#1b2232;border-color:rgba(255,255,255,.1)}code{background:#252f44}}
    .card{max-width:520px;width:100%;background:#fff;border:1px solid rgba(15,23,42,.1);border-radius:16px;padding:24px;box-shadow:0 12px 32px rgba(15,23,42,.12)}
    h1{margin:0 0 10px;font-size:20px}p{margin:0 0 12px;line-height:1.55;font-size:14px;opacity:.9}
    code{background:#eef2ff;padding:2px 6px;border-radius:6px;font-size:12.5px;word-break:break-all}
    button{margin-top:8px;border:0;border-radius:10px;padding:10px 16px;background:#4466f2;color:#fff;font-weight:700;cursor:pointer}
  </style></head><body><div class="card">
    <h1>Cấu hình URL web Focus</h1>
    <p>${msg}</p>
    <p>Mở file <code>config.json</code> trong thư mục ứng dụng và sửa <code>appUrl</code> thành link web Focus của bạn (ví dụ <code>https://your-app.web.app/focus/focus.html</code>), rồi mở lại ứng dụng.</p>
    ${APP_CFG.appUrl ? '<button id="retryBtn" type="button">Thử tải lại</button><script>document.getElementById("retryBtn").addEventListener("click",()=>{location.href=' + JSON.stringify(APP_CFG.appUrl) + ';});</script>' : ''}
  </div></body></html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 380,
    minHeight: 540,
    title: 'Focus',
    icon: getAppIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.webContents.setUserAgent(CLEAN_UA);
  setupWindowOpenRules(mainWindow.webContents, mainWindow);

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('did-fail-load', (_e, errorCode, _desc, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedURL && validatedURL.startsWith('data:')) return;
    loadConfigNotice(mainWindow, validatedURL);
  });

  if (APP_CFG.appUrl) {
    mainWindow.loadURL(APP_CFG.appUrl);
  } else {
    loadConfigNotice(mainWindow);
  }

  return mainWindow;
}

function loadLocalWidget(win) {
  if (!win || win.isDestroyed()) return;
  const localPath = path.join(__dirname, 'widget.html');
  win.loadFile(localPath, { query: { size: currentWidgetSize } }).catch(() => {});
}

function openWidgetWindow(requestedSize) {
  const saved = loadWidgetState();
  const targetSize = requestedSize === 'mini' || requestedSize === 'std'
    ? requestedSize
    : saved.size;
  currentWidgetSize = targetSize;

  if (widgetWindow && !widgetWindow.isDestroyed()) {
    setWidgetWindowSize(targetSize);
    widgetWindow.show();
    widgetWindow.setAlwaysOnTop(true, 'screen-saver');
    sendToMain('widgetOpened');
    updateTrayDisplay(true);
    return true;
  }

  const dims = WIDGET_SIZES[targetSize] || WIDGET_SIZES.std;
  const pos = clampWidgetPosition(saved.x, saved.y, dims.width, dims.height);

  widgetWindow = new BrowserWindow({
    x: pos.x,
    y: pos.y,
    width: dims.width,
    height: dims.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  widgetWindow.webContents.setUserAgent(CLEAN_UA);
  widgetWindow.setAlwaysOnTop(true, 'screen-saver');
  try {
    widgetWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } catch {
    // Ignore unsupported platform option
  }

  widgetWindow.once('ready-to-show', () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    widgetWindow.showInactive();
    widgetWindow.setAlwaysOnTop(true, 'screen-saver');
    widgetWindow.webContents.send('focus:widget-size', currentWidgetSize);
    widgetWindow.webContents.send('focus:timer-state', latestTimerState);
  });

  let fallbackTriggered = false;
  widgetWindow.webContents.on('did-fail-load', (_e, errorCode, _desc, _url, isMainFrame) => {
    if (!isMainFrame || errorCode === -3 || fallbackTriggered) return;
    fallbackTriggered = true;
    loadLocalWidget(widgetWindow);
  });

  widgetWindow.webContents.on('did-finish-load', async () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    const loadedUrl = widgetWindow.webContents.getURL();
    if (loadedUrl.startsWith('http') && !fallbackTriggered) {
      try {
        const isWidget = await widgetWindow.webContents.executeJavaScript(
          'Boolean(window.__FOCUS_WIDGET__ && document.querySelector("style") && document.querySelector(".card"))'
        );
        if (!isWidget) {
          fallbackTriggered = true;
          loadLocalWidget(widgetWindow);
          return;
        }
      } catch {
        fallbackTriggered = true;
        loadLocalWidget(widgetWindow);
        return;
      }
    }
    widgetWindow.webContents.send('focus:widget-size', currentWidgetSize);
    widgetWindow.webContents.send('focus:timer-state', latestTimerState);
  });

  let moveTimer = null;
  widgetWindow.on('move', () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!widgetWindow || widgetWindow.isDestroyed()) return;
      const [wx, wy] = widgetWindow.getPosition();
      saveWidgetState({ x: wx, y: wy, size: currentWidgetSize });
    }, 180);
  });

  widgetWindow.on('closed', () => {
    clearTimeout(moveTimer);
    widgetWindow = null;
    sendToMain('widgetClosed');
    updateTrayDisplay(true);
  });

  if (APP_CFG.widgetUrl) {
    const remoteUrl = new URL(APP_CFG.widgetUrl);
    remoteUrl.searchParams.set('size', currentWidgetSize);
    widgetWindow.loadURL(remoteUrl.toString(), {
      extraHeaders: 'pragma: no-cache\nCache-Control: no-cache',
    }).catch(() => {
      if (!fallbackTriggered) {
        fallbackTriggered = true;
        loadLocalWidget(widgetWindow);
      }
    });
  } else {
    fallbackTriggered = true;
    loadLocalWidget(widgetWindow);
  }

  sendToMain('widgetOpened');
  updateTrayDisplay(true);
  return true;
}

function closeWidgetWindow() {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.close();
  }
  return true;
}

function setWidgetWindowSize(size) {
  const nextSize = size === 'mini' ? 'mini' : 'std';
  currentWidgetSize = nextSize;
  const dims = WIDGET_SIZES[nextSize];

  if (widgetWindow && !widgetWindow.isDestroyed()) {
    const bounds = widgetWindow.getBounds();
    const pos = clampWidgetPosition(bounds.x, bounds.y, dims.width, dims.height);
    widgetWindow.setResizable(true);
    widgetWindow.setBounds({
      x: pos.x,
      y: pos.y,
      width: dims.width,
      height: dims.height,
    });
    widgetWindow.setResizable(false);
    widgetWindow.webContents.send('focus:widget-size', nextSize);
    saveWidgetState({ x: pos.x, y: pos.y, size: nextSize });
  } else {
    saveWidgetState({ size: nextSize });
  }
  return true;
}

app.on('second-instance', () => {
  showMainWindow();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.whenReady().then(() => {
  const persistentSes = session.fromPartition(PARTITION);
  persistentSes.setUserAgent(CLEAN_UA);

  createMainWindow();
  createTray();

  ipcMain.handle('focus:open-widget', (_event, size) => openWidgetWindow(size));
  ipcMain.handle('focus:close-widget', () => closeWidgetWindow());
  ipcMain.handle('focus:set-widget-size', (_event, size) => setWidgetWindowSize(size));
  ipcMain.handle('focus:get-state', () => ({
    state: latestTimerState,
    size: currentWidgetSize,
  }));

  ipcMain.on('focus:timer-state', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    latestTimerState = { ...latestTimerState, ...payload };
    updateTrayDisplay(false);
    if (widgetWindow && !widgetWindow.isDestroyed()) {
      widgetWindow.webContents.send('focus:timer-state', latestTimerState);
    }
  });

  ipcMain.on('focus:widget-command', (_event, cmd) => {
    if (cmd === 'openMain') {
      showMainWindow();
      sendToMain('openMain');
    } else if (cmd === 'close') {
      closeWidgetWindow();
    } else if (cmd === 'toggle' || cmd === 'skip') {
      sendToMain(cmd);
    }
  });
});

app.on('window-all-closed', () => {
  // Keep running in System Tray until explicit quit on Windows/Linux
  if (process.platform === 'darwin' && isQuitting) {
    app.quit();
  }
});
