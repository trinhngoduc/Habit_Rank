'use strict';

const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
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
  dialog,
  net,
} = require('electron');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const PARTITION = 'persist:focus-main';
const GITHUB_REPO_URL = 'https://github.com/trinhngoduc/Habit_Rank';
const REMOTE_PKG_URL = 'https://raw.githubusercontent.com/trinhngoduc/Habit_Rank/main/desktop/package.json';
const WIDGET_SIZES = {
  dock: { width: 248, height: 42 },
  mini: { width: 182, height: 74 },
  std: { width: 264, height: 154 },
};

// Prevent Chromium from throttling Pomodoro timers when main window is hidden in Tray
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

let mainWindow = null;
let widgetWindow = null;
let tray = null;
let isQuitting = false;
let currentWidgetSize = 'dock';
let currentWidgetDims = { ...WIDGET_SIZES.dock };
let currentWidgetBubble = false;
let currentDockSide = 'left';
let currentBubbleAnchor = { dir: 'up', align: 'left' };
let preBubbleBounds = null;
let latestTimerState = {
  mode: 'f',
  run: false,
  left: 25 * 60,
  total: 25 * 60,
  dirty: false,
  task: '',
  todayMin: 0,
  todayCount: 0,
  isLong: false,
};
let lastTrayMenuSig = '';
let updaterInitialized = false;
let updateCheckInFlight = false;
let interactiveUpdateCheck = false;
let activeAuthCancel = null;
let widgetTopmostTimers = [];
let dockKeepTopInterval = null;
const FIREFOX_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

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

function normalizeWidgetSize(sizeOrOpts) {
  if (sizeOrOpts && typeof sizeOrOpts === 'object') {
    const size = WIDGET_SIZES[sizeOrOpts.size] ? sizeOrOpts.size : (currentWidgetSize || 'dock');
    const base = WIDGET_SIZES[size] || WIDGET_SIZES.dock;
    const width = Number.isFinite(Number(sizeOrOpts.width))
      ? Math.max(150, Math.min(540, Math.round(Number(sizeOrOpts.width))))
      : base.width;
    const height = Number.isFinite(Number(sizeOrOpts.height))
      ? Math.max(36, Math.min(700, Math.round(Number(sizeOrOpts.height))))
      : base.height;
    return { size, width, height };
  }
  const size = WIDGET_SIZES[sizeOrOpts] ? sizeOrOpts : 'dock';
  return { size, ...WIDGET_SIZES[size] };
}

function loadWidgetState() {
  try {
    const raw = JSON.parse(fs.readFileSync(getWidgetStateFile(), 'utf8'));
    const migrated = raw?.modeVersion === 2;
    const size = migrated && WIDGET_SIZES[raw?.size] ? raw.size : 'dock';
    const dockSide = raw?.dockSide === 'right' ? 'right' : 'left';
    return {
      modeVersion: 2,
      x: Number.isFinite(raw?.x) ? Math.round(raw.x) : null,
      y: Number.isFinite(raw?.y) ? Math.round(raw.y) : null,
      dockX: Number.isFinite(raw?.dockX) ? Math.round(raw.dockX) : null,
      dockSide,
      size,
    };
  } catch {
    return { modeVersion: 2, x: null, y: null, dockX: null, dockSide: 'left', size: 'dock' };
  }
}

function saveWidgetState(partial) {
  const prev = loadWidgetState();
  const next = { ...prev, ...partial, modeVersion: 2 };
  try {
    fs.writeFileSync(getWidgetStateFile(), JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Ignore disk write errors
  }
}

function getTargetDisplay(x, y, width, height) {
  const displays = screen.getAllDisplays();
  if (!displays.length) return null;
  if (Number.isFinite(x) && Number.isFinite(y)) {
    const cx = x + width / 2;
    const cy = y + height / 2;
    const inside = displays.find((d) => {
      const b = d.bounds;
      return cx >= b.x && cx <= b.x + b.width && cy >= b.y && cy <= b.y + b.height;
    });
    if (inside) return inside;
    const matching = displays.find((d) => {
      const b = d.bounds;
      const overlapX = Math.min(x + width, b.x + b.width) - Math.max(x, b.x);
      const overlapY = Math.min(y + height, b.y + b.height) - Math.max(y, b.y);
      return overlapX > 0 && overlapY > 0;
    });
    if (matching) return matching;
    let nearest = displays[0];
    let bestDist = Infinity;
    for (const d of displays) {
      const b = d.bounds;
      const nx = Math.max(b.x, Math.min(cx, b.x + b.width));
      const ny = Math.max(b.y, Math.min(cy, b.y + b.height));
      const dist = (cx - nx) ** 2 + (cy - ny) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        nearest = d;
      }
    }
    return nearest;
  }
  return screen.getPrimaryDisplay();
}

function computeTaskbarDockGeometry(display, width, height, dockSide = 'left', dockX = null) {
  const b = display ? display.bounds : { x: 0, y: 0, width: 1366, height: 768 };
  const wa = display ? display.workArea : { x: 0, y: 0, width: 1366, height: 720 };

  const bottomTb = wa.y === b.y ? Math.max(0, (b.y + b.height) - (wa.y + wa.height)) : 0;
  const topTb = wa.y > b.y ? (wa.y - b.y) : 0;

  let y;
  let dir = 'up';
  let edge = 'bottom';

  if (bottomTb >= 30) {
    const tbTop = wa.y + wa.height;
    y = tbTop + Math.max(1, Math.round((bottomTb - height) / 2));
    dir = 'up';
    edge = 'bottom';
  } else if (topTb >= 30) {
    y = b.y + Math.max(1, Math.round((topTb - height) / 2));
    dir = 'down';
    edge = 'top';
  } else {
    y = wa.y + Math.max(4, wa.height - height - 6);
    dir = 'up';
    edge = 'float';
  }

  const minX = b.x + 6;
  const maxX = Math.max(minX, b.x + b.width - width - 6);
  let x;
  if (Number.isFinite(dockX)) {
    x = Math.max(minX, Math.min(Math.round(dockX), maxX));
  } else if (dockSide === 'right') {
    const trayReserve = edge === 'bottom' ? 258 : 16;
    x = Math.max(minX, Math.min(b.x + b.width - width - trayReserve, maxX));
  } else {
    x = Math.max(minX, Math.min(b.x + 10, maxX));
  }

  const align = (x + width / 2) > (b.x + b.width / 2) ? 'right' : 'left';
  return { x, y, width, height, dir, align, edge };
}

