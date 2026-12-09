const { contextBridge, ipcRenderer, webUtils } = require('electron');
const actions = ['ready', 'assign', 'pick', 'cancel'];
contextBridge.exposeInMainWorld('filePicker', {
  invoke: (action, payload) => actions.includes(action) ? ipcRenderer.invoke('picker-action', action, payload) : Promise.resolve({ ok: false, error: '不支持的操作。' }),
  pathsForFiles: files => Array.from(files, file => webUtils.getPathForFile(file)).filter(Boolean),
  onContext: callback => { ipcRenderer.on('picker-context', (_event, data) => callback(data)); }
});
