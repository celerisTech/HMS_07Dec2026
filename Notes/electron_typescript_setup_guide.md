# Electron.js + TypeScript + Backend Setup Guide

This guide will walk you through setting up a standalone Electron.js application with TypeScript support and an integrated backend.

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn package manager

## Step 1: Initialize the Project

```bash
# Create project directory
mkdir my-electron-app
cd my-electron-app

# Initialize npm project
npm init -y
```

## Step 2: Install Core Dependencies

```bash
# Install Electron
npm install --save-dev electron

# Install TypeScript and related tools
npm install --save-dev typescript ts-node @types/node

# Install Electron Builder (for packaging)
npm install --save-dev electron-builder

# Install TSX (TypeScript Execute)
npm install --save-dev tsx
```

## Step 3: Install Backend Dependencies

```bash
# Install Express for backend API
npm install express

# Install Express types
npm install --save-dev @types/express

# Optional: Additional backend utilities
npm install cors body-parser
npm install --save-dev @types/cors
```

## Step 4: Configure TypeScript

Create `tsconfig.json` in the project root:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "moduleResolution": "node",
    "allowSyntheticDefaultImports": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

## Step 5: Project Structure

Create the following directory structure:

```
my-electron-app/
├── src/
│   ├── main/
│   │   ├── main.ts          # Electron main process
│   │   └── preload.ts       # Preload script
│   ├── renderer/
│   │   ├── index.html       # Frontend HTML
│   │   └── renderer.ts      # Renderer process
│   └── backend/
│       └── server.ts        # Express backend server
├── package.json
└── tsconfig.json
```

## Step 6: Create Main Process (src/main/main.ts)

```typescript
import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import { startBackendServer } from '../backend/server';

let mainWindow: BrowserWindow | null = null;
let serverPort: number;

async function createWindow() {
  // Start backend server
  serverPort = await startBackendServer();
  console.log(`Backend server running on port ${serverPort}`);

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, '../main/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Load the index.html
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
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

## Step 7: Create Preload Script (src/main/preload.ts)

```typescript
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // Add any APIs you want to expose to the renderer
  getServerPort: () => ipcRenderer.invoke('get-server-port'),
});
```

## Step 8: Create Backend Server (src/backend/server.ts)

```typescript
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';

let server: any = null;

export function startBackendServer(): Promise<number> {
  return new Promise((resolve, reject) => {
    const app: Express = express();
    
    // Middleware
    app.use(cors());
    app.use(bodyParser.json());
    app.use(bodyParser.urlencoded({ extended: true }));

    // Sample API routes
    app.get('/api/health', (req: Request, res: Response) => {
      res.json({ status: 'ok', message: 'Backend server is running' });
    });

    app.get('/api/data', (req: Request, res: Response) => {
      res.json({ 
        message: 'Sample data from backend',
        timestamp: new Date().toISOString()
      });
    });

    app.post('/api/data', (req: Request, res: Response) => {
      const data = req.body;
      res.json({ 
        message: 'Data received',
        received: data
      });
    });

    // Start server on random available port
    server = app.listen(0, () => {
      const address = server.address();
      const port = typeof address === 'string' ? 0 : address?.port || 3000;
      console.log(`Backend server started on port ${port}`);
      resolve(port);
    });

    server.on('error', (error: Error) => {
      reject(error);
    });
  });
}

export function stopBackendServer(): Promise<void> {
  return new Promise((resolve) => {
    if (server) {
      server.close(() => {
        console.log('Backend server stopped');
        resolve();
      });
    } else {
      resolve();
    }
  });
}
```

## Step 9: Create Frontend HTML (src/renderer/index.html)

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'">
  <title>Electron + TypeScript App</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      padding: 20px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      min-height: 100vh;
      margin: 0;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(10px);
      border-radius: 20px;
      padding: 30px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
    }
    h1 { margin-top: 0; }
    button {
      background: white;
      color: #667eea;
      border: none;
      padding: 12px 24px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 16px;
      font-weight: 600;
      margin: 10px 5px;
      transition: transform 0.2s;
    }
    button:hover {
      transform: translateY(-2px);
    }
    #response {
      margin-top: 20px;
      padding: 15px;
      background: rgba(255, 255, 255, 0.2);
      border-radius: 10px;
      min-height: 50px;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>🚀 Electron + TypeScript + Backend</h1>
    <p>This is a standalone Electron app with an integrated backend server.</p>
    
    <div>
      <button id="healthCheck">Check Backend Health</button>
      <button id="fetchData">Fetch Data</button>
      <button id="sendData">Send Data</button>
    </div>
    
    <div id="response"></div>
  </div>

  <script src="renderer.js"></script>
</body>
</html>
```

