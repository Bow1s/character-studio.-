'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('studio', {
  store: {
    load: () => ipcRenderer.invoke('store:load'),
    save: data => ipcRenderer.invoke('store:save', data),
    saveSync: data => ipcRenderer.sendSync('store:save-sync', data),
    backups: () => ipcRenderer.invoke('store:backups'),
    restore: name => ipcRenderer.invoke('store:restore', name),
    backupNow: () => ipcRenderer.invoke('store:backup-now'),
    openData: () => ipcRenderer.invoke('store:open-data'),
    openBackups: () => ipcRenderer.invoke('store:open-backups')
  },
  app: {
    version: () => ipcRenderer.invoke('app:version'),
    setAutoUpdate: enabled => ipcRenderer.send('app:set-auto-update', enabled),
    checkUpdates: () => ipcRenderer.invoke('app:check-updates')
  },
  comfy: {
    request: payload => ipcRenderer.invoke('comfy:request', payload)
  }
});
