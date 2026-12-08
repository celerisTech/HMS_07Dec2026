# Converting Next.js to Electron.js - Complete Guide

This guide will walk you through converting an existing Next.js application into a standalone Electron desktop application.

## Overview

There are two main approaches to integrate Next.js with Electron:

1. **Production Build Approach** - Export Next.js as static files and serve them in Electron
2. **Development Server Approach** - Run Next.js dev server within Electron (recommended for complex apps)

## Method 1: Using nextron (Recommended for New Projects)

### Step 1: Install Nextron

```bash
# Create new project with nextron
npx create-nextron-app my-app --example with-typescript

# Or add to existing Next.js project
npm install --save-dev nextron
```

### Step 2: Project Structure

```
my-app/
├── main/              # Electron main process
│   ├── background.ts  # Main Electron file
│   └── preload.ts     # Preload script
├── renderer/          # Next.js app (your existing Next.js code)
│   ├── pages/
│   ├── components/
│   ├── public/
│   └── next.config.js
├── resources/         # App icons
└── package.json
```

### Step 3: Update package.json

```json
{
  "name": "my-electron-nextjs-app",
  "version": "1.0.0",
  "main": "main/background.js",
  "scripts": {
    "dev": "nextron",
    "build": "nextron build",
    "build:win": "nextron build --win",
    "build:mac": "nextron build --mac",
    "build:linux": "nextron build --linux"
  }
}
```

## Method 2: Manual Integration (For Existing Next.js Projects)

### Step 1: Install Dependencies

```bash
# Install Electron and build tools
npm install --save-dev electron electron-builder concurrently wait-on cross-env

# Install TypeScript types (if using TypeScript)
npm install --save-dev @types/node
```

### Step 2: Create Electron Main Process

Create `electron/main.ts`:

```typescript
import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import * as isDev from 'electron-is-dev';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const url = isDev
    ? 'http://localhost:3000'
    : `file://${path.join(__dirname, '../out/index.html')}`;

  mainWindow.loadURL(url);

  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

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
```

### Step 3: Create Preload Script

Create `electron/preload.ts`:

```typescript
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electron', {
  // Expose safe APIs to renderer
  send: (channel: string, data: any) => {
    const validChannels = ['toMain'];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  receive: (channel: string, func: Function) => {
    const validChannels = ['fromMain'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => func(...args));
    }
  },
});
```

### Step 4: Update Next.js Configuration

Update `next.config.js`:

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  // For production builds
  output: 'export',
  
  // Disable image optimization for static export
  images: {
    unoptimized: true,
  },
  
  // Set base path if needed
  // basePath: '',
  
  // Trailing slash for static export
  trailingSlash: true,
};

module.exports = nextConfig;
```

### Step 5: Create TypeScript Config for Electron

Create `electron/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "../dist/electron",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "moduleResolution": "node",
    "resolveJsonModule": true
  },
  "include": ["**/*"],
  "exclude": ["node_modules"]
}
```

### Step 6: Update package.json Scripts

```json
{
  "name": "nextjs-electron-app",
  "version": "1.0.0",
  "main": "dist/electron/main.js",
  "scripts": {
    "next:dev": "next dev",
    "next:build": "next build",
    "next:export": "next export",
    "electron:build": "tsc -p electron/tsconfig.json",
    "electron:dev": "cross-env NODE_ENV=development electron .",
    "dev": "concurrently \"npm run next:dev\" \"wait-on http://localhost:3000 && npm run electron:build && npm run electron:dev\"",
    "build": "npm run next:build && npm run electron:build",
    "dist": "npm run build && electron-builder",
    "dist:win": "npm run build && electron-builder --win",
    "dist:mac": "npm run build && electron-builder --mac",
    "dist:linux": "npm run build && electron-builder --linux"
  },
  "devDependencies": {
    "electron": "^27.0.0",
    "electron-builder": "^24.6.4",
    "concurrently": "^8.2.0",
    "wait-on": "^7.0.1",
    "cross-env": "^7.0.3",
    "electron-is-dev": "^2.0.0",
    "typescript": "^5.0.0"
  }
}
```

### Step 7: Configure Electron Builder

Add to `package.json`:

```json
{
  "build": {
    "appId": "com.myapp.nextjs-electron",
    "productName": "My Next.js Electron App",
    "directories": {
      "output": "release",
      "buildResources": "resources"
    },
    "files": [
      "dist/**/*",
      "out/**/*",
      "package.json"
    ],
    "win": {
      "target": ["nsis", "portable"],
      "icon": "resources/icon.ico"
    },
    "mac": {
      "target": ["dmg", "zip"],
      "icon": "resources/icon.icns",
      "category": "public.app-category.productivity"
    },
    "linux": {
      "target": ["AppImage", "deb"],
      "icon": "resources/icon.png",
      "category": "Utility"
    }
  }
}
```

## Method 3: Using electron-next (Alternative)

### Step 1: Install electron-next

```bash
npm install electron-next
```

### Step 2: Update Electron Main Process

