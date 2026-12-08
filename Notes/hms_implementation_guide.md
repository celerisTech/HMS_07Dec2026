# Hospital Management System - Implementation Guide

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [Project Setup](#project-setup)
4. [Database Configuration](#database-configuration)
5. [Backend Development](#backend-development)
6. [Frontend Development](#frontend-development)
7. [Module Implementation](#module-implementation)
8. [Testing](#testing)
9. [Deployment](#deployment)

---

## Prerequisites

### Software Requirements
- **Node.js**: v18.x or higher
- **MySQL**: v8.0 or higher
- **npm**: v9.x or higher
- **Git**: Latest version

### System Requirements
- **OS**: Windows 10/11, Linux, or macOS
- **RAM**: Minimum 8GB
- **Storage**: 20GB free space
- **Network**: LAN connectivity

---

## Installation

### Step 1: Install Node.js
```bash
# Download from https://nodejs.org/
# Verify installation
node --version
npm --version
```

### Step 2: Install MySQL
```bash
# Download from https://dev.mysql.com/downloads/mysql/
# Verify installation
mysql --version
```

### Step 3: Install Git
```bash
# Download from https://git-scm.com/
# Verify installation
git --version
```

---

## Project Setup

### Step 1: Create Project Directory
```bash
mkdir hospital-management-system
cd hospital-management-system
```

### Step 2: Initialize Backend
```bash
# Create backend folder
mkdir backend
cd backend
npm init -y

# Install backend dependencies
npm install express mysql2 sequelize bcryptjs jsonwebtoken cors dotenv
npm install express-validator multer node-cron axios
npm install --save-dev nodemon
```

### Step 3: Initialize Frontend
```bash
# Go back to root
cd ..

# Create Electron + React app
npx create-react-app frontend
cd frontend

# Install Electron
npm install --save-dev electron electron-builder concurrently wait-on cross-env

# Install frontend dependencies
npm install @mui/material @emotion/react @emotion/styled
npm install react-router-dom axios
npm install @mui/icons-material date-fns
npm install react-to-print jspdf xlsx
```

---

## Database Configuration

### Step 1: Create Database
```sql
-- Login to MySQL
mysql -u root -p

-- Create database
CREATE DATABASE hospital_management_db;

-- Create user
CREATE USER 'hms_user'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON hospital_management_db.* TO 'hms_user'@'localhost';
FLUSH PRIVILEGES;
```

### Step 2: Database Schema
Create file: `backend/database/schema.sql`

```sql
-- Users Table
CREATE TABLE users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('Admin', 'Doctor', 'Nurse', 'Receptionist', 'Pharmacist', 'Lab Technician', 'Physiotherapist', 'Consultant') NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employees Table
CREATE TABLE employees (
    employee_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    name VARCHAR(100) NOT NULL,
    designation VARCHAR(50),
    department VARCHAR(50),
    mobile VARCHAR(15),
    email VARCHAR(100),
    joining_date DATE,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- Patients Table
CREATE TABLE patients (
    patient_id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    age INT,
    sex ENUM('Male', 'Female', 'Other'),
    height FLOAT,
    weight FLOAT,
    mobile VARCHAR(15),
    email VARCHAR(100),
    address TEXT,
    emergency_contact VARCHAR(15),
    insurance_details TEXT,
    photo_path VARCHAR(255),
    registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Medical History Table
CREATE TABLE medical_history (
    history_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    pre_diseases TEXT,
    regular_medicines TEXT,
    allergy_medicines TEXT,
    notes TEXT,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
);

-- OP Records Table
CREATE TABLE op_records (
    op_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    doctor_id INT,
    department VARCHAR(50),
    token_number INT,
    token_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('Waiting', 'In Progress', 'Completed') DEFAULT 'Waiting',
    diagnosis TEXT,
    prescription TEXT,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (doctor_id) REFERENCES employees(employee_id)
);

-- Rooms Table
CREATE TABLE rooms (
    room_id INT PRIMARY KEY AUTO_INCREMENT,
    room_number VARCHAR(20) UNIQUE,
    room_type ENUM('General', 'Semi-Private', 'Private', 'ICU', 'NICU'),
    rent_per_day DECIMAL(10,2),
    capacity INT,
    occupied_beds INT DEFAULT 0,
    status ENUM('Available', 'Occupied', 'Maintenance') DEFAULT 'Available'
);

-- IP Records Table
CREATE TABLE ip_records (
    ip_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    doctor_id INT,
    room_id INT,
    admission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    discharge_date TIMESTAMP NULL,
    status ENUM('Admitted', 'Discharged', 'Transferred') DEFAULT 'Admitted',
    discharge_summary TEXT,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (doctor_id) REFERENCES employees(employee_id),
    FOREIGN KEY (room_id) REFERENCES rooms(room_id)
);

-- IP Observations Table
CREATE TABLE ip_observations (
    observation_id INT PRIMARY KEY AUTO_INCREMENT,
    ip_id INT,
    observation_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    temperature FLOAT,
    bp_systolic INT,
    bp_diastolic INT,
    pulse INT,
    spo2 INT,
    notes TEXT,
    FOREIGN KEY (ip_id) REFERENCES ip_records(ip_id)
);

-- Inventory Table
CREATE TABLE inventory (
    item_id INT PRIMARY KEY AUTO_INCREMENT,
    item_name VARCHAR(100) NOT NULL,
    category ENUM('Medicine', 'Equipment', 'Consumables'),
    quantity INT DEFAULT 0,
    unit_price DECIMAL(10,2),
    supplier VARCHAR(100),
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Lab Tests Table
CREATE TABLE lab_tests (
    test_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    test_type VARCHAR(100),
    test_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('Pending', 'Completed', 'Verified') DEFAULT 'Pending',
    cost DECIMAL(10,2),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
);

-- Lab Results Table
CREATE TABLE lab_results (
    result_id INT PRIMARY KEY AUTO_INCREMENT,
    test_id INT,
    result_data TEXT,
    image_path VARCHAR(255),
    result_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verified_by INT,
    FOREIGN KEY (test_id) REFERENCES lab_tests(test_id),
    FOREIGN KEY (verified_by) REFERENCES employees(employee_id)
);

-- OP Billing Table
CREATE TABLE op_billing (
    bill_id INT PRIMARY KEY AUTO_INCREMENT,
    op_id INT,
    consultation_fee DECIMAL(10,2) DEFAULT 0,
    medicine_charges DECIMAL(10,2) DEFAULT 0,
    lab_charges DECIMAL(10,2) DEFAULT 0,
    other_charges DECIMAL(10,2) DEFAULT 0,
    discount DECIMAL(10,2) DEFAULT 0,
    cgst DECIMAL(10,2) DEFAULT 0,
    sgst DECIMAL(10,2) DEFAULT 0,
    grand_total DECIMAL(10,2),
    payment_mode ENUM('Cash', 'Card', 'UPI', 'Insurance', 'Credit'),
    bill_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (op_id) REFERENCES op_records(op_id)
);

-- IP Billing Table
CREATE TABLE ip_billing (
    bill_id INT PRIMARY KEY AUTO_INCREMENT,
    ip_id INT,
    room_charges DECIMAL(10,2) DEFAULT 0,
    medicine_charges DECIMAL(10,2) DEFAULT 0,
    lab_charges DECIMAL(10,2) DEFAULT 0,
    procedure_charges DECIMAL(10,2) DEFAULT 0,
    doctor_fee DECIMAL(10,2) DEFAULT 0,
    nursing_charges DECIMAL(10,2) DEFAULT 0,
    discount DECIMAL(10,2) DEFAULT 0,
    cgst DECIMAL(10,2) DEFAULT 0,
    sgst DECIMAL(10,2) DEFAULT 0,
    grand_total DECIMAL(10,2),
    payment_mode ENUM('Cash', 'Card', 'UPI', 'Insurance', 'Credit'),
    advance_paid DECIMAL(10,2) DEFAULT 0,
    bill_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ip_id) REFERENCES ip_records(ip_id)
);

-- SMS Logs Table
CREATE TABLE sms_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    mobile VARCHAR(15),
    message TEXT,
    status ENUM('Sent', 'Failed', 'Pending'),
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Step 3: Import Schema
```bash
mysql -u hms_user -p hospital_management_db < backend/database/schema.sql
```

---

## Backend Development

### Step 1: Project Structure
```
backend/
├── config/
│   └── database.js
├── controllers/
│   ├── authController.js
│   ├── patientController.js
│   ├── opController.js
│   ├── ipController.js
│   ├── billingController.js
│   ├── inventoryController.js
│   └── reportsController.js
├── middleware/
│   ├── auth.js
│   └── roleCheck.js
├── models/
│   └── index.js
├── routes/
│   ├── auth.js
│   ├── patients.js
│   ├── op.js
│   ├── ip.js
│   ├── billing.js
│   ├── inventory.js
│   └── reports.js
├── services/
│   ├── smsService.js
│   └── backupService.js
├── .env
└── server.js
```

### Step 2: Environment Configuration
Create `backend/.env`:
```env
PORT=5000
DB_HOST=localhost
DB_USER=hms_user
DB_PASSWORD=your_password
DB_NAME=hospital_management_db
JWT_SECRET=your_jwt_secret_key
SMS_API_KEY=your_sms_api_key
SMS_API_URL=https://sms-gateway-url.com
```

### Step 3: Database Connection
Create `backend/config/database.js`:
```javascript
const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    dialect: 'mysql',
    logging: false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  }
);

module.exports = sequelize;
```

### Step 4: Server Setup
Create `backend/server.js`:
```javascript
const express = require('express');
const cors = require('cors');
const sequelize = require('./config/database');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/patients', require('./routes/patients'));
app.use('/api/op', require('./routes/op'));
app.use('/api/ip', require('./routes/ip'));
app.use('/api/billing', require('./routes/billing'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/reports', require('./routes/reports'));

// Test database connection
sequelize.authenticate()
  .then(() => console.log('Database connected'))
  .catch(err => console.error('Database connection error:', err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

### Step 5: Authentication Middleware
Create `backend/middleware/auth.js`:
```javascript
const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
};
```

### Step 6: Role Check Middleware
Create `backend/middleware/roleCheck.js`:
```javascript
module.exports = (allowedRoles) => {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    next();
  };
};
```

---

## Frontend Development

### Step 1: Electron Configuration
Create `frontend/public/electron.js`:
```javascript
const { app, BrowserWindow } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 768,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.loadURL(
    isDev
      ? 'http://localhost:3000'
      : `file://${path.join(__dirname, '../build/index.html')}`
  );

  if (isDev) {
    win.webContents.openDevTools();
  }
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

### Step 2: Update package.json
Add to `frontend/package.json`:
```json
{
  "main": "public/electron.js",
  "homepage": "./",
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "electron": "electron .",
    "electron-dev": "concurrently \"npm start\" \"wait-on http://localhost:3000 && electron .\"",
    "electron-build": "npm run build && electron-builder"
  },
  "build": {
    "appId": "com.hospital.management",
    "files": [
      "build/**/*",
      "node_modules/**/*",
      "public/electron.js"
    ],
    "directories": {
      "buildResources": "public"
    }
  }
}
```

### Step 3: Project Structure
```
frontend/src/
├── components/
│   ├── Auth/
│   │   └── Login.jsx
│   ├── Dashboard/
│   │   └── Dashboard.jsx
│   ├── Patient/
│   │   ├── PatientRegistration.jsx
│   │   └── PatientList.jsx
│   ├── OP/
│   │   ├── TokenGeneration.jsx
│   │   └── TokenQueue.jsx
│   ├── IP/
│   │   ├── Admission.jsx
│   │   ├── Observations.jsx
│   │   └── Discharge.jsx
│   ├── Billing/
│   │   ├── OPBilling.jsx
│   │   └── IPBilling.jsx
│   ├── Inventory/
│   │   └── InventoryManagement.jsx
│   └── Reports/
│       └── ReportsModule.jsx
├── services/
│   └── api.js
├── context/
│   └── AuthContext.js
├── App.js
└── index.js
```

### Step 4: API Service
Create `frontend/src/services/api.js`:
```javascript
import axios from 'axios';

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

## Module Implementation

### 1. Authentication Module
- User login with JWT
- Role-based access control
- Session management

### 2. Patient Registration Module
- Complete patient details form
- Photo capture
- Medical history
- Patient ID generation

### 3. OP Token System
- Doctor availability check
- Token generation
- Queue management (FIFO/Priority)
- SMS notification
- Token display board

### 4. IP Admission Module
- Room assignment
- Daily observations (every 4 hours)
- Medicine administration
- Progress logging
- Discharge summary

### 5. Billing Module
- OP billing (consultation + medicine + lab)
- IP billing (room + procedures + medicine)
- GST calculation (CGST + SGST)
- Multiple payment modes
- Invoice generation

### 6. Inventory Module
- Stock management
- Medicine/equipment tracking
- Supplier management

### 7. Lab Module
- Test request
- Result entry
- Report generation
- Integration with patient records

### 8. Reports Module
- Daily collection
- Patient statistics
- Doctor-wise OP
- Department revenue
- Export to PDF/Excel

---

## Testing

### Step 1: Backend Testing
```bash
cd backend
npm test
```

### Step 2: Frontend Testing
```bash
cd frontend
npm test
```

### Step 3: Integration Testing
- Test all API endpoints
- Test role-based access
- Test data flow between modules

---

## Deployment

### Step 1: Build Frontend
```bash
cd frontend
npm run build
npm run electron-build
```

### Step 2: Setup Central Server
```bash
# Install PM2 for process management
npm install -g pm2

# Start backend server
cd backend
pm2 start server.js --name hms-backend

# Save PM2 configuration
pm2 save
pm2 startup
```

### Step 3: LAN Configuration
1. Configure static IP for server
2. Update API_BASE_URL in frontend to server IP
3. Install Electron app on all workstations
4. Configure MySQL to accept LAN connections

### Step 4: Building Windows Executable (.exe)

#### 4.1: Install electron-is-dev
```bash
cd frontend
npm install electron-is-dev
```

#### 4.2: Configure electron-builder
Update `frontend/package.json` with detailed build configuration:

```json
{
  "name": "hospital-management-system",
  "version": "1.0.0",
  "description": "Hospital Management System",
  "author": "Your Hospital Name",
  "main": "public/electron.js",
  "homepage": "./",
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "electron": "electron .",
    "electron-dev": "concurrently \"npm start\" \"wait-on http://localhost:3000 && electron .\"",
    "electron-build": "npm run build && electron-builder",
    "electron-build-win": "npm run build && electron-builder --win --x64",
    "electron-build-all": "npm run build && electron-builder -mwl"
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
    },
    "extraResources": [
      {
        "from": "public/assets",
        "to": "assets",
        "filter": ["**/*"]
      }
    ]
  }
}
```

#### 4.3: Create Application Icon
1. Create a 256x256 PNG icon for your application
2. Convert to .ico format using online tools or:
```bash
# Using ImageMagick (if installed)
magick convert icon.png -define icon:auto-resize=256,128,64,48,32,16 public/icon.ico
```
3. Place `icon.ico` in `frontend/public/` folder

#### 4.4: Create LICENSE.txt
Create `frontend/LICENSE.txt`:
```
Hospital Management System
Copyright (c) 2025 Your Hospital Name

This software is licensed for use by authorized personnel only.
```

#### 4.5: Update API Configuration for Production
Create `frontend/src/config.js`:
```javascript
const config = {
  // Change this to your server IP for production build
  API_BASE_URL: process.env.REACT_APP_API_URL || 'http://192.168.1.100:5000/api',
  APP_VERSION: '1.0.0'
};

export default config;
```

Update `frontend/src/services/api.js`:
```javascript
import axios from 'axios';
import config from '../config';

const api = axios.create({
  baseURL: config.API_BASE_URL,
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

#### 4.6: Build the Application
```bash
cd frontend

# Install dependencies if not already installed
npm install

# Build React application
npm run build

# Build Windows executable
npm run electron-build-win
```

This will create:
- `frontend/dist/Hospital Management System Setup 1.0.0.exe` - Installer
- `frontend/dist/win-unpacked/` - Unpacked application files

#### 4.7: Build Output Files
After successful build, you'll find in `frontend/dist/`:
- **HMS Setup 1.0.0.exe** - Main installer (distributable)
- **win-unpacked/** - Portable version (no installation needed)
- **builder-effective-config.yaml** - Build configuration used

#### 4.8: Create Portable Version (Optional)
To create a portable version without installer:

Update `package.json` build section:
```json
"win": {
  "target": [
    {
      "target": "portable",
      "arch": ["x64"]
    }
  ],
  "icon": "public/icon.ico"
}
```

Then run:
```bash
npm run electron-build-win
```

This creates `HMS 1.0.0.exe` - a single portable executable.

#### 4.9: Advanced Configuration - Auto Updates (Optional)

For auto-update functionality, add to `package.json`:
```json
"build": {
  "publish": {
    "provider": "generic",
    "url": "http://your-server-ip/updates/"
  }
}
```

Update `frontend/public/electron.js`:
```javascript
const { app, BrowserWindow, autoUpdater } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');

// Auto-update configuration
if (!isDev) {
  const server = 'http://your-server-ip/updates';
  const feed = `${server}/update/${process.platform}/${app.getVersion()}`;
  
  autoUpdater.setFeedURL({ url: feed });
  
  setInterval(() => {
    autoUpdater.checkForUpdates();
  }, 60000); // Check every minute
  
  autoUpdater.on('update-downloaded', (event, releaseNotes, releaseName) => {
    const dialogOpts = {
      type: 'info',
      buttons: ['Restart', 'Later'],
      title: 'Application Update',
      message: process.platform === 'win32' ? releaseNotes : releaseName,
      detail: 'A new version has been downloaded. Restart to apply updates.'
    };
    
    dialog.showMessageBox(dialogOpts).then((returnValue) => {
      if (returnValue.response === 0) autoUpdater.quitAndInstall();
    });
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 768,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.loadURL(
    isDev
      ? 'http://localhost:3000'
      : `file://${path.join(__dirname, '../build/index.html')}`
  );

  if (isDev) {
    win.webContents.openDevTools();
  }
  
  // Remove menu bar
  win.setMenuBarVisibility(false);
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

#### 4.10: Code Signing (For Production)

For trusted installation without Windows SmartScreen warnings:

1. **Purchase Code Signing Certificate** from:
   - DigiCert
   - Sectigo
   - GlobalSign

2. **Configure in package.json**:
```json
"win": {
  "certificateFile": "path/to/certificate.pfx",
  "certificatePassword": "your-certificate-password",
  "signingHashAlgorithms": ["sha256"],
  "sign": "./customSign.js"
}
```

3. **Without certificate** (for testing):
   - Users will see "Unknown Publisher" warning
   - Click "More info" → "Run anyway"

#### 4.11: Distribution Steps

**For LAN Distribution:**

1. **Copy installer to network share:**
```bash
# Create shared folder on server
mkdir \\SERVER-IP\HMS-Installer
copy "dist\HMS Setup 1.0.0.exe" \\SERVER-IP\HMS-Installer\
```

2. **Install on each workstation:**
   - Navigate to `\\SERVER-IP\HMS-Installer\`
   - Run `HMS Setup 1.0.0.exe`
   - Follow installation wizard
   - Application installs to `C:\Program Files\Hospital Management System\`

3. **Create installation script** (`install.bat`):
```batch
@echo off
echo Installing Hospital Management System...
\\SERVER-IP\HMS-Installer\HMS Setup 1.0.0.exe /S
echo Installation complete!
pause
```

**For USB Distribution:**
- Copy `HMS Setup 1.0.0.exe` to USB drive
- Distribute to all workstations
- Run installer on each machine

#### 4.12: Troubleshooting Build Issues

**Issue: Build fails with "Cannot find module 'electron-builder'"**
```bash
npm install --save-dev electron-builder
```

**Issue: Icon not showing**
- Ensure `icon.ico` is in `public/` folder
- Rebuild the application
- Clear Windows icon cache

**Issue: Application won't start**
- Check `homepage: "./"` in package.json
- Verify all paths are relative
- Check console for errors in DevTools

**Issue: "ENOENT: no such file or directory"**
```bash
# Clean and rebuild
rm -rf build dist node_modules
npm install
npm run electron-build-win
```

#### 4.13: Build Size Optimization

To reduce installer size:

1. **Remove dev dependencies from production:**
```json
"build": {
  "files": [
    "build/**/*",
    "public/electron.js",
    "!node_modules/**/{CHANGELOG.md,README.md,*.map}"
  ]
}
```

2. **Compress with UPX:**
```json
"win": {
  "target": "nsis",
  "compression": "maximum"
}
```

3. **Expected sizes:**
   - Installer: 80-150 MB
   - Installed: 200-300 MB

### Step 5: Database Backup Setup
Create `backend/services/backupService.js`:
```javascript
const cron = require('node-cron');
const { exec } = require('child_process');
const path = require('path');

// Daily backup at 2 AM
cron.schedule('0 2 * * *', () => {
  const date = new Date().toISOString().split('T')[0];
  const backupPath = path.join(__dirname, `../../backups/backup_${date}.sql`);
  
  const command = `mysqldump -u ${process.env.DB_USER} -p${process.env.DB_PASSWORD} ${process.env.DB_NAME} > ${backupPath}`;
  
  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error('Backup failed:', error);
    } else {
      console.log('Backup successful:', backupPath);
    }
  });
});
```

---

## Additional Configuration

### SMS Service Setup
Create `backend/services/smsService.js`:
```javascript
const axios = require('axios');

const sendSMS = async (mobile, message) => {
  try {
    const response = await axios.post(process.env.SMS_API_URL, {
      apiKey: process.env.SMS_API_KEY,
      mobile: mobile,
      message: message
    });
    
    return response.data;
  } catch (error) {
    console.error('SMS sending failed:', error);
    throw error;
  }
};

module.exports = { sendSMS };
```

---

## Maintenance

### Regular Tasks
1. Daily database backup verification
2. Weekly log cleanup
3. Monthly performance optimization
4. Quarterly security updates

### Monitoring
- Server uptime monitoring
- Database performance
- Disk space usage
- Network connectivity

---

## Support & Documentation
- User manual for each role
- Video tutorials for common tasks
- Troubleshooting guide
- Contact support information

---

**Implementation Timeline**: 8-12 weeks
**Team Size**: 3-4 developers
**Budget Estimate**: Based on team and infrastructure costs
