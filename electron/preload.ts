import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
    getAppName: () => ipcRenderer.invoke('get-app-name'),
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    getAppPath: () => ipcRenderer.invoke('get-app-path'),
    onNavigate: (callback: (path: string) => void) => {
        ipcRenderer.on('navigate', (_event, path) => callback(path));
    },
    onShowAbout: (callback: () => void) => {
        ipcRenderer.on('show-about', () => callback());
    },
    removeAllListeners: (channel: string) => {
        ipcRenderer.removeAllListeners(channel);
    },
});

contextBridge.exposeInMainWorld('electron', {
    saveFile: (options: any) => ipcRenderer.invoke('save-file', options),
});
