# 🏗️ Build Instructions - Hospital Management System

## Quick Build Guide

### Prerequisites Checklist

Before building, ensure you have:

- [ ] **Node.js** v18 or higher installed
- [ ] All dependencies installed (run `npm install` in root, backend, and frontend)
- [ ] **MySQL Database** created and accessible
- [ ] **.env** file configured (see below)

---

## 📋 Step-by-Step Build Process

### Step 1: Install All Dependencies

```bash
# 1. Install root dependencies
npm install

# 2. Install backend dependencies
cd backend
npm install
cd ..

# 3. Install frontend dependencies
cd frontend
npm install
cd ..
```

### Step 2: Configure Environment Variables

Create `.env` file in the **root directory**:

```env
# Database Configuration
DATABASE_URL=mysql://root:your_password@localhost:3306/hospital_management

# Frontend API URL (for centralized database, change to server IP)
NEXT_PUBLIC_API_URL=http://localhost:5000/api

# JWT Secret (change this!)
JWT_SECRET=your-super-secret-jwt-key-change-this

# Node Environment
NODE_ENV=production
```

**For Centralized Database:**
If your database is on another server (e.g., `192.168.1.100`), update:
```env
DATABASE_URL=mysql://root:password@192.168.1.100:3306/hospital_management
NEXT_PUBLIC_API_URL=http://192.168.1.100:5000/api
```

### Step 3: Build the Project

Choose one of these build options:

#### Option A: Portable Executable (Recommended) ⭐

Creates a single `.exe` file that can run from anywhere:

```bash
npm run package:portable
```

**Output:** `release/HMS-1.0.0-portable.exe`

#### Option B: Installer + Portable

Creates both installer and portable versions:

```bash
npm run package
```

**Output:**
- `release/HMS Setup 1.0.0.exe` (Installer)
- `release/HMS-1.0.0-portable.exe` (Portable)

#### Option C: Directory Build (For Testing)

Creates unpacked directory (faster for testing):

```bash
npm run package:dir
```

**Output:** `release/win-unpacked/` folder

---

## 📦 What Gets Built

The build process:

1. ✅ **Compiles Backend** - TypeScript → JavaScript (`backend/dist/`)
2. ✅ **Builds Frontend** - Next.js production build (`frontend/.next/`)
3. ✅ **Compiles Electron** - Main process TypeScript (`dist/electron/`)
4. ✅ **Packages Everything** - Creates `.exe` with all dependencies
5. ✅ **Copies .env** - Adds `.env.example` to output directory

---

## 📂 Output Location

After build completes, check the `release/` folder:

```
release/
├── HMS-1.0.0-portable.exe     ← Single portable executable
├── HMS Setup 1.0.0.exe        ← Installer (if using npm run package)
├── win-unpacked/               ← Unpacked directory (if using package:dir)
│   ├── HMS.exe
│   ├── .env                    ← Edit this for configuration
│   └── resources/
└── .env                        ← Configuration template
```

---

## 🚀 Using the Built Application

### For Portable Executable:

1. **Copy the `.exe` file** to any location
2. **Copy `.env` file** to the same folder as the `.exe`
3. **Edit `.env`** and set your database server URL:
   ```env
   NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP:5000/api
   DATABASE_URL=mysql://root:password@YOUR_SERVER_IP:3306/hospital_management
   ```
4. **Run the `.exe` file**

### For Installed Version:

1. Run `HMS Setup 1.0.0.exe` to install
2. Navigate to installation folder (usually `C:\Users\{User}\AppData\Local\Programs\HMS\`)
3. Edit `.env` file in that folder
4. Run from Start Menu or desktop shortcut

---

## 🔍 Available Build Commands

| Command | Description | Output |
|---------|-------------|--------|
| `npm run build` | Compile all code (no packaging) | `dist/`, `.next/` folders |
| `npm run package:portable` | Create portable `.exe` | `release/HMS-*-portable.exe` |
| `npm run package` | Create installer + portable | Both installer and portable |
| `npm run package:dir` | Create unpacked directory | `release/win-unpacked/` |

---

## ⚙️ Build Configuration

The build is configured in `package.json` under the `"build"` section:

- **App ID**: `com.celeris.hms`
- **Product Name**: `HMS`
- **Output Directory**: `release/`
- **Target Architecture**: x64 (64-bit)
- **Icon**: `build/icon.ico` (if exists)

---

## 🐛 Troubleshooting

### Build Fails with TypeScript Errors
```bash
# Clean and rebuild
npm run build:backend
npm run build:frontend
npm run build:electron
```

### Build Fails with Missing Dependencies
```bash
# Reinstall all dependencies
npm install
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### .exe File is Too Large
- This is normal! Electron apps bundle Node.js and all dependencies
- Typical size: 150-300 MB
- This is expected for a standalone executable

### Can't Find .env File After Build
- Check `release/` folder
- If missing, manually copy `.env.example` to `release/.env`
- Or run `node scripts/copy-env.js` manually after build

### Port Already in Use Error
If ports 3000 or 5000 are in use:
```powershell
# Windows - Kill process on port 3000
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Windows - Kill process on port 5000
netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

---

## ✅ Build Verification Checklist

After building, verify:

- [ ] `release/` folder exists
- [ ] `.exe` file is present
- [ ] `.env` file exists in release folder
- [ ] File size is reasonable (150-300 MB)
- [ ] Can run `.exe` file (if database is configured)

---

## 📝 Quick Reference

**Single Command Build:**
```bash
npm run package:portable
```

**Full Build Process:**
```bash
npm run build && npm run package:portable
```

**Test Build (Unpacked):**
```bash
npm run package:dir
# Then run: release/win-unpacked/HMS.exe
```

---

**That's it!** Your application is now packaged and ready to distribute! 🎉

