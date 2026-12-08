# Quick Start Guide - Hybrid Deployment

## 🎯 Goal
Deploy Hospital Management System on multiple workstations with centralized database.

---

## 📋 Prerequisites Checklist

- [ ] Windows machines on same LAN network
- [ ] One machine designated as central database server
- [ ] Static IP assigned to server (e.g., 192.168.1.100)
- [ ] Node.js 18+ installed on development machine
- [ ] MySQL 8.0+ installer downloaded

---

## Part 1: Central Database Server Setup (30 minutes)

### Step 1: Install MySQL on Server
```powershell
# Run MySQL installer
# Choose "Server only" installation
# Set root password: [YOUR_PASSWORD]
```

### Step 2: Configure MySQL
```sql
# Login to MySQL
mysql -u root -p

# Create database
CREATE DATABASE hospital_management_db;

# Create user with remote access
CREATE USER 'hms_user'@'%' IDENTIFIED BY 'HMS@2025#Secure';
GRANT ALL PRIVILEGES ON hospital_management_db.* TO 'hms_user'@'%';
FLUSH PRIVILEGES;
EXIT;
```

### Step 3: Enable Remote Connections
Edit: `C:\ProgramData\MySQL\MySQL Server 8.0\my.ini`
```ini
[mysqld]
bind-address = 0.0.0.0
max_connections = 200
```

### Step 4: Restart MySQL & Open Firewall
```powershell
# Restart MySQL
net stop MySQL80
net start MySQL80

# Open firewall port
netsh advfirewall firewall add rule name="MySQL" dir=in action=allow protocol=TCP localport=3306
```

### Step 5: Import Database Schema
```bash
# Copy hms_database_schema.sql to server
# Import schema
mysql -u hms_user -p hospital_management_db < hms_database_schema.sql
```

### Step 6: Verify Remote Access
From another machine:
```bash
# Test connectivity
ping 192.168.1.100

# Test MySQL connection
mysql -h 192.168.1.100 -u hms_user -p
```

✅ **Server Setup Complete!**

---

## Part 2: Project Development Setup (1 hour)

### Step 1: Create Project Structure
```bash
# Create project folder
mkdir hospital-management-system
cd hospital-management-system

# Create backend
mkdir backend
cd backend
npm init -y

# Install backend dependencies
npm install express mysql2 sequelize bcryptjs jsonwebtoken cors dotenv
npm install express-validator multer node-cron axios
npm install --save-dev nodemon

cd ..
```

### Step 2: Create Frontend
```bash
# Create React app
npx create-react-app frontend
cd frontend

# Install Electron
npm install --save-dev electron electron-builder concurrently wait-on cross-env electron-is-dev

# Install frontend dependencies
npm install @mui/material @emotion/react @emotion/styled
npm install react-router-dom axios
npm install @mui/icons-material date-fns
npm install react-to-print jspdf xlsx

# Install mysql2 for config UI
npm install mysql2
```

### Step 3: Move Backend into Frontend
```bash
# From project root
cd ..
mv backend frontend/backend
```

### Step 4: Create Configuration Files

**Create `frontend/public/config-window.html`**
(Copy from hybrid_deployment_guide.md)

**Create `frontend/public/electron.js`**
(Copy from hybrid_deployment_guide.md)

**Create `frontend/public/icon.ico`**
(256x256 icon for your app)

**Create `frontend/LICENSE.txt`**
```
Hospital Management System
Copyright (c) 2025 Your Hospital Name
Licensed for authorized use only.
```

### Step 5: Update package.json
Edit `frontend/package.json`:
```json
{
  "name": "hospital-management-system",
  "version": "1.0.0",
  "main": "public/electron.js",
  "homepage": "./",
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "electron-dev": "concurrently \"npm start\" \"wait-on http://localhost:3000 && electron .\"",
    "electron-build-win": "npm run build && electron-builder --win --x64"
  },
  "build": {
    "appId": "com.hospital.management.hms",
    "productName": "Hospital Management System",
    "files": [
      "build/**/*",
      "node_modules/**/*",
      "public/electron.js",
      "public/config-window.html",
      "package.json"
    ],
    "extraResources": [
      {
        "from": "backend",
        "to": "backend",
        "filter": ["**/*", "!node_modules/**/*"]
      }
    ],
    "win": {
      "target": "nsis",
      "icon": "public/icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "shortcutName": "HMS"
    }
  }
}
```

✅ **Project Setup Complete!**