function clampDockedBounds(x, y, width, height, display) {
  const b = display ? display.bounds : { x: 0, y: 0, width: 1366, height: 768 };
  const minX = b.x + 4;
  const maxX = Math.max(minX, b.x + b.width - width - 4);
  const minY = b.y + 2;
  const maxY = Math.max(minY, b.y + b.height - height - 1);
  return {
    x: Math.max(minX, Math.min(Math.round(x), maxX)),
    y: Math.max(minY, Math.min(Math.round(y), maxY)),
  };
}

function clampWidgetPosition(x, y, width, height, allowEdge = true) {
  const display = getTargetDisplay(x, y, width, height);
  if (!display) return { x: 40, y: 40 };
  const wa = display.workArea;
  const b = display.bounds;

  if (Number.isFinite(x) && Number.isFinite(y)) {
    if (allowEdge) {
      const keepX = Math.min(44, Math.max(24, Math.round(width * 0.3)));
      const keepY = Math.min(34, Math.max(20, Math.round(height * 0.45)));
      return {
        x: Math.max(b.x - (width - keepX), Math.min(Math.round(x), b.x + b.width - keepX)),
        y: Math.max(b.y - (height - keepY), Math.min(Math.round(y), b.y + b.height - keepY)),
      };
    }
    return {
      x: Math.max(wa.x, Math.min(Math.round(x), wa.x + wa.width - width)),
      y: Math.max(wa.y, Math.min(Math.round(y), wa.y + wa.height - height)),
    };
  }

  return {
    x: wa.x + Math.max(4, wa.width - width - 6),
    y: wa.y + Math.max(4, wa.height - height - 6),
  };
}

function getMainWindowStateFile() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadMainWindowState() {
  const fallback = { x: null, y: null, width: 1180, height: 780, isMaximized: true };
  try {
    const raw = JSON.parse(fs.readFileSync(getMainWindowStateFile(), 'utf8'));
    const width = Number.isFinite(raw?.width) ? Math.max(380, Math.round(raw.width)) : fallback.width;
    const height = Number.isFinite(raw?.height) ? Math.max(540, Math.round(raw.height)) : fallback.height;
    const isMaximized = typeof raw?.isMaximized === 'boolean' ? raw.isMaximized : true;
    const hasPos = Number.isFinite(raw?.x) && Number.isFinite(raw?.y);
    const display = getTargetDisplay(hasPos ? raw.x : null, hasPos ? raw.y : null, width, height);
    const wa = display ? display.workArea : { x: 0, y: 0, width: 1366, height: 768 };
    const safeW = Math.min(width, Math.max(380, wa.width));
    const safeH = Math.min(height, Math.max(540, wa.height));
    const safeX = hasPos
      ? Math.max(wa.x, Math.min(Math.round(raw.x), wa.x + Math.max(0, wa.width - safeW)))
      : null;
    const safeY = hasPos
      ? Math.max(wa.y, Math.min(Math.round(raw.y), wa.y + Math.max(0, wa.height - safeH)))
      : null;
    return { x: safeX, y: safeY, width: safeW, height: safeH, isMaximized };
  } catch {
    return fallback;
  }
}

function saveMainWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const isMaximized = mainWindow.isMaximized();
  const prev = loadMainWindowState();
  let bounds = prev;
  if (!isMaximized && !mainWindow.isMinimized() && !mainWindow.isFullScreen()) {
    bounds = mainWindow.getBounds();
  } else if (typeof mainWindow.getNormalBounds === 'function') {
    const nb = mainWindow.getNormalBounds();
    if (nb && nb.width >= 380 && nb.height >= 400) {
      bounds = nb;
    }
  }
  const next = {
    x: Number.isFinite(bounds.x) ? Math.round(bounds.x) : prev.x,
    y: Number.isFinite(bounds.y) ? Math.round(bounds.y) : prev.y,
    width: Math.max(380, Math.round(bounds.width || prev.width || 1180)),
    height: Math.max(540, Math.round(bounds.height || prev.height || 780)),
    isMaximized,
  };
  try {
    fs.writeFileSync(getMainWindowStateFile(), JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Ignore disk write errors
  }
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

  wc.on('did-create-window', (childWin, details) => {
    const targetUrl = details?.url || '';
    const isGoogle = /accounts\.google\.com|\/__\/auth\//i.test(targetUrl);
    childWin.webContents.setUserAgent(isGoogle ? FIREFOX_UA : CLEAN_UA);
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
      label: widgetOpen ? 'Ẩn đồng hồ Taskbar' : 'Hiện đồng hồ Taskbar',
      click: () => {
        if (widgetWindow && !widgetWindow.isDestroyed()) {
          closeWidgetWindow();
        } else {
          openWidgetWindow();
        }
      },
    },
    {
      label: currentWidgetSize === 'dock' ? 'Chuyển sang thẻ nổi' : 'Ghim lại vào Taskbar',
      visible: widgetOpen,
      click: () => {
        setWidgetWindowSize(currentWidgetSize === 'dock' ? 'std' : 'dock');
      },
    },
    {
      label: currentDockSide === 'left' ? 'Đặt bên phải Taskbar' : 'Đặt bên trái Taskbar',
      visible: widgetOpen && currentWidgetSize === 'dock',
      click: () => {
        setWidgetDockSide(currentDockSide === 'left' ? 'right' : 'left');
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
      label: 'Làm mới giao diện web',
      click: () => {
        void clearWebCacheAndReload();
      },
    },
    {
      label: 'Kiểm tra cập nhật...',
      click: () => {
        void checkForUpdates(true);
      },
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

function updateTaskbarProgress() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const tot = Math.max(1, Number(latestTimerState.total) || 1);
  const lft = Math.max(0, Math.min(tot, Number(latestTimerState.left) || 0));
  if (latestTimerState.run) {
    const ratio = Math.max(0.02, Math.min(1, (tot - lft) / tot));
    mainWindow.setProgressBar(ratio, { mode: latestTimerState.mode === 'b' ? 'paused' : 'normal' });
  } else if (latestTimerState.dirty && lft < tot) {
    const ratio = Math.max(0.02, Math.min(1, (tot - lft) / tot));
    mainWindow.setProgressBar(ratio, { mode: 'paused' });
  } else {
    mainWindow.setProgressBar(-1);
  }
}

function updateTrayDisplay(forceMenu = false) {
  updateTaskbarProgress();
  if (!tray) return;
  const modeLabel = latestTimerState.mode === 'b'
    ? (latestTimerState.isLong ? 'Nghỉ dài' : 'Nghỉ ngơi')
    : 'Tập trung';
  const tip = `Focus — ${modeLabel} ${formatTime(latestTimerState.left)}`;
  tray.setToolTip(tip);

  const widgetOpen = !!(widgetWindow && !widgetWindow.isDestroyed());
  const sig = `${latestTimerState.mode}|${latestTimerState.run}|${latestTimerState.isLong}|${widgetOpen}|${currentWidgetSize}|${currentDockSide}`;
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

  const winState = loadMainWindowState();
  const winOpts = {
    width: winState.width,
    height: winState.height,
    minWidth: 380,
    minHeight: 540,
    show: false,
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
  };
  if (winState.x !== null && winState.y !== null) {
    winOpts.x = winState.x;
    winOpts.y = winState.y;
  }

  mainWindow = new BrowserWindow(winOpts);

  if (winState.isMaximized) {
    mainWindow.maximize();
  }
  mainWindow.show();

  mainWindow.webContents.setUserAgent(CLEAN_UA);
  setupWindowOpenRules(mainWindow.webContents, mainWindow);

  let winStateTimer = null;
  const scheduleSaveWinState = () => {
    clearTimeout(winStateTimer);
    winStateTimer = setTimeout(() => saveMainWindowState(), 250);
  };
  mainWindow.on('maximize', () => {
    clearTimeout(winStateTimer);
    saveMainWindowState();
  });
  mainWindow.on('unmaximize', () => {
    clearTimeout(winStateTimer);
    saveMainWindowState();
  });
  mainWindow.on('resize', scheduleSaveWinState);
  mainWindow.on('move', scheduleSaveWinState);
  mainWindow.on('blur', () => {
    if (currentWidgetSize === 'dock') scheduleWidgetTopmostReassert();
  });
  mainWindow.on('focus', () => {
    if (currentWidgetSize === 'dock') scheduleWidgetTopmostReassert();
  });
  mainWindow.on('minimize', () => {
    if (currentWidgetSize === 'dock') scheduleWidgetTopmostReassert();
  });
  mainWindow.on('restore', () => {
    if (currentWidgetSize === 'dock') scheduleWidgetTopmostReassert();
  });

  mainWindow.on('close', (e) => {
    clearTimeout(winStateTimer);
    saveMainWindowState();
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    clearTimeout(winStateTimer);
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

function loadWidgetSource(win) {
  if (!win || win.isDestroyed()) return;
  win._fallbackTriggered = false;
  if (APP_CFG.widgetUrl) {
    const remoteUrl = new URL(APP_CFG.widgetUrl);
    remoteUrl.searchParams.set('size', currentWidgetSize);
    win.loadURL(remoteUrl.toString(), {
      extraHeaders: 'pragma: no-cache\nCache-Control: no-cache',
    }).catch(() => {
      if (!win.isDestroyed() && !win._fallbackTriggered) {
        win._fallbackTriggered = true;
        loadLocalWidget(win);
      }
    });
  } else {
    win._fallbackTriggered = true;
    loadLocalWidget(win);
  }
}

function clearWidgetTopmostTimers() {
  while (widgetTopmostTimers.length) {
    clearTimeout(widgetTopmostTimers.pop());
  }
}

function promoteWidgetTopmost() {
  if (!widgetWindow || widgetWindow.isDestroyed() || !widgetWindow.isVisible()) return;
  try {
    widgetWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    widgetWindow.moveTop();
  } catch {
    // Ignore errors during window teardown
  }
}

function scheduleWidgetTopmostReassert() {
  clearWidgetTopmostTimers();
  promoteWidgetTopmost();
  for (const delay of [50, 180, 420]) {
    const t = setTimeout(() => {
      promoteWidgetTopmost();
    }, delay);
    widgetTopmostTimers.push(t);
  }
}

function syncDockKeepTopWatchdog() {
  const shouldRun = Boolean(
    widgetWindow &&
    !widgetWindow.isDestroyed() &&
    currentWidgetSize === 'dock'
  );
  if (shouldRun && !dockKeepTopInterval) {
    dockKeepTopInterval = setInterval(() => {
      if (!widgetWindow || widgetWindow.isDestroyed()) {
        clearInterval(dockKeepTopInterval);
        dockKeepTopInterval = null;
        return;
      }
      if (currentWidgetSize !== 'dock' || !widgetWindow.isVisible()) return;
      if (!widgetWindow.isFocused()) {
        promoteWidgetTopmost();
      }
    }, 350);
  } else if (!shouldRun && dockKeepTopInterval) {
    clearInterval(dockKeepTopInterval);
    dockKeepTopInterval = null;
  }
}

function openWidgetWindow(requestedSize) {
  const saved = loadWidgetState();
  const target = normalizeWidgetSize(
    requestedSize && (typeof requestedSize === 'object' || WIDGET_SIZES[requestedSize])
      ? requestedSize
      : saved.size
  );
  currentWidgetSize = target.size;
  currentWidgetDims = { width: target.width, height: target.height };
  currentWidgetBubble = false;
  currentDockSide = saved.dockSide || 'left';

  if (widgetWindow && !widgetWindow.isDestroyed()) {
    setWidgetWindowSize(target);
    widgetWindow.setSkipTaskbar(true);
    widgetWindow.showInactive();
    scheduleWidgetTopmostReassert();
    syncDockKeepTopWatchdog();
    sendToMain('widgetOpened');
    updateTrayDisplay(true);
    return true;
  }

  let pos;
  if (target.size === 'dock') {
    const display = Number.isFinite(saved.dockX)
      ? getTargetDisplay(saved.dockX, saved.y ?? 0, target.width, target.height)
      : screen.getPrimaryDisplay();
    const dockGeo = computeTaskbarDockGeometry(display, target.width, target.height, currentDockSide, saved.dockX);
    pos = { x: dockGeo.x, y: dockGeo.y };
    currentBubbleAnchor = { dir: dockGeo.dir, align: dockGeo.align };
  } else {
    pos = clampWidgetPosition(saved.x, saved.y, target.width, target.height, true);
    currentBubbleAnchor = { dir: 'down', align: 'right' };
  }

  widgetWindow = new BrowserWindow({
    x: pos.x,
    y: pos.y,
    width: target.width,
    height: target.height,
    type: 'toolbar',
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

  widgetWindow.setSkipTaskbar(true);
  widgetWindow.webContents.setUserAgent(CLEAN_UA);
  widgetWindow.setAlwaysOnTop(true, 'screen-saver', 1);
  try {
    widgetWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } catch {
    // Ignore unsupported platform option
  }

  const syncInitialToWidget = () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    widgetWindow.webContents.send('focus:widget-size', currentWidgetSize);
    widgetWindow.webContents.send('focus:widget-dir', currentBubbleAnchor.dir);
    widgetWindow.webContents.send('focus:widget-align', currentBubbleAnchor.align);
    widgetWindow.webContents.send('focus:timer-state', latestTimerState);
  };

  widgetWindow.once('ready-to-show', () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    widgetWindow.setSkipTaskbar(true);
    widgetWindow.showInactive();
    scheduleWidgetTopmostReassert();
    syncDockKeepTopWatchdog();
    syncInitialToWidget();
  });

  widgetWindow.on('show', () => {
    scheduleWidgetTopmostReassert();
    syncDockKeepTopWatchdog();
  });

  widgetWindow.on('blur', () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    scheduleWidgetTopmostReassert();
  });

  widgetWindow.webContents.on('did-fail-load', (_e, errorCode, _desc, _url, isMainFrame) => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    if (!isMainFrame || errorCode === -3 || widgetWindow._fallbackTriggered) return;
    widgetWindow._fallbackTriggered = true;
    loadLocalWidget(widgetWindow);
  });

  widgetWindow.webContents.on('did-finish-load', async () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    const loadedUrl = widgetWindow.webContents.getURL();
    if (loadedUrl.startsWith('http') && !widgetWindow._fallbackTriggered) {
      try {
        const isWidget = await widgetWindow.webContents.executeJavaScript(
          'Boolean(window.__FOCUS_WIDGET__ && document.querySelector("style") && document.querySelector(".card"))'
        );
        if (!isWidget) {
          widgetWindow._fallbackTriggered = true;
          loadLocalWidget(widgetWindow);
          return;
        }
      } catch {
        widgetWindow._fallbackTriggered = true;
        loadLocalWidget(widgetWindow);
        return;
      }
    }
    syncInitialToWidget();
  });

  let moveTimer = null;
  widgetWindow.on('move', () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!widgetWindow || widgetWindow.isDestroyed()) return;
      if (currentWidgetBubble) return;
      const [wx, wy] = widgetWindow.getPosition();
      if (currentWidgetSize === 'dock') {
        const disp = getTargetDisplay(wx, wy, currentWidgetDims.width, currentWidgetDims.height);
        const b = disp ? disp.bounds : { x: 0, width: 1366 };
        currentDockSide = (wx + currentWidgetDims.width / 2) > (b.x + b.width / 2) ? 'right' : 'left';
        saveWidgetState({ dockX: wx, dockSide: currentDockSide, size: 'dock' });
      } else {
        saveWidgetState({ x: wx, y: wy, size: currentWidgetSize });
      }
    }, 180);
  });

  widgetWindow.on('closed', () => {
    clearTimeout(moveTimer);
    clearWidgetTopmostTimers();
    widgetWindow = null;
    currentWidgetBubble = false;
    preBubbleBounds = null;
    syncDockKeepTopWatchdog();
    sendToMain('widgetClosed');
    updateTrayDisplay(true);
  });

  loadWidgetSource(widgetWindow);
  syncDockKeepTopWatchdog();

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

