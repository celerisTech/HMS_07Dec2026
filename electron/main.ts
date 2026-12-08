import { app, BrowserWindow, ipcMain, Menu, dialog, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { autoUpdater } from 'electron-updater';
(process.env as Record<string, string | undefined>).NODE_ENV = 'production';

// ─── SINGLE INSTANCE LOCK ─────────────────────────────────────────────────────
// Prevents multiple copies (e.g. Portable + NSIS) running at the same time
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    console.log('Another instance is already running. Exiting.');
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });
}

let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;

// ─── WINSTON LOG ROTATION ──────────────────────────────────────────────────────
const winston = require('winston');
require('winston-daily-rotate-file');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf((info: any) => `[${info.timestamp}] ${info.message}`)
    ),
    transports: [
        new winston.transports.Console(),
        new winston.transports.DailyRotateFile({
            filename: path.join(app.getPath('userData'), 'logs', 'hms-%DATE%.log'),
            datePattern: 'YYYY-MM-DD',
            maxFiles: '7d',
            maxSize: '10m',
        })
    ]
});

// Helper to log to console and log files
function logToFile(message: string) {
    logger.info(message);
}

// Global exception handlers for production debugging
process.on('uncaughtException', async (err) => {
    logToFile(`UNCAUGHT EXCEPTION: ${err.stack || err}`);
    // Show user-facing error dialog and offer restart
    try {
        const { response } = await dialog.showMessageBox({
            type: 'error',
            title: 'Unexpected Error',
            message: 'An unexpected error occurred.',
            detail: `${err.message}\n\nThe application will restart to recover.`,
            buttons: ['Restart Now', 'Close Application'],
            defaultId: 0,
        });
        if (response === 0) {
            app.relaunch();
        }
    } catch {
        // If dialog itself fails, just quit
    }
    app.quit();
});

process.on('unhandledRejection', (reason: any) => {
    // Log only — do not crash for unhandled promise rejections
    logToFile(`UNHANDLED REJECTION: ${reason?.stack || reason}`);
});

// ─── DB CONFIG SECURE ACCESS (survives app updates) ───────────────────────────
const DB_CONFIG_PATH = path.join(app.getPath('userData'), 'db.config.json');
const keytar = require('keytar');
const KEYTAR_SERVICE = 'HospitalManagementSystem';
const KEYTAR_ACCOUNT = 'DATABASE_URL';
const DEFAULT_DATABASE_URL = 'mysql://sreevathsan_lcid3242e:%24r33v%40th%24%40N@103.91.187.161:3306/sreevathsan_billing_saraswathi_hospital?connection_limit=20&connect_timeout=20&pool_timeout=20';

async function readDbConfig(): Promise<{ DATABASE_URL?: string }> {
    try {
        const password = await keytar.getPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT);
        if (password) {
            return { DATABASE_URL: password };
        }
        // Legacy file fallback check for migration to secure vault
        if (fs.existsSync(DB_CONFIG_PATH)) {
            const fileConfig = JSON.parse(fs.readFileSync(DB_CONFIG_PATH, 'utf8'));
            if (fileConfig.DATABASE_URL) {
                await keytar.setPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT, fileConfig.DATABASE_URL);
                fs.unlinkSync(DB_CONFIG_PATH); // delete legacy plaintext file
                logToFile('Successfully migrated legacy db.config.json to secure Credential Storage');
                return { DATABASE_URL: fileConfig.DATABASE_URL };
            }
        }
    } catch (e) {
        logToFile(`Warning: could not read secure credentials: ${e}`);
    }
    return { DATABASE_URL: DEFAULT_DATABASE_URL };
}

async function writeDbConfig(cfg: { DATABASE_URL: string }): Promise<void> {
    try {
        await keytar.setPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT, cfg.DATABASE_URL);
        logToFile('Saved database config securely using keytar');
    } catch (e) {
        logToFile(`Error: could not write secure credentials: ${e}`);
    }
}

// ─── SESSION SECRET SECURE ACCESS (Keytar-backed 48+ bytes) ──────────────────
const KEYTAR_SESSION_SECRET_ACCOUNT = 'SESSION_SECRET';
const crypto = require('crypto');

