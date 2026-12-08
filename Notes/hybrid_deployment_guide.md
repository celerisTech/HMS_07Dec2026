# Hybrid Deployment Guide - Standalone App with Centralized Database

## Overview
This guide explains how to deploy standalone applications on multiple machines while keeping the database centralized on one server. Each machine runs its own frontend and backend, but all connect to the same central database.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    LAN Network                          │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │ Workstation 1│  │ Workstation 2│  │ Workstation 3│ │
│  │              │  │              │  │              │ │
│  │ HMS.exe      │  │ HMS.exe      │  │ HMS.exe      │ │
│  │ (Frontend+   │  │ (Frontend+   │  │ (Frontend+   │ │
│  │  Backend)    │  │  Backend)    │  │  Backend)    │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘ │
│         │                 │                 │          │
│         └─────────────────┼─────────────────┘          │
│                           │                            │
│                  ┌────────▼────────┐                   │
│                  │  Central Server │                   │
│                  │                 │                   │
│                  │  MySQL Database │                   │
│                  │  192.168.1.100  │                   │
│                  └─────────────────┘                   │
└─────────────────────────────────────────────────────────┘
```

---

## Benefits

✅ **Centralized Data** - All machines share same database  
✅ **Easy Installation** - Single .exe on each machine  
✅ **No Backend Server Setup** - Each app has its own backend  
✅ **Real-time Sync** - All users see same data  
✅ **Easy Updates** - Update app on each machine independently  

---

## Step 1: Setup Central Database Server

### 1.1: Install MySQL on Central Server

```bash
# Download MySQL 8.0+ from https://dev.mysql.com/downloads/mysql/
# After installation:
mysql -u root -p
```

### 1.2: Create Database and User

```sql
CREATE DATABASE hospital_management_db;
CREATE USER 'hms_user'@'%' IDENTIFIED BY 'your_strong_password';
GRANT ALL PRIVILEGES ON hospital_management_db.* TO 'hms_user'@'%';
FLUSH PRIVILEGES;
EXIT;
```

### 1.3: Configure MySQL for Remote Access

Edit `my.ini` (Windows) or `mysqld.cnf` (Linux):
```ini
[mysqld]
bind-address = 0.0.0.0
max_connections = 200
```

### 1.4: Restart MySQL & Configure Firewall

```powershell
# Restart MySQL
net stop MySQL80
net start MySQL80

