# 🐛 Debug Blank Screen Issue

## Current Status
The app builds successfully but shows a blank screen when running.

## 🔍 Step 1: Check Console Errors

**In the running app, check the DevTools Console:**

1. The DevTools should already be open (right panel)
2. Look at the **Console** tab for any red errors
3. Common errors to look for:
   - `ERR_CONNECTION_REFUSED` - Server not running
   - `Failed to load resource` - Path issues
   - `Module not found` - Missing files

## 📋 Step 2: Check Network Tab

1. Click on the **Network** tab in DevTools
2. Refresh the page (F5)
3. Check if requests to `http://localhost:3000` are:
   - ✅ **200 OK** - Server is working
   - ❌ **Failed / Pending** - Server not started
   - ❌ **ERR_CONNECTION_REFUSED** - Port 3000 not accessible

## 🔧 Step 3: Check Server Logs

The app should print console logs when starting. Look for:
- `Checking frontend server path: ...`
- `✓ Found frontend server at: ...`
- `Starting frontend server...`
- `Waiting for servers to start...`
- `Servers ready, creating window...`

**If you don't see these logs**, the servers aren't starting correctly.

## 🛠️ Quick Fixes to Try

### Fix 1: Check if servers are running

In DevTools Console, run:
```javascript
fetch('http://localhost:5000/api/health')
  .then(r => r.json())
  .then(d => console.log('Backend:', d))
  .catch(e => console.error('Backend error:', e));

fetch('http://localhost:3000')
  .then(r => console.log('Frontend OK'))
  .catch(e => console.error('Frontend error:', e));
```

### Fix 2: Check file paths

The frontend standalone server needs to be accessible. The app checks these paths:
- `resources/frontend/.next/standalone/frontend/server.js`
- `resources/app/frontend/.next/standalone/frontend/server.js`

### Fix 3: Manual server start (temporary)

If automatic start isn't working, you can manually start servers from PowerShell:

```powershell
# Start backend
cd "D:\Celeris\HMS\backend"
node dist/server.js

# In another terminal, start frontend
cd "D:\Celeris\HMS\frontend\.next\standalone"
node frontend/server.js
```

Then close and reopen the Electron app.

## 📝 What to Report

Please share:
1. **Console errors** from DevTools
2. **Network tab** showing failed requests
3. **Any console logs** when app starts
4. **Screenshot** of the DevTools Console tab

---

## 🔄 Rebuild Instructions

1. **Close the running app completely**
2. **Rebuild:**
   ```powershell
   npm run package:portable
   ```
3. **Run the new .exe and check console logs**

