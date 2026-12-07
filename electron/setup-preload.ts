import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
    saveDbConfig: (url: string) => ipcRenderer.invoke('setup:save-db-config', url),
    cancelSetup: () => ipcRenderer.send('setup:cancel'),
    getExistingDbUrl: () => ipcRenderer.invoke('setup:get-existing-db-url'),
    testConnection: (url: string) => ipcRenderer.invoke('setup:test-connection', url),
});
