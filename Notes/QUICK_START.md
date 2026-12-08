# 🚀 Quick Start Guide - HMS

## Single Command to Run Everything

### Development Mode (All Services)

Run this **single command** from the project root:

```bash
npm run dev
```

or simply:

```bash
npm start
```

This will automatically start:
1. ✅ **Backend API** on `http://localhost:5000`
2. ✅ **Frontend** on `http://localhost:3000`
3. ✅ **Electron Desktop App** (waits for backend & frontend to be ready)

---

## 📋 What Happens When You Run `npm run dev`

1. **Backend starts first** - Express.js API server on port 5000
2. **Frontend starts** - Next.js development server on port 3000
3. **Electron waits** - Waits for both services to be healthy
4. **Electron launches** - Opens the desktop application window

All three services run in parallel with colored output:
- 🔵 **Backend** (blue)
- 🟢 **Frontend** (green)  
- 🟡 **Electron** (yellow)

---

## 🛑 Stopping the Application

Press `Ctrl + C` in the terminal to stop all services at once.

---

## 🔧 Individual Commands (Optional)

If you need to run services separately:

```bash
# Backend only
npm run dev:backend

# Frontend only
npm run dev:frontend

# Electron only (requires backend & frontend running)
npm run dev:electron
```

---

## 📝 Prerequisites

Make sure you have:

1. ✅ **Node.js** installed (v18+)
2. ✅ **All dependencies installed**:
   ```bash
   npm install
   cd backend && npm install && cd ..
   cd frontend && npm install && cd ..
   ```
3. ✅ **Database configured** - Create `.env` file in root with database URL

---

## 🗄️ Database Setup

Create `.env` file in the **root directory**:

```env
# Database Configuration
DATABASE_URL=mysql://root:password@localhost:3306/hospital_management

# Frontend API URL
NEXT_PUBLIC_API_URL=http://localhost:5000/api

# JWT Secret
JWT_SECRET=your-secret-key

# Node Environment
NODE_ENV=development
```

---

## ✅ Verify It's Working

After running `npm run dev`, you should see:

- ✅ Backend: `✓ Backend server running on http://localhost:5000`
- ✅ Frontend: `✓ Ready on http://localhost:3000`
- ✅ Electron: Desktop window opens automatically

---

## 🐛 Troubleshooting

### Port already in use?
```bash
# Kill processes on ports 3000 and 5000
# Windows PowerShell:
netstat -ano | findstr :3000
taskkill /PID <PID> /F

netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

### Dependencies not installed?
```bash
# Install all dependencies
npm install
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### Database connection error?
- Check MySQL is running
- Verify `.env` file has correct `DATABASE_URL`
- Ensure database exists: `CREATE DATABASE hospital_management;`

---

## 📦 Building for Production

```bash
# Build everything
npm run build

# Create portable .exe
npm run package:portable
```

---

**That's it!** Just run `npm run dev` and everything starts automatically! 🎉

