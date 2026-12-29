@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24.15 or newer 24.x from https://nodejs.org/
  pause
  exit /b 1
)
echo First run database\EduSync-Workbench.sql in MySQL Workbench.
echo Use the same server and port here. See START-HERE.txt for details.
if not exist node_modules\mysql2\package.json (
  call npm ci
  if errorlevel 1 goto failed
)
if not exist .env (
  node scripts/setup.js
  if errorlevel 1 goto failed
)
node scripts/doctor.js
if errorlevel 1 goto failed
node server/index.js
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check START-HERE.txt and verify that MySQL Server is running.
pause
exit /b 1
