@echo off
cd /d "%~dp0"
node -e "require('node:sqlite')" >nul 2>&1
if errorlevel 1 (
 echo Can cai Node.js 24 hoac moi hon.
 pause
 exit /b 1
)
start "" /b powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process http://127.0.0.1:3080"
node server.js
pause
