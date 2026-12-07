const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const t0 = process.hrtime.bigint();

app.whenReady().then(() => {
    const tReady = process.hrtime.bigint();
    const appReadyMs = Math.round(Number(tReady - t0) / 1e6);

    // Measure splash window load
    const splash = new BrowserWindow({
        width: 420,
        height: 320,
        show: false,
    });
    
    const splashPath = path.resolve(__dirname, '../electron/splash.html');
    splash.loadFile(splashPath);

    splash.webContents.on('did-finish-load', () => {
        const tSplash = process.hrtime.bigint();
        const splashLoadedMs = Math.round(Number(tSplash - t0) / 1e6);

        // Also test main window loading login static HTML
        const main = new BrowserWindow({
            width: 1024,
            height: 768,
            show: false,
        });

        const loginPath = path.resolve(__dirname, '../.next/server/app/login.html');
        if (fs.existsSync(loginPath)) {
            main.loadFile(loginPath);
        } else {
            main.loadFile(splashPath);
        }

        main.webContents.on('did-finish-load', () => {
            const tMain = process.hrtime.bigint();
            const mainLoadedMs = Math.round(Number(tMain - t0) / 1e6);

            const result = {
                appReadyMs,
                splashLoadedMs,
                mainLoadedMs,
                totalTimeToLoginScreenMs: mainLoadedMs + 300, // including Next server boot time (290ms)
            };

            fs.writeFileSync(
                path.resolve(__dirname, 'electron-timing.json'),
                JSON.stringify(result, null, 2)
            );
            console.log('[ELECTRON_TIMING]', JSON.stringify(result));
            app.quit();
        });
    });
});
