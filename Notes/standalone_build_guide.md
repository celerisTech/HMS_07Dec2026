# Standalone Build Guide - All-in-One Executable

## Overview
This guide explains how to build a standalone executable that includes both frontend and backend in a single application. The backend server will automatically start when the Electron app launches.

---

## Project Structure for Standalone Build

```
hospital-management-system/
├── backend/                    # Backend code
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── .env
│   └── server.js
├── frontend/                   # Frontend code
│   ├── public/
│   │   ├── electron.js        # Modified for standalone
│   │   └── icon.ico
│   ├── src/
│   └── package.json
└── README.md
```

---

## Step 1: Prepare Backend for Bundling

### 1.1: Update Backend Structure
Move backend folder inside frontend:
```bash
# From project root
mv backend frontend/backend
```

### 1.2: Update Backend .env
Create `frontend/backend/.env`:
```env
PORT=5000
DB_HOST=localhost
DB_USER=hms_user
DB_PASSWORD=your_password
DB_NAME=hospital_management_db
JWT_SECRET=your_jwt_secret_key
SMS_API_KEY=your_sms_api_key
SMS_API_URL=https://sms-gateway-url.com
NODE_ENV=production
```

---

## Step 2: Update Electron Main Process

### 2.1: Create Standalone electron.js
Replace `frontend/public/electron.js`:

```javascript
const { app, BrowserWindow } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const { spawn } = require('child_process');

let mainWindow;
let backendProcess;

// Start backend server
function startBackend() {
  const backendPath = isDev
    ? path.join(__dirname, '../../backend/server.js')
    : path.join(process.resourcesPath, 'backend/server.js');

  console.log('Starting backend server from:', backendPath);

  backendProcess = spawn('node', [backendPath], {
    cwd: isDev 
      ? path.join(__dirname, '../../backend')
      : path.join(process.resourcesPath, 'backend'),
    env: {
      ...process.env,
      NODE_ENV: 'production'
    }
  });

  backendProcess.stdout.on('data', (data) => {
    console.log(`Backend: ${data}`);
  });

  backendProcess.stderr.on('data', (data) => {
    console.error(`Backend Error: ${data}`);
  });

  backendProcess.on('close', (code) => {
    console.log(`Backend process exited with code ${code}`);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    show: false // Don't show until backend is ready
  });

  // Wait for backend to start (3 seconds)
  setTimeout(() => {
    mainWindow.loadURL(
      isDev
        ? 'http://localhost:3000'
        : `file://${path.join(__dirname, '../build/index.html')}`
    );

    mainWindow.once('ready-to-show', () => {
      mainWindow.show();
    });

    if (isDev) {
      mainWindow.webContents.openDevTools();
    }

    // Remove menu bar
    mainWindow.setMenuBarVisibility(false);
  }, 3000);
}

app.whenReady().then(() => {
  // Start backend first
  startBackend();
  
  // Then create window
  createWindow();
});

app.on('window-all-closed', () => {
  // Kill backend process when app closes
  if (backendProcess) {
    backendProcess.kill();
  }
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Cleanup on app quit
app.on('before-quit', () => {
  if (backendProcess) {
    backendProcess.kill();
  }
});
```

---

## Step 3: Update Frontend Configuration

### 3.1: Update API Base URL
Update `frontend/src/services/api.js`:

```javascript
import axios from 'axios';

// Always use localhost since backend runs in same app
const API_BASE_URL = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
```

---

## Step 4: Configure package.json for Standalone Build

Update `frontend/package.json`:

```json
{
  "name": "hospital-management-system",
  "version": "1.0.0",
  "description": "Hospital Management System - Standalone",
  "author": "Your Hospital Name",
  "main": "public/electron.js",
  "homepage": "./",
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "electron": "electron .",
    "electron-dev": "concurrently \"npm start\" \"wait-on http://localhost:3000 && electron .\"",
    "electron-build": "npm run build && electron-builder",
    "electron-build-win": "npm run build && electron-builder --win --x64"
  },
  "build": {
    "appId": "com.hospital.management.hms",
    "productName": "Hospital Management System",
    "copyright": "Copyright © 2025 Your Hospital",
    "directories": {
      "buildResources": "public",
      "output": "dist"
    },
    "files": [
      "build/**/*",
      "node_modules/**/*",
      "public/electron.js",
      "package.json"
    ],
    "extraResources": [
      {
        "from": "backend",
        "to": "backend",
        "filter": [
          "**/*",
          "!node_modules/**/*"
        ]
      }
    ],
    "win": {
      "target": [
        {
          "target": "nsis",
          "arch": ["x64"]
        }
      ],
      "icon": "public/icon.ico",
      "publisherName": "Your Hospital Name",
      "verifyUpdateCodeSignature": false
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true,
      "shortcutName": "HMS",
      "installerIcon": "public/icon.ico",
      "uninstallerIcon": "public/icon.ico",
      "installerHeaderIcon": "public/icon.ico",
      "license": "LICENSE.txt",
      "perMachine": true,
      "allowElevation": true
    }
  }
}
```

---

## Step 5: Install Backend Dependencies in Frontend

### 5.1: Copy Backend package.json dependencies
From `backend/package.json`, copy all dependencies to `frontend/package.json`:

```bash
cd frontend

# Install backend dependencies
npm install express mysql2 sequelize bcryptjs jsonwebtoken cors dotenv
npm install express-validator multer node-cron axios
```

---

## Step 6: Handle Database Connection

### 6.1: Option 1 - Bundled MySQL (Portable)
For completely standalone app with embedded database:

```bash
# Download MySQL Embedded
# Use mysql-embedded npm package or bundle MySQL portable
npm install mysql-embedded
```

Update `backend/config/database.js`:
```javascript
const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config();

// Use SQLite for truly portable app
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: path.join(__dirname, '../database/hospital.db'),
  logging: false
});

