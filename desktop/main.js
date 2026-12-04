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
let updaterInitialized = false;
let updateCheckInFlight = false;
let interactiveUpdateCheck = false;
let activeAuthCancel = null;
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

  loadWidgetSource(widgetWindow);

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
  ipcMain.handle('focus:set-widget-size', (_event, size) => setWidgetWindowSize(size));
  ipcMain.handle('focus:get-state', () => ({
    state: latestTimerState,
    size: currentWidgetSize,
  }));
  ipcMain.handle('focus:reload-fresh', () => clearWebCacheAndReload());
  ipcMain.handle('focus:check-updates', () => checkForUpdates(true));
  ipcMain.handle('focus:get-version', () => app.getVersion());
  ipcMain.handle('focus:google-signin', () => signInWithGoogleExternal());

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