## Step 10: Create Renderer Script (src/renderer/renderer.ts)

```typescript
const API_BASE_URL = 'http://localhost:3000/api';

async function makeRequest(endpoint: string, method: string = 'GET', data?: any) {
  try {
    const options: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (data) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
    const result = await response.json();
    return result;
  } catch (error) {
    console.error('Request failed:', error);
    throw error;
  }
}

function displayResponse(data: any) {
  const responseDiv = document.getElementById('response');
  if (responseDiv) {
    responseDiv.innerHTML = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
  }
}

document.getElementById('healthCheck')?.addEventListener('click', async () => {
  const result = await makeRequest('/health');
  displayResponse(result);
});

document.getElementById('fetchData')?.addEventListener('click', async () => {
  const result = await makeRequest('/data');
  displayResponse(result);
});

document.getElementById('sendData')?.addEventListener('click', async () => {
  const result = await makeRequest('/data', 'POST', { 
    message: 'Hello from Electron!',
    timestamp: new Date().toISOString()
  });
  displayResponse(result);
});
```

## Step 11: Update package.json

Add the following scripts and configuration to your `package.json`:

```json
{
  "name": "my-electron-app",
  "version": "1.0.0",
  "main": "dist/main/main.js",
  "scripts": {
    "build": "tsc",
    "watch": "tsc -w",
    "start": "npm run build && electron .",
    "dev": "NODE_ENV=development npm run build && electron .",
    "pack": "electron-builder --dir",
    "dist": "electron-builder"
  },
  "build": {
    "appId": "com.myapp.electron",
    "productName": "My Electron App",
    "directories": {
      "output": "release"
    },
    "files": [
      "dist/**/*",
      "package.json"
    ],
    "win": {
      "target": "nsis",
      "icon": "build/icon.ico"
    },
    "mac": {
      "target": "dmg",
      "icon": "build/icon.icns"
    },
    "linux": {
      "target": "AppImage",
      "icon": "build/icon.png"
    }
  }
}
```

## Step 12: Run the Application

```bash
# Development mode
npm run dev

# Production build
npm run build
npm start

# Create distributable package
npm run dist
```

## Additional Enhancements

### Using SQLite Database

```bash
npm install better-sqlite3
npm install --save-dev @types/better-sqlite3
```

### Using Environment Variables

```bash
npm install dotenv
npm install --save-dev @types/dotenv
```

### Hot Reload for Development

```bash
npm install --save-dev electron-reload
```

## Tips for Standalone Applications

1. **Port Management**: Use dynamic port allocation (port 0) to avoid conflicts
2. **Data Storage**: Use `app.getPath('userData')` for storing application data
3. **Security**: Always use `contextIsolation: true` and `nodeIntegration: false`
4. **Auto-Updates**: Consider using `electron-updater` for automatic updates
5. **Logging**: Implement proper logging using `electron-log`

## Troubleshooting

- **TypeScript errors**: Ensure all `@types/*` packages are installed
- **Build errors**: Check that `tsconfig.json` paths match your structure
- **Backend not starting**: Check port availability and firewall settings
- **Packaging issues**: Ensure all required files are included in `build.files`

## Next Steps

- Add database integration (SQLite, PostgreSQL, etc.)
- Implement IPC communication for advanced features
- Add authentication and security layers
- Create custom window controls
- Implement auto-update functionality