```typescript
import { app, BrowserWindow } from 'electron';
import prepareNext from 'electron-next';
import * as path from 'path';

let mainWindow: BrowserWindow | null = null;

app.on('ready', async () => {
  // Prepare Next.js renderer
  await prepareNext('./renderer');

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  const url = 'http://localhost:8000';
  mainWindow.loadURL(url);
});
```

## Handling Common Next.js Features in Electron

### 1. API Routes

**Option A: Keep API Routes (Development)**

```typescript
// electron/main.ts
import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev, dir: './renderer' });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  }).listen(3000);
});
```

**Option B: Convert to IPC Communication (Production)**

```typescript
// electron/main.ts
import { ipcMain } from 'electron';

ipcMain.handle('api:getData', async () => {
  // Your API logic here
  return { data: 'Hello from Electron' };
});
```

```typescript
// renderer/lib/api.ts
export async function getData() {
  if (window.electron) {
    return await window.electron.invoke('api:getData');
  }
  // Fallback for web
  const res = await fetch('/api/data');
  return res.json();
}
```

### 2. Environment Variables

Create `.env.local`:

```env
NEXT_PUBLIC_IS_ELECTRON=true
NEXT_PUBLIC_APP_VERSION=1.0.0
```

Access in Next.js:

```typescript
const isElectron = process.env.NEXT_PUBLIC_IS_ELECTRON === 'true';
```

### 3. File System Access

Use IPC for secure file operations:

```typescript
// electron/main.ts
import { ipcMain, dialog } from 'electron';
import * as fs from 'fs';

ipcMain.handle('file:read', async (event, filePath) => {
  try {
    const data = await fs.promises.readFile(filePath, 'utf-8');
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('file:save', async (event, filePath, content) => {
  try {
    await fs.promises.writeFile(filePath, content, 'utf-8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('dialog:openFile', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
  });
  return result;
});
```

### 4. Database Integration

For local databases like SQLite:

```bash
npm install better-sqlite3
npm install --save-dev @types/better-sqlite3
```

```typescript
// electron/database.ts
import Database from 'better-sqlite3';
import * as path from 'path';
import { app } from 'electron';

const dbPath = path.join(app.getPath('userData'), 'database.db');
const db = new Database(dbPath);

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL
    )
  `);
}

export default db;
```

## Migration Checklist

- [ ] Install Electron dependencies
- [ ] Create Electron main process file
- [ ] Create preload script
- [ ] Update Next.js config for static export
- [ ] Configure TypeScript for Electron
- [ ] Update package.json scripts
- [ ] Configure electron-builder
- [ ] Convert API routes to IPC or keep Next.js server
- [ ] Handle file system operations via IPC
- [ ] Set up database (if needed)
- [ ] Create app icons
- [ ] Test development mode
- [ ] Test production build
- [ ] Create installer/package

## Running the Application

### Development Mode

```bash
# Start Next.js dev server and Electron
npm run dev
```

### Production Build

```bash
# Build Next.js and Electron, then create installer
npm run dist

# Platform-specific builds
npm run dist:win    # Windows
npm run dist:mac    # macOS
npm run dist:linux  # Linux
```

## Best Practices

1. **Security**
   - Always use `contextIsolation: true`
   - Never enable `nodeIntegration` in renderer
   - Use preload scripts for safe API exposure

2. **Performance**
   - Use static export for faster loading
   - Optimize images and assets
   - Lazy load components when possible

3. **Updates**
   - Implement auto-updates using `electron-updater`
   - Version your releases properly

4. **Testing**
   - Test on all target platforms
   - Use `electron-builder` for consistent builds

## Troubleshooting

### Issue: Images not loading

**Solution**: Update `next.config.js`:

```javascript
module.exports = {
  images: {
    unoptimized: true,
  },
};
```

### Issue: API routes not working

**Solution**: Either run Next.js server in Electron or convert to IPC

### Issue: Build errors

**Solution**: Ensure all paths are correct and files are included in `build.files`

### Issue: White screen on launch

**Solution**: Check console for errors, ensure URL is correct, verify static export

## Additional Resources

- [Nextron GitHub](https://github.com/saltyshiomix/nextron)
- [Electron Documentation](https://www.electronjs.org/docs)
- [Next.js Static Export](https://nextjs.org/docs/app/building-your-application/deploying/static-exports)
- [electron-builder](https://www.electron.build/)

## Example: Complete Minimal Setup

### Directory Structure

```
my-app/
├── electron/
│   ├── main.ts
│   ├── preload.ts
│   └── tsconfig.json
├── renderer/          # Your Next.js app
│   ├── app/
│   ├── components/
│   ├── public/
│   └── next.config.js
├── resources/
│   └── icon.png
└── package.json
```

### Quick Start Commands

```bash
# 1. Install dependencies
npm install --save-dev electron electron-builder concurrently wait-on cross-env electron-is-dev

# 2. Update Next.js config for static export
# Edit next.config.js to add output: 'export'

# 3. Create Electron files (main.ts, preload.ts)

# 4. Update package.json with scripts

# 5. Run development
npm run dev

# 6. Build for production
npm run dist
```

This setup gives you a fully functional Electron app powered by Next.js!