function repositionDockedWidget() {
  if (!widgetWindow || widgetWindow.isDestroyed() || currentWidgetSize !== 'dock' || currentWidgetBubble) return;
  const saved = loadWidgetState();
  const bounds = widgetWindow.getBounds();
  const display = getTargetDisplay(bounds.x, bounds.y, bounds.width, bounds.height);
  const base = WIDGET_SIZES.dock;
  const dockGeo = computeTaskbarDockGeometry(display, base.width, base.height, currentDockSide, saved.dockX);
  currentBubbleAnchor = { dir: dockGeo.dir, align: dockGeo.align };
  widgetWindow.setResizable(true);
  widgetWindow.setBounds({ x: dockGeo.x, y: dockGeo.y, width: base.width, height: base.height });
  widgetWindow.setResizable(false);
  promoteWidgetTopmost();
  widgetWindow.webContents.send('focus:widget-dir', currentBubbleAnchor.dir);
  widgetWindow.webContents.send('focus:widget-align', currentBubbleAnchor.align);
}

function setWidgetDockSide(side) {
  currentDockSide = side === 'right' ? 'right' : 'left';
  saveWidgetState({ dockSide: currentDockSide, dockX: null });
  if (widgetWindow && !widgetWindow.isDestroyed() && currentWidgetSize === 'dock') {
    const bounds = widgetWindow.getBounds();
    const display = getTargetDisplay(bounds.x, bounds.y, bounds.width, bounds.height);
    const base = WIDGET_SIZES.dock;
    const dockGeo = computeTaskbarDockGeometry(display, base.width, base.height, currentDockSide, null);
    currentBubbleAnchor = { dir: dockGeo.dir, align: dockGeo.align };
    if (currentWidgetBubble) {
      const targetX = currentBubbleAnchor.align === 'right'
        ? (dockGeo.x + base.width - bounds.width)
        : dockGeo.x;
      const targetY = currentBubbleAnchor.dir === 'up'
        ? (dockGeo.y + base.height - bounds.height)
        : dockGeo.y;
      const clamped = clampDockedBounds(targetX, targetY, bounds.width, bounds.height, display);
      preBubbleBounds = { x: dockGeo.x, y: dockGeo.y, width: base.width, height: base.height };
      widgetWindow.setPosition(clamped.x, clamped.y);
    } else {
      widgetWindow.setPosition(dockGeo.x, dockGeo.y);
    }
    promoteWidgetTopmost();
    widgetWindow.webContents.send('focus:widget-dir', currentBubbleAnchor.dir);
    widgetWindow.webContents.send('focus:widget-align', currentBubbleAnchor.align);
  }
  updateTrayDisplay(true);
  return true;
}

