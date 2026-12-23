@echo off
rem Opens Plannie on this PC (no internet needed). Close this window to stop.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed: https://nodejs.org & pause & exit /b 1)
node tools\serve.mjs 5173
pause
