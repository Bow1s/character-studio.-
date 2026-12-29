@echo off
setlocal
cd /d "%~dp0"
echo.
echo CHARACTER STUDIO 3.0 - Windows build
echo ====================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
echo.
echo Installing required packages. Internet connection is required...
call npm install
if errorlevel 1 goto failed
echo.
echo Building portable EXE and Windows installer...
call npm run dist:all
if errorlevel 1 goto failed
echo.
echo Build complete. Open the release folder.
explorer "%~dp0release"
pause
exit /b 0
:failed
echo.
echo Build failed. Read the error messages above.
pause
exit /b 1