function setWidgetWindowSize(sizeOrOpts) {
  const prevSize = currentWidgetSize;
  const next = normalizeWidgetSize(sizeOrOpts);
  const wasBubble = currentWidgetBubble;
  const isBubble = Boolean(sizeOrOpts && typeof sizeOrOpts === 'object' && sizeOrOpts.bubble);
  currentWidgetSize = next.size;
  currentWidgetDims = { width: next.width, height: next.height };
  currentWidgetBubble = isBubble;

  if (widgetWindow && !widgetWindow.isDestroyed()) {
    const oldBounds = widgetWindow.getBounds();
    const display = getTargetDisplay(oldBounds.x, oldBounds.y, oldBounds.width, oldBounds.height);
    const wa = display ? display.workArea : { x: 0, y: 0, width: 1280, height: 720 };
    const saved = loadWidgetState();

    let targetX;
    let targetY;
    let pos;

    if (!wasBubble && !isBubble && prevSize !== next.size && next.size === 'dock') {
      preBubbleBounds = null;
      const dockGeo = computeTaskbarDockGeometry(display, next.width, next.height, currentDockSide, saved.dockX);
      currentBubbleAnchor = { dir: dockGeo.dir, align: dockGeo.align };
      pos = { x: dockGeo.x, y: dockGeo.y };
    } else if (!wasBubble && !isBubble && prevSize === 'dock' && next.size !== 'dock') {
      preBubbleBounds = null;
      if (Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
        pos = clampWidgetPosition(saved.x, saved.y, next.width, next.height, false);
      } else {
        targetX = oldBounds.x;
        targetY = wa.y + wa.height - next.height - 14;
        pos = clampWidgetPosition(targetX, targetY, next.width, next.height, false);
      }
      currentBubbleAnchor = { dir: 'up', align: currentDockSide };
    } else if (!wasBubble && !isBubble) {
      preBubbleBounds = null;
      // Anchor bottom-right on mini <-> std toggle so the toggle button stays at the exact same screen pixel
      targetX = oldBounds.x + oldBounds.width - next.width;
      targetY = oldBounds.y + oldBounds.height - next.height;
      pos = clampWidgetPosition(targetX, targetY, next.width, next.height, true);
    } else if (!wasBubble && isBubble) {
      preBubbleBounds = { ...oldBounds };
      if (next.size === 'dock') {
        const dockGeo = computeTaskbarDockGeometry(display, oldBounds.width, oldBounds.height, currentDockSide, oldBounds.x);
        currentBubbleAnchor = { dir: dockGeo.dir, align: dockGeo.align };
        targetX = currentBubbleAnchor.align === 'right'
          ? oldBounds.x + oldBounds.width - next.width
          : oldBounds.x;
        targetY = currentBubbleAnchor.dir === 'up'
          ? oldBounds.y + oldBounds.height - next.height
          : oldBounds.y;
        pos = clampDockedBounds(targetX, targetY, next.width, next.height, display);
      } else {
        const cx = oldBounds.x + oldBounds.width / 2;
        const cy = oldBounds.y + oldBounds.height / 2;
        const spaceBelow = (wa.y + wa.height) - oldBounds.y;
        const spaceAbove = (oldBounds.y + oldBounds.height) - wa.y;
        const preferUp = cy > wa.y + wa.height / 2 || (spaceBelow < next.height && spaceAbove >= spaceBelow);
        const preferRight = cx > wa.x + wa.width / 2 || (oldBounds.x + next.width > wa.x + wa.width);
        currentBubbleAnchor = {
          dir: preferUp ? 'up' : 'down',
          align: preferRight ? 'right' : 'left',
        };
        targetX = currentBubbleAnchor.align === 'right'
          ? oldBounds.x + oldBounds.width - next.width
          : oldBounds.x;
        targetY = currentBubbleAnchor.dir === 'up'
          ? oldBounds.y + oldBounds.height - next.height
          : oldBounds.y;
        pos = clampWidgetPosition(targetX, targetY, next.width, next.height, false);
      }
    } else if (wasBubble && !isBubble) {
      const ref = preBubbleBounds || oldBounds;
      preBubbleBounds = null;
      if (next.size === 'dock') {
        const dockGeo = computeTaskbarDockGeometry(display, next.width, next.height, currentDockSide, saved.dockX);
        targetX = currentBubbleAnchor.align === 'right'
          ? ref.x + ref.width - next.width
          : ref.x;
        targetY = dockGeo.y;
        pos = clampDockedBounds(targetX, targetY, next.width, next.height, display);
      } else {
        targetX = currentBubbleAnchor.align === 'right'
          ? ref.x + ref.width - next.width
          : ref.x;
        targetY = currentBubbleAnchor.dir === 'up'
          ? ref.y + ref.height - next.height
          : ref.y;
        pos = clampWidgetPosition(targetX, targetY, next.width, next.height, true);
      }
    } else {
      targetX = currentBubbleAnchor.align === 'right'
        ? oldBounds.x + oldBounds.width - next.width
        : oldBounds.x;
      targetY = currentBubbleAnchor.dir === 'up'
        ? oldBounds.y + oldBounds.height - next.height
        : oldBounds.y;
      pos = next.size === 'dock'
        ? clampDockedBounds(targetX, targetY, next.width, next.height, display)
        : clampWidgetPosition(targetX, targetY, next.width, next.height, false);
    }

    widgetWindow.setResizable(true);
    widgetWindow.setMinimumSize(1, 1);
    widgetWindow.setMaximumSize(2000, 2000);
    widgetWindow.setBounds({
      x: pos.x,
      y: pos.y,
      width: next.width,
      height: next.height,
    });
    widgetWindow.setResizable(false);
    promoteWidgetTopmost();
    syncDockKeepTopWatchdog();
    widgetWindow.webContents.send('focus:widget-size', next.size);
    widgetWindow.webContents.send('focus:widget-dir', currentBubbleAnchor.dir);
    widgetWindow.webContents.send('focus:widget-align', currentBubbleAnchor.align);
    if (!isBubble) {
      if (next.size === 'dock') {
        saveWidgetState({ dockX: pos.x, dockSide: currentDockSide, size: 'dock' });
      } else {
        saveWidgetState({ x: pos.x, y: pos.y, size: next.size });
      }
    }
  } else {
    preBubbleBounds = null;
    syncDockKeepTopWatchdog();
    saveWidgetState({ size: next.size });
  }
  updateTrayDisplay(true);
  return true;
}

