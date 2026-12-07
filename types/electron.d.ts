export interface ElectronAPI {
    getAppName: () => Promise<string>;
    getAppVersion: () => Promise<string>;
    getAppPath: () => Promise<string>;
    onNavigate: (callback: (path: string) => void) => void;
    onShowAbout: (callback: () => void) => void;
    removeAllListeners: (channel: string) => void;
}

declare global {
    interface Window {
        electronAPI?: ElectronAPI;
    }
    
    // Polyfill for global in browser/Electron context
    var global: typeof globalThis;
}

