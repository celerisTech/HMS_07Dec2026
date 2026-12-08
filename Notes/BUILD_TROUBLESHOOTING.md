# Build Issue Resolution Guide

## Problem
The error `remove D:\Celeris\HMS\release\win-unpacked\resources\app.asar: The process cannot access the file because it is being used by another process` occurs during the build process.

## Root Cause
The `app.asar` file is locked by another process, preventing electron-builder from cleaning the directory.

## Solutions (Try in Order)

### Solution 1: Stop All Running Processes
1. **Stop the dev server** if it's running:
   ```powershell
   # Press Ctrl+C in the terminal running npm run dev
   ```

2. **Kill any remaining Node/Electron processes**:
   ```powershell
   taskkill /F /IM node.exe
   taskkill /F /IM electron.exe
   ```

### Solution 2: Clean the Release Folder
1. **Delete the release folder manually**:
   ```powershell
   Remove-Item -Recurse -Force .\release
   ```

2. **Then run the build again**:
   ```powershell
   npm run package:portable
   ```

### Solution 3: Use the Clean Build Script
Create a new script that cleans before building.

**Add to `package.json` scripts:**
```json
"clean": "rimraf release dist backend/dist frontend/.next frontend/out",
"prebuild": "npm run clean",
"package:portable:clean": "npm run clean && npm run package:portable"
```

**Install rimraf if needed:**
```powershell
npm install --save-dev rimraf
```

**Then run:**
```powershell
npm run package:portable:clean
```

### Solution 4: Close File Explorer Windows
- Close any File Explorer windows that have the `release` folder or its contents open
- Windows Explorer can lock files even when just viewing them

### Solution 5: Disable Antivirus Temporarily
- Some antivirus software scans new files immediately, locking them
- Temporarily disable your antivirus or add an exception for the HMS project folder

## Recommended Approach

**Step-by-step:**

1. Stop the dev server (Ctrl+C)
2. Delete the release folder:
   ```powershell
   Remove-Item -Recurse -Force .\release -ErrorAction SilentlyContinue
   ```
3. Wait 2-3 seconds
4. Run the build:
   ```powershell
   npm run package:portable
   ```

## Prevention

Add this to your `package.json` scripts:
```json
"prepackage:portable": "rimraf release"
```

This will automatically clean the release folder before each build.