# Allow port 3306
netsh advfirewall firewall add rule name="MySQL" dir=in action=allow protocol=TCP localport=3306
```

### 1.5: Set Static IP

Set server IP to `192.168.1.100` (example)

---

## Step 2: Add Configuration UI to App

### 2.1: Install Dependencies

```bash
cd frontend
npm install mysql2
```

### 2.2: Create config-window.html

Create `frontend/public/config-window.html`:
```html
<!DOCTYPE html>
<html>
<head>
    <title>Database Configuration</title>
    <style>
        body { font-family: Arial; padding: 20px; background: #f5f5f5; }
        .config-form { background: white; padding: 30px; border-radius: 8px; max-width: 500px; margin: 0 auto; }
        .form-group { margin-bottom: 15px; }
        label { display: block; margin-bottom: 5px; font-weight: bold; }
        input { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; box-sizing: border-box; }
        button { background: #4CAF50; color: white; padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; width: 100%; font-size: 16px; }
        button:hover { background: #45a049; }
        .test-btn { background: #2196F3; margin-bottom: 10px; }
        .status { margin-top: 10px; padding: 10px; border-radius: 4px; display: none; }
        .success { background: #d4edda; color: #155724; }
        .error { background: #f8d7da; color: #721c24; }
    </style>
</head>
<body>
    <div class="config-form">
        <h2>Database Configuration</h2>
        <form id="configForm">
            <div class="form-group">
                <label>Database Server IP:</label>
                <input type="text" id="dbHost" placeholder="192.168.1.100" required>
            </div>
            <div class="form-group">
                <label>Database Port:</label>
                <input type="text" id="dbPort" value="3306" required>
            </div>
            <div class="form-group">
                <label>Database Name:</label>
                <input type="text" id="dbName" value="hospital_management_db" required>
            </div>
            <div class="form-group">
                <label>Username:</label>
                <input type="text" id="dbUser" value="hms_user" required>
            </div>
            <div class="form-group">
                <label>Password:</label>
                <input type="password" id="dbPassword" required>
            </div>
            <button type="button" class="test-btn" onclick="testConnection()">Test Connection</button>
            <button type="submit">Save & Continue</button>
            <div id="status" class="status"></div>
        </form>
    </div>
    <script>
        const { ipcRenderer } = require('electron');
        
        function testConnection() {
            const config = {
                DB_HOST: document.getElementById('dbHost').value,
                DB_PORT: document.getElementById('dbPort').value,
                DB_NAME: document.getElementById('dbName').value,
                DB_USER: document.getElementById('dbUser').value,
                DB_PASSWORD: document.getElementById('dbPassword').value
            };
            document.getElementById('status').textContent = 'Testing...';
            document.getElementById('status').style.display = 'block';
            ipcRenderer.send('test-db-connection', config);
        }
        
        ipcRenderer.on('connection-test-result', (event, result) => {
            const status = document.getElementById('status');
            status.style.display = 'block';
            if (result.success) {
                status.className = 'status success';
                status.textContent = '✓ Connection successful!';
            } else {
                status.className = 'status error';
                status.textContent = '✗ Failed: ' + result.error;
            }
        });
        
        document.getElementById('configForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const config = {
                DB_HOST: document.getElementById('dbHost').value,
                DB_PORT: document.getElementById('dbPort').value,
                DB_NAME: document.getElementById('dbName').value,
                DB_USER: document.getElementById('dbUser').value,
                DB_PASSWORD: document.getElementById('dbPassword').value
            };
            ipcRenderer.send('save-config', config);
        });
        
        ipcRenderer.on('config-saved', () => {
            alert('Configuration saved! Application will now start.');
        });
    </script>
</body>
</html>
```

### 2.3: Update electron.js

Replace `frontend/public/electron.js` with configuration support - see full code in artifact.

---

## Step 3: Build Application

```bash
cd frontend
npm run build
npm run electron-build-win
```

Output: `frontend/dist/HMS Setup 1.0.0.exe`

---

## Step 4: Deploy to Workstations

### 4.1: On Each Workstation

1. Copy `HMS Setup 1.0.0.exe`
2. Run installer
3. On first launch, configuration window appears
4. Enter database details:
   - Server IP: `192.168.1.100`
   - Port: `3306`
   - Database: `hospital_management_db`
   - Username: `hms_user`
   - Password: `your_password`
5. Click "Test Connection"
6. Click "Save & Continue"

### 4.2: Configuration Storage

Config saved at:
`C:\Users\<Username>\AppData\Roaming\hospital-management-system\config.json`

To reconfigure: Delete this file and restart app

---

## Step 5: Backup Strategy

### 5.1: Automated Backup Script

Create `backup.bat` on central server:
```batch
@echo off
set BACKUP_DIR=C:\HMS_Backups
set DATE=%date:~-4,4%%date:~-10,2%%date:~-7,2%
set FILENAME=hms_backup_%DATE%.sql

mkdir %BACKUP_DIR% 2>nul

"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" ^
  -u hms_user -pyour_password ^
  hospital_management_db > %BACKUP_DIR%\%FILENAME%

echo Backup completed: %FILENAME%
```

### 5.2: Schedule Daily Backup

Use Windows Task Scheduler:
- Trigger: Daily at 2:00 AM
- Action: Run `backup.bat`

---

## Troubleshooting

### Cannot Connect to Database

**Check:**
- MySQL service running
- Firewall allows port 3306
- Correct IP and credentials
- User has remote access (`'hms_user'@'%'`)

**Test:**
```cmd
ping 192.168.1.100
telnet 192.168.1.100 3306
```

### Slow Performance

- Use Gigabit Ethernet
- Add indexes to database
- Increase MySQL buffer pool

---

## Summary

This setup gives you:
- ✅ Centralized database on one server
- ✅ Standalone app on each workstation
- ✅ Easy configuration via UI
- ✅ Shared data across all machines
- ✅ Simple deployment and updates

**Best of both worlds!** 🎉