async function getOrCreateSessionSecret(): Promise<string> {
    // 1. In dev mode or when explicitly set in environment, prioritize environment variable
    if (!app.isPackaged && process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 32) {
        logToFile('Using development SESSION_SECRET from environment');
        return process.env.SESSION_SECRET.trim();
    }

    try {
        const storedSecret = await keytar.getPassword(KEYTAR_SERVICE, KEYTAR_SESSION_SECRET_ACCOUNT);
        if (storedSecret && storedSecret.trim().length >= 32) {
            logToFile('Retrieved existing SESSION_SECRET from Keytar vault');
            return storedSecret.trim();
        }

        // 2. First-run generation: 48 random bytes (96 hex chars)
        const generated = crypto.randomBytes(48).toString('hex');
        await keytar.setPassword(KEYTAR_SERVICE, KEYTAR_SESSION_SECRET_ACCOUNT, generated);
        logToFile('Generated and securely stored 48-byte random SESSION_SECRET in Keytar');
        return generated;
    } catch (e) {
        logToFile(`Warning: Keytar could not access SESSION_SECRET: ${e}`);
        if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 32) {
            return process.env.SESSION_SECRET.trim();
        }
        return crypto.randomBytes(48).toString('hex');
    }
}

// ─── SETUP WINDOW ─────────────────────────────────────────────────────────────
let setupWindow: BrowserWindow | null = null;

function showSetupWindow(): Promise<void> {
    return new Promise((resolve, reject) => {
        setupWindow = new BrowserWindow({
            width: 560,
            height: 520,
            resizable: false,
            minimizable: false,
            maximizable: false,
            center: true,
            title: 'Database Setup – Hospital Management System',
            autoHideMenuBar: true,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                preload: path.join(__dirname, 'setup-preload.js'),
            },
        });

        const setupHtml = path.join(__dirname, 'setup.html');
        setupWindow.loadFile(setupHtml);

        // IPC: return existing URL for pre-fill
        ipcMain.handleOnce('setup:get-existing-db-url', async () => {
            const cfg = await readDbConfig();
            return cfg.DATABASE_URL ?? process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
        });

        // IPC: save new DB URL
        ipcMain.handleOnce('setup:save-db-config', async (_event, url: string) => {
            try {
                await writeDbConfig({ DATABASE_URL: url });
                // Apply immediately to this process
                process.env.DATABASE_URL = url;
                setupWindow?.close();
                resolve();
                return { success: true };
            } catch (err: any) {
                return { success: false, error: err.message };
            }
        });

        // IPC: test connection without saving
        ipcMain.handleOnce('setup:test-connection', async (_event, url: string) => {
            try {
                const prevUrl = process.env.DATABASE_URL;
                process.env.DATABASE_URL = url;
                const { PrismaClient } = require('prisma-client-custom');
                const testClient = new PrismaClient({ datasources: { db: { url } } });
                await testClient.$queryRaw`SELECT 1`;
                await testClient.$disconnect();
                process.env.DATABASE_URL = prevUrl; // restore until user explicitly saves
                logToFile(`setup:test-connection SUCCESS for URL (length: ${url.length})`);
                return { success: true };
            } catch (err: any) {
                logToFile(`setup:test-connection FAILED: ${err.message}`);
                return { success: false, error: err.message };
            }
        });

        // IPC: cancel
        ipcMain.once('setup:cancel', () => {
            setupWindow?.close();
            reject(new Error('User cancelled database setup'));
        });

        setupWindow.on('closed', () => {
            setupWindow = null;
        });
    });
}

