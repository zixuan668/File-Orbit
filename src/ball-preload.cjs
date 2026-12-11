const { contextBridge, ipcRenderer, webUtils } = require('electron');
const actions = ['ready', 'activate', 'menu', 'drag-start', 'drag-move', 'drag-end', 'drag-hover', 'drop'];
const dragChannels = ['ball-drag-start', 'ball-drag-move'];
contextBridge.exposeInMainWorld('floatingBall', {
  pathsForFiles: files => Array.from(files,file=>webUtils.getPathForFile(file)).filter(Boolean),
  invoke: (action, point) => actions.includes(action) ? ipcRenderer.invoke('ball-action', action, point) : Promise.resolve({ ok: false }),
  sendDrag: (channel, point) => { if (dragChannels.includes(channel)) ipcRenderer.send(channel, point); },
  onAccent: callback => { ipcRenderer.on('accent-changed', (_event, accent) => callback(accent)); }
});
