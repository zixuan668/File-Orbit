const { contextBridge, ipcRenderer } = require('electron');
const actions = ['ready', 'activate', 'menu', 'drag-start', 'drag-move', 'drag-end'];
const dragChannels = ['ball-drag-start', 'ball-drag-move'];
contextBridge.exposeInMainWorld('floatingBall', {
  invoke: (action, point) => actions.includes(action) ? ipcRenderer.invoke('ball-action', action, point) : Promise.resolve({ ok: false }),
  sendDrag: (channel, point) => { if (dragChannels.includes(channel)) ipcRenderer.send(channel, point); },
  onAccent: callback => { ipcRenderer.on('accent-changed', (_event, accent) => callback(accent)); }
});
