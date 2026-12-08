# Hospital Management System - Build Guide

## 📦 Single .exe File Build with .env Configuration

This guide explains how to build the HMS application into a single portable `.exe` file with a configurable `.env` file for centralized database access.

## 🔧 Prerequisites

1. **Node.js** (v18 or higher)
2. **npm** or **yarn**
3. **MySQL Database** (on centralized server)

## 📝 Build Steps

### Step 1: Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install
cd ..

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### Step 2: Configure Database Connection

1. Create `.env` file in the root directory (copy from `.env.example`):

```env
# Frontend API URL
# Change this to point to your centralized database server
NEXT_PUBLIC_API_URL=http://192.168.1.100:5000/api

# Backend Database Configuration
DATABASE_URL=mysql://root:password@192.168.1.100:3306/hospital_management

# JWT Secret
JWT_SECRET=your-secret-key-change-this-in-production

# Node Environment
NODE_ENV=production
```

**Important**: Replace `192.168.1.100` with your centralized database server IP address.

### Step 3: Build the Application

```bash
# Build everything (backend + frontend + electron)
npm run package:portable
```

This will:
- Build the backend TypeScript code
- Build the frontend Next.js application
- Build the Electron main process
- Package everything into a single `.exe` file
- Copy `.env.example` as `.env` to the output directory

### Step 4: Output Location

After build, you'll find:

**Portable Executable:**
- `release/HMS-{version}-portable.exe` - Single portable executable

**Or Installed Version:**
- `release/win-unpacked/` - Unpacked folder with all files
  - Contains `HMS.exe`
  - Contains `.env` file (editable)

## 🚀 Using the Built Application

### Option 1: Portable Executable

1. Copy `HMS-{version}-portable.exe` to any location
2. Copy `.env.example` from `release/` folder and rename to `.env`
3. Edit `.env` file and set `NEXT_PUBLIC_API_URL` to your centralized server
4. Place `.env` in the same folder as the `.exe` file
5. Run the `.exe` file

### Option 2: Installed Version

1. Install using the `.exe` installer from `release/` folder
2. After installation, navigate to installation directory
3. Edit `.env` file in the installation directory
4. Change `NEXT_PUBLIC_API_URL` to point to your centralized server
5. Run the application from Start Menu or desktop shortcut

## 📋 Configuration After Build

### Editing .env File

1. Locate the `.env` file:
   - **Portable**: Same folder as `.exe` file
   - **Installed**: Installation directory (usually `C:\Users\{Username}\AppData\Local\Programs\HMS\`)

2. Open `.env` in Notepad or any text editor

3. Change `NEXT_PUBLIC_API_URL`:
   ```env
   # Example: Pointing to centralized server
   NEXT_PUBLIC_API_URL=http://192.168.1.100:5000/api
   ```

4. Save the file

5. Restart the application for changes to take effect

## 🗄️ Centralized Database Setup

### Server Requirements

1. **MySQL Database** running on server
2. **Backend API** accessible via network
3. **Firewall** configured to allow connections

### Backend Server Setup

On the centralized server, you need to:

1. Install Node.js and MySQL
2. Copy the `backend` folder
3. Configure database connection
4. Run the backend server:
   ```bash
   cd backend
   npm install
   npm run dev
   ```

### Network Configuration

- Ensure backend server is accessible at `http://SERVER_IP:5000`
- Update `.env` file on client machines:
  ```
  NEXT_PUBLIC_API_URL=http://SERVER_IP:5000/api
  ```

## 🔍 Build Scripts

Available build commands:

```bash
# Full build (NSIS installer + portable)
npm run package

# Portable executable only (recommended for distribution)
npm run package:portable

# Directory build (for testing)
npm run package:dir
```

## 📁 Project Structure After Build

```
release/
├── HMS-{version}-portable.exe  # Single portable executable
├── HMS Setup {version}.exe     # Installer
├── win-unpacked/               # Unpacked files
│   ├── HMS.exe
│   ├── .env                    # Configurable environment file
│   ├── resources/
│   │   ├── app/
│   │   │   ├── backend/
│   │   │   ├── frontend/
│   │   │   └── dist/
│   └── ...
└── .env.example                # Template file
```

## ⚠️ Important Notes

1. **First Time Setup**: After building, copy `.env.example` to `.env` in the output directory
2. **Database Connection**: Ensure centralized database server is running and accessible
3. **Network Access**: Client machines need network access to the database server
4. **Firewall**: Configure firewall rules to allow connections to backend server port (default: 5000)

## 🐛 Troubleshooting

### Application won't start
- Check if `.env` file exists in the same directory as `.exe`
- Verify `NEXT_PUBLIC_API_URL` is correct
- Check backend server is running

### Can't connect to database
- Verify database server IP address in `.env`
- Check network connectivity
- Ensure firewall allows connections
- Verify MySQL is running on the server

### Build errors
- Ensure all dependencies are installed
- Check Node.js version (requires v18+)
- Verify all paths in `package.json` are correct

## 📞 Support

For issues or questions, refer to the main README.md or project documentation.


