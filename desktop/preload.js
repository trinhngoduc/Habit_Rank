'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const handler = (_event, payload) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('FocusDesktop', {
  isDesktop: true,
  openWidget: (size) => ipcRenderer.invoke('focus:open-widget', size),
  closeWidget: () => ipcRenderer.invoke('focus:close-widget'),
  setWidgetSize: (sizeOrOpts) => ipcRenderer.invoke('focus:set-widget-size', sizeOrOpts),
  setDockSide: (side) => ipcRenderer.invoke('focus:set-dock-side', side),
  moveWidgetBy: (dx, dy) => ipcRenderer.send('focus:move-widget', { dx, dy }),
  sendTimerState: (payload) => ipcRenderer.send('focus:timer-state', payload),
  onCommand: (cb) => subscribe('focus:command', cb),
  sendCommand: (cmd) => ipcRenderer.send('focus:widget-command', cmd),
  onTimerState: (cb) => subscribe('focus:timer-state', cb),
  onWidgetSize: (cb) => subscribe('focus:widget-size', cb),
  onWidgetDir: (cb) => subscribe('focus:widget-dir', cb),
  onWidgetAlign: (cb) => subscribe('focus:widget-align', cb),
  getInitialState: () => ipcRenderer.invoke('focus:get-state'),
  reloadFresh: () => ipcRenderer.invoke('focus:reload-fresh'),
  checkForUpdates: () => ipcRenderer.invoke('focus:check-updates'),
  getAppVersion: () => ipcRenderer.invoke('focus:get-version'),
  signInWithGoogle: () => ipcRenderer.invoke('focus:google-signin'),
  showNotification: (opts) => ipcRenderer.invoke('focus:show-notification', opts),
});
