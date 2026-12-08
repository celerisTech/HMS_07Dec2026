@echo off
echo Cleaning up old processes...
taskkill /F /IM node.exe 2>nul
taskkill /F /IM electron.exe 2>nul
timeout /t 2 /nobreak >nul

echo Cleaning build cache...
if exist .next rmdir /S /Q .next 2>nul

echo Starting development server...
npm run dev