// ─── LOAD ENV ─────────────────────────────────────────────────────────────────
function loadEnvFile(dir: string) {
    const filesToTry = ['.env', '.env.local'];
    for (const filename of filesToTry) {
        const envPath = path.join(dir, filename);
        if (fs.existsSync(envPath)) {
            logToFile(`${filename} file found at: ${envPath}`);
            const envContent = fs.readFileSync(envPath, 'utf8');
            envContent.split(/\r?\n/).forEach(line => {
                const trimmedLine = line.trim();
                if (!trimmedLine || trimmedLine.startsWith('#')) return;
                const index = trimmedLine.indexOf('=');
                if (index > 0) {
                    const key = trimmedLine.substring(0, index).trim();
                    const value = trimmedLine.substring(index + 1).trim().replace(/^['"](.*)['"]$/, '$1');
                    // Only set if not already set by db.config.json or keytar
                    if (!process.env[key]) {
                        process.env[key] = value;
                    }
                    if (key === 'DATABASE_URL') {
                        logToFile(`DATABASE_URL loaded from ${filename} (length: ${value.length})`);
                    } else if (key === 'SESSION_SECRET') {
                        logToFile(`SESSION_SECRET loaded from ${filename} (length: ${value.length})`);
                    } else {
                        logToFile(`Set env var: ${key}=${value}`);
                    }
                }
            });
        }
    }
}

// ─── SPLASH SCREEN ─────────────────────────────────────────────────────
function showSplash() {
    splashWindow = new BrowserWindow({
        width: 420,
        height: 320,
        frame: false,
        transparent: false,
        resizable: false,
        center: true,
        alwaysOnTop: true,
        backgroundColor: '#0f172a',
        webPreferences: { nodeIntegration: false, contextIsolation: true },
    });
    splashWindow.loadFile(path.join(__dirname, 'splash.html'));
    logToFile('Splash screen shown');
}

function closeSplash() {
    if (splashWindow) {
        splashWindow.close();
        splashWindow = null;
        logToFile('Splash screen closed');
    }
}


// ─── WINDOW ───────────────────────────────────────────────────────────────────
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1024,
        minHeight: 768,
        autoHideMenuBar: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
        },
        icon: path.join(__dirname, '../public/icon.png'),
    });

    if (Menu.getApplicationMenu() === null) {
        createMenu();
    }

    if (!app.isPackaged) {
        mainWindow.loadURL('http://localhost:3000');
        // mainWindow.webContents.openDevTools();
    } else {
        logToFile('Starting Next.js server in production mode...');
        startNextServer().then((url) => {
            closeSplash(); // Hide splash screen once server is ready
            logToFile(`Next.js server started at ${url}`);
            mainWindow!.loadURL(url);
        }).catch(err => {
            closeSplash();
            logToFile(`Failed to start Next.js server: ${err.stack || err}`);
        });
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// ─── NEXT.JS SERVER ───────────────────────────────────────────────────────────
async function startNextServer(): Promise<string> {
    const originalConsoleError = console.error;
    console.error = (...args) => {
        const msg = args.map(a => (typeof a === 'object' && a !== null) ? (a.stack || JSON.stringify(a)) : a).join(' ');
        logToFile('[NEXT STDERR] ' + msg);
        originalConsoleError(...args);
    };

    const { createServer } = require('http');
    const { parse } = require('url');
    const next = require('next');

    const dev = false;
    const hostname = '127.0.0.1'; // Bind to loopback only — not exposed on LAN
    const port = 3000;

    const appPath = app.getAppPath();
    const dir = appPath;

    const nextApp = next({
        dev,
        dir,
        hostname,
        port,
        conf: {
            distDir: '.next',
        }
    });
    const handle = nextApp.getRequestHandler();

    logToFile(`Next.js app directory: ${dir}`);
    try {
        process.chdir(dir);
        logToFile(`Successfully changed cwd to ${dir}`);
    } catch (e) {
        logToFile(`Failed to chdir: ${e}`);
    }

    // Ensure schema.prisma and query-engine exist where the Prisma binary engine looks for them.
    try {
        const schemaSource = path.join(dir, 'prisma', 'schema.prisma');
        const engineSource = path.join(dir, 'prisma', 'generated', 'client', 'query-engine-windows.exe');

        const destA = path.join(dir, 'node_modules', 'prisma-client-custom', 'schema.prisma');
        const engineDestA = path.join(dir, 'node_modules', 'prisma-client-custom', 'query-engine-windows.exe');

        const exeDir = path.dirname(app.getPath('exe'));
        const winUnpacked = exeDir;
        const destB = path.join(winUnpacked, 'node_modules', 'prisma-client-custom', 'schema.prisma');
        const engineDestB = path.join(winUnpacked, 'node_modules', 'prisma-client-custom', 'query-engine-windows.exe');

        for (const [src, dest] of [[schemaSource, destA], [schemaSource, destB]]) {
            const destDir = path.dirname(dest as string);
            if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
            if (fs.existsSync(src as string)) {
                // Skip copy if destination already exists with same size (saves ~300ms on startup)
                const srcStat = fs.statSync(src as string);
                const destExists = fs.existsSync(dest as string);
                if (!destExists || fs.statSync(dest as string).size !== srcStat.size) {
                    fs.copyFileSync(src as string, dest as string);
                    logToFile(`Copied ${path.basename(src as string)} → ${dest}`);
                } else {
                    logToFile(`Skipped copy (already up-to-date): ${path.basename(dest as string)}`);
                }
            }
        }

        // Copy engine and set path (skip if already up-to-date)
        if (fs.existsSync(engineSource)) {
            const engineSrcStat = fs.statSync(engineSource);
            const engineDestExists = fs.existsSync(engineDestA);
            if (!engineDestExists || fs.statSync(engineDestA).size !== engineSrcStat.size) {
                fs.copyFileSync(engineSource, engineDestA);
                logToFile(`Copied query-engine-windows.exe → ${engineDestA}`);
            } else {
                logToFile(`Skipped query-engine copy (already up-to-date)`);
            }
            // Force Prisma to use this engine binary
            process.env.PRISMA_QUERY_ENGINE_BINARY = engineDestA;
            logToFile(`PRISMA_QUERY_ENGINE_BINARY set to ${engineDestA}`);
        } else {
            logToFile(`Warning: query-engine-windows.exe not found at ${engineSource}`);
        }
    } catch (schemaErr) {
        logToFile(`Warning: could not copy Prisma files: ${schemaErr}`);
    }

    logToFile(`NODE_ENV is ${process.env.NODE_ENV}`);
    logToFile(`DATABASE_URL is set: ${!!process.env.DATABASE_URL}`);
    logToFile(`PRISMA_QUERY_ENGINE_BINARY is ${process.env.PRISMA_QUERY_ENGINE_BINARY}`);
    logToFile(`NEXT_PUBLIC_API_URL is ${process.env.NEXT_PUBLIC_API_URL}`);

    // Initialize Keytar-backed SESSION_SECRET (48+ random characters)
    const sessionSecret = await getOrCreateSessionSecret();
    process.env.SESSION_SECRET = sessionSecret;
    logToFile(`SESSION_SECRET initialized (${sessionSecret.length} chars)`);

    // ── PARALLEL DATABASE CHECK + NEXT.JS PREPARE ─────────────────────────────
    logToFile('Testing database connectivity and preparing Next.js app in parallel...');
    const dbCheckPromise = (async () => {
        try {
            const { PrismaClient } = require('prisma-client-custom');
            const testPrisma = new PrismaClient();
            await testPrisma.$queryRaw`SELECT 1`;
            await testPrisma.$disconnect();
            logToFile('Database connection: OK');
            return { ok: true as const };
        } catch (dbErr: any) {
            return { ok: false as const, error: dbErr };
        }
    })();

    const preparePromise = (async () => {
        await nextApp.prepare();
        logToFile('Next.js app prepared successfully');
    })();

    let dbCheckResult: { ok: true } | { ok: false; error: any };
    try {
        [dbCheckResult] = await Promise.all([dbCheckPromise, preparePromise]);
    } catch (prepareErr: any) {
        logToFile(`Error during nextApp.prepare(): ${prepareErr.stack || prepareErr}`);
        throw prepareErr;
    }

    if (!dbCheckResult.ok) {
        const dbErr = dbCheckResult.error;
        logToFile(`Database connection FAILED: ${dbErr?.message || dbErr}`);
        await dialog.showErrorBox(
            'Cannot Connect to Database',
            `Failed to connect to the database server.\n\n` +
            `Error: ${dbErr?.message || dbErr}\n\n` +
            `Please check:\n` +
            `• Is the database server running?\n` +
            `• Is the connection URL correct?\n\n` +
            `Go to Help → Database Settings… to update your connection.`
        );
        app.quit();
        return 'error';
    }

    createServer(async (req: any, res: any) => {
        const url = req.url || '';
        // Only log API requests — skip static assets to prevent log bloat
        const isApiRequest = url.startsWith('/api/');
        const start = Date.now();
        try {
            if (isApiRequest) {
                logToFile(`→ ${req.method} ${url}`);
            }
            const parsedUrl = parse(url, true);
            await handle(req, res, parsedUrl);
            if (isApiRequest) {
                logToFile(`← ${req.method} ${url} [${res.statusCode}] ${Date.now() - start}ms`);
            }
        } catch (err: any) {
            logToFile(`ERROR ${url}: ${err.stack || err}`);
            res.statusCode = 500;
            res.end('internal server error');
        }
    }).listen(port, hostname, () => {
        // hostname is 127.0.0.1 — only accessible from this machine
        logToFile(`Server listening on http://${hostname}:${port} (localhost only)`);
    }).on('error', async (err: any) => {
        if ((err as any).code === 'EADDRINUSE') {
            logToFile(`Port ${port} is already in use`);
            await dialog.showErrorBox(
                'Port Already In Use',
                `Port ${port} is being used by another application.\n` +
                `Please close it and restart Hospital Management System.`
            );
        } else {
            logToFile(`Server error: ${err.stack || err}`);
        }
        app.quit();
    });

    return `http://${hostname}:${port}`;
}

// ─── MENU ─────────────────────────────────────────────────────────────────────
function createMenu() {
    const template: Electron.MenuItemConstructorOptions[] = [
        {
            label: 'File',
            submenu: [
                {
                    label: 'Home',
                    accelerator: 'CmdOrCtrl+H',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('navigate', '/dashboard');
                        }
                    },
                },
                { type: 'separator' },
                {
                    label: 'New Patient Registration',
                    accelerator: 'CmdOrCtrl+Shift+P',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('navigate', '/patients/new');
                        }
                    },
                },
                {
                    label: 'New Employee Registration',
                    accelerator: 'CmdOrCtrl+Shift+E',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('navigate', '/employees/new');
                        }
                    },
                },
                {
                    label: 'OP Visit Registration',
                    accelerator: 'CmdOrCtrl+Shift+O',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('navigate', '/op/register');
                        }
                    },
                },
                {
                    label: 'Patient Tracking',
                    accelerator: 'CmdOrCtrl+Shift+F',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('navigate', '/followup');
                        }
                    },
                },
                {
                    label: 'IP Dashboard',
                    accelerator: 'CmdOrCtrl+Shift+A',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('navigate', '/ip/dashboard');
                        }
                    },
                },
                {
                    label: 'Wards',
                    accelerator: 'CmdOrCtrl+Shift+W',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('navigate', '/ip/wards');
                        }
                    },
                },
                { type: 'separator' },
                {
                    label: 'Exit',
                    accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
                    click: () => {
                        app.quit();
                    },
                },
            ],
        },
        {
            label: 'Edit',
            submenu: [
                { role: 'undo', label: 'Undo' },
                { role: 'redo', label: 'Redo' },
                { type: 'separator' },
                { role: 'cut', label: 'Cut' },
                { role: 'copy', label: 'Copy' },
                { role: 'paste', label: 'Paste' },
                { role: 'selectAll', label: 'Select All' },
            ],
        },
        {
            label: 'View',
            submenu: [
                // DevTools only available in development — disabled in packaged/production build
                ...(app.isPackaged ? [] : [
                    { role: 'reload' as const, label: 'Reload' },
                    { role: 'forceReload' as const, label: 'Force Reload' },
                    { role: 'toggleDevTools' as const, label: 'Toggle Developer Tools' },
                    { type: 'separator' as const },
                ]),
                { role: 'resetZoom' as const, label: 'Actual Size' },
                { role: 'zoomIn' as const, label: 'Zoom In' },
                { role: 'zoomOut' as const, label: 'Zoom Out' },
                { type: 'separator' as const },
                { role: 'togglefullscreen' as const, label: 'Toggle Fullscreen' },
            ],
        },
        {
            label: 'Window',
            submenu: [
                { role: 'minimize', label: 'Minimize' },
                { role: 'close', label: 'Close' },
            ],
        },
        {
            label: 'Help',
            submenu: [
                {
                    label: 'Database Settings…',
                    click: async () => {
                        // Allow re-configuration at any time
                        if (setupWindow) {
                            setupWindow.focus();
                            return;
                        }
                        try {
                            await showSetupWindow();
                            logToFile('Database settings updated via menu');
                            // Prompt user to restart for changes to take effect
                            const { response } = await dialog.showMessageBox({
                                type: 'info',
                                buttons: ['Restart Now', 'Later'],
                                defaultId: 0,
                                title: 'Restart Required',
                                message: 'Database settings saved.',
                                detail: 'Restart the application for the new database connection to take effect.',
                            });
                            if (response === 0) {
                                app.relaunch();
                                app.quit();
                            }
                        } catch {
                            // User cancelled
                        }
                    },
                },
                { type: 'separator' as const },
                {
                    label: 'View Application Logs',
                    click: () => {
                        const logsPath = path.join(app.getPath('userData'), 'app.log');
                        shell.openPath(logsPath);
                    },
                },
                {
                    label: 'Open App Data Folder',
                    click: () => shell.openPath(app.getPath('userData')),
                },
                { type: 'separator' as const },
                {
                    label: 'About Hospital Management System',
                    click: async () => {
                        const appVersion = app.getVersion();
                        const chromeVersion = process.versions.chrome;
                        const electronVersion = process.versions.electron;
                        const nodeVersion = process.versions.node;

                        await dialog.showMessageBox(mainWindow!, {
                            type: 'info',
                            title: 'About Hospital Management System',
                            message: 'Hospital Management System',
                            detail: `Version: ${appVersion}\n` +
                                `Electron: ${electronVersion}\n` +
                                `Node.js: ${nodeVersion}\n` +
                                `Chromium: ${chromeVersion}\n\n` +
                                `License: MIT\n` +
                                `Support: support@celersolutions.com\n` +
                                `Copyright © 2026 Celeris. All rights reserved.`,
                            buttons: ['OK'],
                            defaultId: 0
                        });
                    },
                },
            ],
        },
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