module.exports = sequelize;
```

### 6.2: Option 2 - External MySQL (Recommended)
Keep MySQL separate and require installation:
- User installs MySQL separately
- App connects to localhost MySQL
- More stable and scalable

---

## Step 7: Build the Standalone Application

### 7.1: Build Command
```bash
cd frontend

# Install all dependencies
npm install

# Build React app
npm run build

# Build Windows executable with backend
npm run electron-build-win
```

### 7.2: Build Output
After build completes, you'll find:
```
frontend/dist/
├── HMS Setup 1.0.0.exe          # Installer (includes backend)
├── win-unpacked/                # Portable version
│   ├── HMS.exe                  # Main executable
│   ├── resources/
│   │   ├── app.asar             # Frontend code
│   │   └── backend/             # Backend code
│   └── ...
```

---

## Step 8: Testing the Standalone Build

### 8.1: Test Locally
```bash
# After build, test the unpacked version
cd frontend/dist/win-unpacked
HMS.exe
```

### 8.2: Verify Backend Started
- Check Task Manager for `node.exe` process
- Check console logs in DevTools
- Test API connection from frontend

---

## Step 9: Installation on Target Machine

### 9.1: Prerequisites on Target Machine
1. **MySQL Server** (if using external MySQL)
   - Install MySQL 8.0+
   - Create database and user
   - Import schema

2. **No Node.js Required!**
   - Node.js is bundled in the executable
   - No separate installation needed

### 9.2: Install Application
1. Run `HMS Setup 1.0.0.exe`
2. Follow installation wizard
3. Application installs to `C:\Program Files\Hospital Management System\`
4. Desktop shortcut created

### 9.3: First Run Configuration
Create a configuration file at:
`C:\Program Files\Hospital Management System\resources\backend\.env`

```env
PORT=5000
DB_HOST=localhost
DB_USER=hms_user
DB_PASSWORD=your_password
DB_NAME=hospital_management_db
JWT_SECRET=your_jwt_secret_key
```

---

## Step 10: Advanced - SQLite for Fully Portable App

For completely portable app without MySQL dependency:

### 10.1: Install SQLite
```bash
cd frontend
npm install sqlite3
npm install --save-dev @types/sqlite3
```

### 10.2: Update Database Config
`backend/config/database.js`:
```javascript
const { Sequelize } = require('sequelize');
const path = require('path');
const { app } = require('electron').remote || require('@electron/remote');

const dbPath = app.isPackaged
  ? path.join(process.resourcesPath, 'backend/database/hospital.db')
  : path.join(__dirname, '../database/hospital.db');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: dbPath,
  logging: false
});

module.exports = sequelize;
```

### 10.3: Convert MySQL Schema to SQLite
SQLite doesn't support all MySQL features, so modify schema:
- Remove `AUTO_INCREMENT` → Use `AUTOINCREMENT`
- Remove `ENUM` → Use `TEXT` with CHECK constraints
- Adjust data types

---

## Troubleshooting

### Issue 1: Backend Not Starting
**Solution:**
- Check `resources/backend/` folder exists in build
- Verify `.env` file is present
- Check console logs in DevTools

### Issue 2: Database Connection Failed
**Solution:**
- Verify MySQL is running
- Check credentials in `.env`
- Test connection manually

### Issue 3: Large File Size
**Solution:**
- Exclude unnecessary files in `package.json`
- Use `asar` packing (enabled by default)
- Expected size: 150-250 MB

### Issue 4: Port Already in Use
**Solution:**
- Change PORT in `.env` to different port (e.g., 5001)
- Update frontend API URL accordingly

---

## File Size Comparison

| Build Type | Size |
|------------|------|
| Frontend Only | 80-120 MB |
| Frontend + Backend | 150-250 MB |
| With MySQL Embedded | 300-400 MB |
| With SQLite | 160-270 MB |

---

## Advantages of Standalone Build

✅ **Single Installation** - One .exe installs everything  
✅ **No Separate Backend** - Backend runs automatically  
✅ **Easy Distribution** - Just copy one installer  
✅ **Simplified Updates** - Update both frontend and backend together  
✅ **Local Data** - All data stays on local machine  

## Disadvantages

❌ **Larger File Size** - Includes Node.js runtime  
❌ **Not True Client-Server** - Can't share data across network  
❌ **Single User** - One installation per machine  
❌ **Database Dependency** - Still needs MySQL (unless using SQLite)  

---

## Recommended Approach

For your use case (local machine only):

1. **Use SQLite** instead of MySQL for truly portable app
2. **Bundle everything** in single executable
3. **No external dependencies** needed
4. **Easy backup** - Just copy database file

---

## Quick Start Commands

```bash
# 1. Move backend into frontend
mv backend frontend/backend

# 2. Install all dependencies
cd frontend
npm install express mysql2 sequelize bcryptjs jsonwebtoken cors dotenv
npm install express-validator multer node-cron axios
npm install sqlite3  # If using SQLite

# 3. Build standalone app
npm run build
npm run electron-build-win

# 4. Find installer at:
# frontend/dist/HMS Setup 1.0.0.exe
```

---

**Result:** One `.exe` file that includes frontend, backend, and all dependencies! 🎉