function moveWidgetWindowBy(dx, dy) {
  if (!widgetWindow || widgetWindow.isDestroyed()) return;
  const rx = Math.round(Number(dx) || 0);
  const ry = Math.round(Number(dy) || 0);
  if (!rx && !ry) return;
  if (currentWidgetBubble) preBubbleBounds = null;
  const bounds = widgetWindow.getBounds();
  if (currentWidgetSize === 'dock' && !currentWidgetBubble) {
    const disp = getTargetDisplay(bounds.x, bounds.y, bounds.width, bounds.height);
    const b = disp ? disp.bounds : { x: 0, width: 1366 };
    const dockGeo = computeTaskbarDockGeometry(disp, bounds.width, bounds.height, currentDockSide, bounds.x + rx);
    const nextSide = (dockGeo.x + bounds.width / 2) > (b.x + b.width / 2) ? 'right' : 'left';
    const alignChanged = dockGeo.align !== currentBubbleAnchor.align;
    currentDockSide = nextSide;
    currentBubbleAnchor = { dir: dockGeo.dir, align: dockGeo.align };
    widgetWindow.setPosition(dockGeo.x, dockGeo.y);
    promoteWidgetTopmost();
    if (alignChanged) {
      widgetWindow.webContents.send('focus:widget-align', currentBubbleAnchor.align);
    }
    return;
  }
  const pos = clampWidgetPosition(bounds.x + rx, bounds.y + ry, bounds.width, bounds.height, !currentWidgetBubble);
  widgetWindow.setPosition(pos.x, pos.y);
  promoteWidgetTopmost();
}

function getDialogParent() {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
    return mainWindow;
  }
  return undefined;
}

function compareSemver(a, b) {
  const pa = String(a || '0').replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0').replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

async function clearWebCacheAndReload() {
  const persistentSes = session.fromPartition(PARTITION);
  try {
    await persistentSes.clearCache();
  } catch {
    // Ignore cache clear failure
  }
  try {
    // Keep localstorage, cookies, and indexeddb intact so Firebase login and user data are preserved
    await persistentSes.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] });
  } catch {
    // Ignore storage clear failure
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (APP_CFG.appUrl) {
      mainWindow.webContents.reloadIgnoringCache();
    } else {
      loadConfigNotice(mainWindow);
    }
  }
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    loadWidgetSource(widgetWindow);
  }
  return true;
}

