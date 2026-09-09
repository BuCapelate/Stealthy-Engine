const { contextBridge } = require('electron')

contextBridge.exposeInMainWorld('stelty', {
  electronVersion: process.versions.electron,
})
