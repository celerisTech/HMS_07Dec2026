# 🔧 Fix for Code Signing Error

## Problem
Electron-builder tries to download code signing tools even when signing is disabled, causing symlink permission errors on Windows.

## ✅ Solution: Run as Administrator

**The simplest fix is to run PowerShell as Administrator:**

1. **Right-click** on PowerShell
2. Select **"Run as Administrator"**
3. Navigate to your project:
   ```powershell
   cd D:\Celeris\HMS
   ```
4. Run the build:
   ```powershell
   npm run package:portable
   ```

## 🔄 Alternative Solutions

### Option 1: Use Directory Build (No Signing Required)

This creates an unpacked directory instead of a single .exe:

```powershell
npm run package:dir
```

Then run: `release\win-unpacked\HMS.exe`

### Option 2: Use the Build Script

Run the PowerShell script (as Administrator):

```powershell
.\scripts\build-without-signing.ps1
```

### Option 3: Manual Cache Clear + Build

```powershell
# Clear cache
Remove-Item -Recurse -Force "$env:LOCALAPPDATA\electron-builder\Cache"

# Set environment variables
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
$env:WIN_CSC_LINK = ""

# Build
npm run package:portable
```

## 📝 Why This Happens

Windows requires **administrator privileges** to create symbolic links. Electron-builder downloads code signing tools that contain symlinks (even though we're not using them), causing the error.

## ✅ Recommended Approach

**For development/testing:** Use `npm run package:dir` (no admin needed)

**For production:** Run `npm run package:portable` as Administrator

---

**Note:** The `.exe` file will work fine without code signing. Users may see a "Unknown Publisher" warning, but they can click "More info" → "Run anyway".