function setupAutoUpdater() {
  if (updaterInitialized || !autoUpdater) return;
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR) return;

  updaterInitialized = true;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', async (info) => {
    const wasInteractive = interactiveUpdateCheck;
    updateCheckInFlight = false;
    interactiveUpdateCheck = false;
    const ver = info?.version || 'mới';
    const res = await dialog.showMessageBox(getDialogParent(), {
      type: 'info',
      title: 'Có bản cập nhật Focus Desktop',
      message: `Đã có phiên bản Focus Desktop v${ver} (hiện tại: v${app.getVersion()}).`,
      detail: 'Bấm "Tải xuống ngay" để tải bản cập nhật ở chế độ nền. Dữ liệu và tài khoản đăng nhập của bạn được giữ nguyên.',
      buttons: ['Tải xuống ngay', 'Để sau'],
      defaultId: 0,
      cancelId: 1,
    });
    if (res.response === 0) {
      autoUpdater.downloadUpdate().catch((err) => {
        if (wasInteractive) {
          dialog.showMessageBox(getDialogParent(), {
            type: 'warning',
            title: 'Không tải được bản cập nhật',
            message: 'Tải bản cập nhật thất bại.',
            detail: err?.message || 'Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.',
          });
        }
      });
    }
  });

  autoUpdater.on('update-not-available', () => {
    const wasInteractive = interactiveUpdateCheck;
    updateCheckInFlight = false;
    interactiveUpdateCheck = false;
    if (!wasInteractive) return;
    dialog.showMessageBox(getDialogParent(), {
      type: 'info',
      title: 'Focus Desktop',
      message: `Bạn đang dùng phiên bản mới nhất (v${app.getVersion()}).`,
      detail: 'Giao diện web Focus cũng vừa được làm mới từ máy chủ.',
      buttons: ['Đóng'],
    });
  });

  autoUpdater.on('update-downloaded', async (info) => {
    const ver = info?.version || 'mới';
    const res = await dialog.showMessageBox(getDialogParent(), {
      type: 'question',
      title: 'Sẵn sàng cài đặt bản cập nhật',
      message: `Đã tải xong Focus Desktop v${ver}.`,
      detail: 'Ứng dụng cần khởi động lại để hoàn tất cập nhật phần vỏ desktop.',
      buttons: ['Cài đặt & khởi động lại', 'Để sau'],
      defaultId: 0,
      cancelId: 1,
    });
    if (res.response === 0) {
      isQuitting = true;
      autoUpdater.quitAndInstall();
    }
  });

  autoUpdater.on('error', (err) => {
    const wasInteractive = interactiveUpdateCheck;
    updateCheckInFlight = false;
    interactiveUpdateCheck = false;
    if (!wasInteractive) return;
    dialog.showMessageBox(getDialogParent(), {
      type: 'info',
      title: 'Kiểm tra cập nhật',
      message: 'Đã làm mới giao diện web Focus!',
      detail: `Không thể kiểm tra bản cài đặt .exe tự động (${err?.message || 'chưa có bản phát hành trên GitHub Releases hoặc mất mạng'}).`,
      buttons: ['Đóng'],
    });
  });
}

async function fetchRemoteDesktopVersion() {
  try {
    const res = await net.fetch(REMOTE_PKG_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.version === 'string' ? data.version.trim() : null;
  } catch {
    return null;
  }
}

async function checkForUpdates(interactive = true) {
  await clearWebCacheAndReload();

  if (updateCheckInFlight) return { status: 'busy' };

  const currentVer = app.getVersion();
  const isPortable = Boolean(app.isPackaged && process.env.PORTABLE_EXECUTABLE_DIR);

  // Unpackaged (npm start) or Portable .exe cannot run electron-updater NSIS auto-install
  if (!app.isPackaged || isPortable || !autoUpdater) {
    if (!interactive) return { status: 'web-refreshed', version: currentVer };
    updateCheckInFlight = true;
    try {
      const remoteVer = await fetchRemoteDesktopVersion();
      const hasNewerShell = remoteVer && compareSemver(remoteVer, currentVer) > 0;
      if (hasNewerShell) {
        const msg = isPortable
          ? `Đã làm mới giao diện web! Hiện có bản Focus Desktop v${remoteVer} trên GitHub (bản portable đang chạy là v${currentVer}).`
          : `Đã làm mới giao diện web! Phần vỏ desktop trên GitHub đã có bản v${remoteVer} (máy bạn đang chạy v${currentVer}).`;
        const detail = isPortable
          ? 'Bản portable không tự ghi đè file .exe được. Bạn hãy tải bản mới (hoặc chuyển sang bản cài đặt NSIS để tự cập nhật).'
          : 'Bạn đang chạy bằng mã nguồn (npm start). Hãy chạy "git pull" và "npm install" trong thư mục desktop/ để cập nhật phần vỏ.';
        const res = await dialog.showMessageBox(getDialogParent(), {
          type: 'info',
          title: 'Có phiên bản vỏ Desktop mới',
          message: msg,
          detail,
          buttons: ['Mở trang GitHub', 'Đóng'],
          defaultId: 0,
          cancelId: 1,
        });
        if (res.response === 0) {
          shell.openExternal(`${GITHUB_REPO_URL}/releases`).catch(() => {});
        }
        return { status: 'shell-update-available', currentVer, remoteVer };
      }

      const modeNote = !app.isPackaged
        ? 'Bạn đang chạy bản mã nguồn (npm start), giao diện web đã tự tải lại bản mới nhất. Tính năng tự cập nhật phần vỏ .exe hoạt động khi bạn build/cài bản NSIS (.exe).'
        : isPortable
          ? 'Giao diện web đã tự tải lại bản mới nhất. Bản Portable không hỗ trợ tự cập nhật .exe như bản cài đặt NSIS.'
          : 'Giao diện web đã tự tải lại bản mới nhất.';
      await dialog.showMessageBox(getDialogParent(), {
        type: 'info',
        title: 'Đã làm mới & kiểm tra cập nhật',
        message: `Đã làm mới giao diện web Focus (v${currentVer}).`,
        detail: modeNote,
        buttons: ['Đóng'],
      });
      return { status: 'up-to-date', version: currentVer };
    } finally {
      updateCheckInFlight = false;
    }
  }

  setupAutoUpdater();
  interactiveUpdateCheck = interactive;
  updateCheckInFlight = true;
  try {
    await autoUpdater.checkForUpdates();
    return { status: 'checked', version: currentVer };
  } catch (err) {
    updateCheckInFlight = false;
    interactiveUpdateCheck = false;
    if (interactive) {
      await dialog.showMessageBox(getDialogParent(), {
        type: 'info',
        title: 'Đã làm mới giao diện web',
        message: 'Đã tải lại giao diện web Focus mới nhất!',
        detail: err?.message ? `Chưa kiểm tra được bản cập nhật .exe (${err.message}).` : undefined,
        buttons: ['Đóng'],
      });
    }
    return { status: 'error', error: err?.message || 'unknown' };
  }
}

function signInWithGoogleExternal() {
  if (activeAuthCancel) {
    activeAuthCancel('replaced');
    activeAuthCancel = null;
  }

  let authBaseUrl = APP_CFG.appUrl || '';
  if (!authBaseUrl && mainWindow && !mainWindow.isDestroyed()) {
    const cur = mainWindow.webContents.getURL();
    if (/^https?:/i.test(cur)) authBaseUrl = cur;
  }
  if (!authBaseUrl) {
    return Promise.resolve({ ok: false, error: 'Chưa cấu hình URL web Focus.' });
  }

  return new Promise((resolve) => {
    const nonce = crypto.randomBytes(24).toString('hex');
    let settled = false;
    let timeoutId = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      activeAuthCancel = null;
      try {
        server.close();
      } catch {
        // Ignore close error
      }
      resolve(result);
    };

    activeAuthCancel = (reason) => finish({ ok: false, cancelled: true, error: reason || 'cancelled' });

    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Private-Network', 'true');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/auth-callback') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 65536) {
            req.destroy();
          }
        });
        req.on('end', () => {
          try {
            const ct = String(req.headers['content-type'] || '');
            const isForm = ct.includes('application/x-www-form-urlencoded');
            let payload = {};
            if (isForm) {
              const params = new URLSearchParams(body);
              payload = {
                nonce: params.get('nonce'),
                idToken: params.get('idToken'),
                accessToken: params.get('accessToken'),
                error: params.get('error'),
              };
            } else {
              payload = JSON.parse(body || '{}');
            }

            if (payload.nonce !== nonce) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'invalid_nonce' }));
              return;
            }

            if (payload.error) {
              res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
              res.end('<!doctype html><meta charset="utf-8"><title>Focus</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0"><div style="text-align:center"><h2>Đăng nhập chưa hoàn tất</h2><p>Bạn có thể đóng tab này và thử lại trong Focus Desktop.</p></div></body>');
              finish({ ok: false, error: String(payload.error) });
              return;
            }

            if (!payload.idToken && !payload.accessToken) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'missing_tokens' }));
              return;
            }

            if (isForm) {
              res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
              res.end('<!doctype html><meta charset="utf-8"><title>Đăng nhập thành công</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#151a26"><div style="text-align:center;padding:24px;background:#fff;border-radius:16px;box-shadow:0 8px 24px rgba(15,23,42,.08)"><h2>Đăng nhập Focus thành công!</h2><p>Bạn có thể đóng tab này và quay lại ứng dụng Focus Desktop.</p></div><script>setTimeout(()=>window.close(),1200)</script></body>');
            } else {
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true }));
            }

            showMainWindow();
            finish({
              ok: true,
              idToken: payload.idToken || '',
              accessToken: payload.accessToken || '',
            });
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'bad_request' }));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    server.on('error', (err) => finish({ ok: false, error: err?.message || 'server_error' }));

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = addr && typeof addr === 'object' ? addr.port : 0;
      if (!port) {
        finish({ ok: false, error: 'port_error' });
        return;
      }
      const target = new URL(authBaseUrl);
      target.searchParams.set('desktop_auth', '1');
      target.searchParams.set('port', String(port));
      target.searchParams.set('nonce', nonce);
      shell.openExternal(target.toString()).catch((err) => {
        finish({ ok: false, error: err?.message || 'open_browser_failed' });
      });
    });

    timeoutId = setTimeout(() => {
      finish({ ok: false, error: 'auth/timeout' });
    }, 180000);
  });
}