---

## Part 3: Development (8-12 weeks)

Follow the detailed modules in `task.md`:
- Phase 5: Core Modules Development
- Phase 6: Advanced Features

Use these guides:
- **Implementation**: `hms_implementation_guide.md`
- **Database**: `hms_database_schema.md`
- **Workflows**: `hms_workflow_diagram.md`

---

## Part 4: Build Application (30 minutes)

### Step 1: Build
```bash
cd frontend

# Install all dependencies
npm install

# Build React app
npm run build

# Build Windows executable
npm run electron-build-win
```

### Step 2: Locate Installer
```
frontend/dist/HMS Setup 1.0.0.exe
```

✅ **Build Complete!**

---

## Part 5: Deploy to Workstations (15 min per machine)

### Step 1: Copy Installer
Copy `HMS Setup 1.0.0.exe` to each workstation via:
- USB drive
- Network share
- Email (if small enough)

### Step 2: Install on Each Machine
1. Run `HMS Setup 1.0.0.exe`
2. Follow installation wizard
3. Choose installation directory
4. Complete installation

### Step 3: Configure Database Connection
On first launch:
1. Configuration window appears
2. Enter details:
   - **Server IP**: `192.168.1.100`
   - **Port**: `3306`
   - **Database**: `hospital_management_db`
   - **Username**: `hms_user`
   - **Password**: `HMS@2025#Secure`
3. Click "Test Connection"
4. If successful, click "Save & Continue"
5. Application starts!

### Step 4: Verify Installation
- [ ] Application launches successfully
- [ ] Can login with admin credentials
- [ ] Can view/add patient records
- [ ] Data visible on other workstations

✅ **Deployment Complete!**

---

## Part 6: Setup Automated Backup (15 minutes)

### Step 1: Create Backup Script
On central server, create `C:\HMS_Backups\backup.bat`:
```batch
@echo off
set BACKUP_DIR=C:\HMS_Backups
set DATE=%date:~-4,4%%date:~-10,2%%date:~-7,2%
set TIME=%time:~0,2%%time:~3,2%
set FILENAME=hms_backup_%DATE%_%TIME%.sql

mkdir %BACKUP_DIR% 2>nul

"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" ^
  -u hms_user -pHMS@2025#Secure ^
  hospital_management_db > %BACKUP_DIR%\%FILENAME%

echo Backup completed: %FILENAME%

:: Delete backups older than 30 days
forfiles /p %BACKUP_DIR% /m *.sql /d -30 /c "cmd /c del @path"
```

### Step 2: Schedule Backup
1. Open Task Scheduler
2. Create Basic Task
3. Name: "HMS Daily Backup"
4. Trigger: Daily at 2:00 AM
5. Action: Start program
6. Program: `C:\HMS_Backups\backup.bat`
7. Finish

✅ **Backup Setup Complete!**

---

## 🎉 Final Checklist

- [ ] Central MySQL server running
- [ ] Database schema imported
- [ ] Remote access configured
- [ ] Application built successfully
- [ ] Installed on all workstations
- [ ] Database configured on each machine
- [ ] All machines can connect to database
- [ ] Automated backup scheduled
- [ ] Users trained

---

## 📞 Troubleshooting

### Cannot connect to database
```bash
# From workstation, test:
ping 192.168.1.100
telnet 192.168.1.100 3306

# On server, check:
netstat -an | findstr 3306
```

### Application won't start
- Check config file: `%APPDATA%\hospital-management-system\config.json`
- Delete config file to reconfigure
- Check backend logs in DevTools console

### Slow performance
- Use Gigabit Ethernet
- Add database indexes
- Increase MySQL buffer pool size

---

## 📚 Reference Documents

1. **task.md** - Complete development checklist
2. **hybrid_deployment_guide.md** - Detailed deployment guide
3. **hms_implementation_guide.md** - Full implementation details
4. **hms_database_schema.md** - Database structure
5. **hms_workflow_diagram.md** - System architecture

---

## ⏱️ Timeline Summary

| Phase | Duration |
|-------|----------|
| Server Setup | 30 minutes |
| Project Setup | 1 hour |
| Development | 8-12 weeks |
| Build | 30 minutes |
| Deploy (per machine) | 15 minutes |
| Backup Setup | 15 minutes |

**Total Development Time**: 8-12 weeks  
**Deployment Time**: ~2 hours for 5 machines

---

**You're all set! Start with Part 1 and follow the checklist.** 🚀
