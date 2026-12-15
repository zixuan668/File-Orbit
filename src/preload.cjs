const { contextBridge, ipcRenderer, webUtils } = require('electron');
const channels = ['window-minimize','close-window','export-directory','open-export','compare-files','set-preferences', 'window-maximize', 'window-resize', 'window-bounds', 'bootstrap', 'pick-files', 'pick-folder', 'pick-smart', 'relink-file', 'sync-file-stat', 'inspect-files', 'inspect-smart', 'open-file', 'file-preview', 'copy-text', 'save-draft', 'save-project', 'open-project', 'import-bundle', 'open-recent-project', 'clear-recent-projects', 'preflight', 'preview', 'export', 'create-share', 'open-share', 'stop-share', 'cancel-export', 'reveal-export', 'reveal-file', 'floating-collected', 'floating-activity', 'reveal-data', 'compact', 'close-ready', 'finish-close', 'set-window-mode', 'set-description-mode', 'set-layout', 'background', 'request-exit', 'open-picker', 'assign-done'];
const dragChannels = ['floating-drag-start', 'floating-drag-move', 'floating-drag-end'];
contextBridge.exposeInMainWorld('orbit', {
  invoke: (channel, ...args) => {
    if (!channels.includes(channel)) return Promise.resolve({ ok: false, error: '不支持的操作。' });
    return ipcRenderer.invoke(channel, ...args);
  },
  drag: (channel, payload) => {
    if (dragChannels.includes(channel)) ipcRenderer.send(channel, payload);
  },
  pathsForFiles: files => Array.from(files, file => webUtils.getPathForFile(file)).filter(Boolean),
  onProgress: callback => { ipcRenderer.on('export-progress', (_event, data) => callback(data)); },
  onPreferences: callback => { ipcRenderer.on('preferences-changed', (_event, data) => callback(data)); },
  onMaximized: callback => { ipcRenderer.on('maximized-changed', (_event, maximized) => callback(maximized)); },
  onVisibility: callback => { ipcRenderer.on('window-visibility', (_event, visible) => callback(visible)); },
  onPanelMotion: callback => { ipcRenderer.on('panel-motion', (_event, state) => callback(state)); },
  panelFolded: id => ipcRenderer.send('panel-folded', id),
  onOpenWorkspace: callback => { ipcRenderer.on('open-workspace', () => callback()); },
  onAssignFiles: callback => { ipcRenderer.on('assign-files', (_event, data) => callback(data)); },
  onFilesWatch: callback => { ipcRenderer.on('files-watch-changed', (_event, data) => callback(data)); },
  onPrepareClose: callback => { ipcRenderer.on('prepare-close', () => callback()); }
});