// ─── AUTO UPDATE ──────────────────────────────────────────────────────────────
function setupAutoUpdater() {
    if (!app.isPackaged) return;

    autoUpdater.autoDownload = false;
    autoUpdater.checkForUpdatesAndNotify();

    autoUpdater.on('update-available', async (info) => {
        logToFile(`Update available: v${info.version}`);
        const { response } = await dialog.showMessageBox(mainWindow!, {
            type: 'info',
            title: 'Update Available',
            message: `A new version (v${info.version}) of Hospital Management System is available.`,
            detail: 'Do you want to download and install the update now?',
            buttons: ['Download & Install', 'Later'],
            defaultId: 0
        });

        if (response === 0) {
            autoUpdater.downloadUpdate();
        }
    });

    autoUpdater.on('update-downloaded', async (info) => {
        logToFile(`Update downloaded: v${info.version}`);
        const { response } = await dialog.showMessageBox(mainWindow!, {
            type: 'info',
            title: 'Update Ready',
            message: `Update v${info.version} has been downloaded and is ready to install.`,
            detail: 'The application needs to restart to apply the update.',
            buttons: ['Restart Now', 'Later'],
            defaultId: 0
        });

        if (response === 0) {
            autoUpdater.quitAndInstall();
        }
    });

    autoUpdater.on('error', (err) => {
        logToFile(`Auto-updater error: ${err.message || err}`);
    });
}