app.on('second-instance', () => {
  showMainWindow();
});

app.on('before-quit', () => {
  isQuitting = true;
  clearWidgetTopmostTimers();
  if (dockKeepTopInterval) {
    clearInterval(dockKeepTopInterval);
    dockKeepTopInterval = null;
  }
  saveMainWindowState();
  if (activeAuthCancel) activeAuthCancel('quit');
});

app.whenReady().then(() => {
  const persistentSes = session.fromPartition(PARTITION);
  persistentSes.setUserAgent(CLEAN_UA);
  persistentSes.webRequest.onBeforeSendHeaders(
    { urls: ['https://accounts.google.com/*', 'https://accounts.youtube.com/*'] },
    (details, callback) => {
      const headers = { ...details.requestHeaders };
      for (const key of Object.keys(headers)) {
        if (/^sec-ch-ua/i.test(key)) delete headers[key];
        if (/^user-agent$/i.test(key)) headers[key] = FIREFOX_UA;
      }
      callback({ requestHeaders: headers });
    }
  );

  createMainWindow();
  createTray();
  setupAutoUpdater();

  if (app.isPackaged && autoUpdater && !process.env.PORTABLE_EXECUTABLE_DIR) {
    setTimeout(() => {
      if (!updateCheckInFlight) {
        interactiveUpdateCheck = false;
        updateCheckInFlight = true;
        autoUpdater.checkForUpdates().catch(() => {
          updateCheckInFlight = false;
        });
      }
    }, 10000);
  }

  ipcMain.handle('focus:open-widget', (_event, size) => openWidgetWindow(size));
  ipcMain.handle('focus:close-widget', () => closeWidgetWindow());
  ipcMain.handle('focus:set-widget-size', (_event, sizeOrOpts) => setWidgetWindowSize(sizeOrOpts));
  ipcMain.handle('focus:set-dock-side', (_event, side) => setWidgetDockSide(side));
  ipcMain.handle('focus:get-state', () => ({
    state: latestTimerState,
    size: currentWidgetSize,
    dir: currentBubbleAnchor.dir,
    align: currentBubbleAnchor.align,
    dockSide: currentDockSide,
  }));
  ipcMain.handle('focus:reload-fresh', () => clearWebCacheAndReload());
  ipcMain.handle('focus:check-updates', () => checkForUpdates(true));
  ipcMain.handle('focus:get-version', () => app.getVersion());
  ipcMain.handle('focus:google-signin', () => signInWithGoogleExternal());

  screen.on('display-metrics-changed', () => repositionDockedWidget());
  screen.on('display-added', () => repositionDockedWidget());
  screen.on('display-removed', () => repositionDockedWidget());

  ipcMain.on('focus:move-widget', (_event, delta) => {
    if (!delta || typeof delta !== 'object') return;
    moveWidgetWindowBy(delta.dx, delta.dy);
  });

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
    } else if (typeof cmd === 'string' || (cmd && typeof cmd === 'object')) {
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
