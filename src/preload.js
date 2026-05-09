const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('rune', {
  saveFile: (filePath, content) => ipcRenderer.invoke('save-file', { filePath, content }),
  onMenuNewFile: (cb) => ipcRenderer.on('menu:new-file', cb),
  onMenuOpenFile: (cb) => ipcRenderer.on('menu:open-file', (_, data) => cb(data)),
  onMenuSave: (cb) => ipcRenderer.on('menu:save', cb),
  onMenuSaveAs: (cb) => ipcRenderer.on('menu:save-as', cb),
  onMenuShowDocs: (cb) => ipcRenderer.on('menu:show-docs', cb),
  onUpdateAvailable: (cb) => ipcRenderer.on('update:available', cb),
  onUpdateReady: (cb) => ipcRenderer.on('update:ready', cb),
  installUpdate: () => ipcRenderer.send('update:install')
})