// ─── APP STARTUP ──────────────────────────────────────────────────────────────
app.whenReady().then(async () => {
    createMenu();

    if (app.isPackaged) {
        // 1. Load db.config.json first (highest priority)
        const dbCfg = await readDbConfig();
        if (dbCfg.DATABASE_URL) {
            process.env.DATABASE_URL = dbCfg.DATABASE_URL;
            logToFile('DATABASE_URL loaded from db.config.json');
        }

        // 2. Load .env (fills in remaining vars; DATABASE_URL skipped if already set)
        const appPath = app.getAppPath();
        loadEnvFile(appPath);

        // 3. If still no DATABASE_URL, show first-time setup dialog
        if (!process.env.DATABASE_URL) {
            logToFile('No DATABASE_URL found – showing setup dialog');
            try {
                await showSetupWindow();
            } catch (err) {
                logToFile(`Setup cancelled by user: ${err}`);
                dialog.showErrorBox(
                    'Database Not Configured',
                    'A database connection is required to use this application.\nPlease re-launch and complete the setup.'
                );
                app.quit();
                return;
            }
        } else {
            logToFile('DATABASE_URL already set – skipping setup dialog');
        }

        // Show splash screen before the long Next.js server startup
        showSplash();
    }

    createWindow();
    setupAutoUpdater();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// ─── IPC HANDLERS ─────────────────────────────────────────────────────────────
ipcMain.handle('get-app-name', () => {
    return app.getName();
});

ipcMain.handle('get-app-version', () => {
    return app.getVersion();
});

ipcMain.handle('get-app-path', () => {
    return app.getAppPath();
});

// Save file handler for Excel export
ipcMain.handle('save-file', async (_event, options) => {
    try {
        if (!mainWindow) {
            return { success: false, error: 'No active window' };
        }

        const { defaultPath, filters, data } = options;

        const result = await dialog.showSaveDialog(mainWindow, {
            defaultPath,
            filters: filters || [],
        });

        if (result.canceled || !result.filePath) {
            return { success: false, canceled: true };
        }

        const buffer = Buffer.from(data);
        await fs.promises.writeFile(result.filePath, buffer);

        return { success: true, filePath: result.filePath };
    } catch (error: any) {
        console.error('Error saving file:', error);
        return { success: false, error: error.message || 'Failed to save file' };
    }
});
