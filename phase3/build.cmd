@echo off
setlocal
cd /d "%~dp0"
where cargo >nul 2>nul
if errorlevel 1 (
 echo Install Rust MSVC, Microsoft C++ Build Tools and WebView2. See README.txt.
 pause
 exit /b 1
)
cargo build --release
if errorlevel 1 (
 echo Build failed. See messages above.
 pause
 exit /b 1
)
copy /Y "target\release\souka-desktop.exe" "Souka.exe"
if errorlevel 1 (
 echo Close the running app from the tray and try again.
 pause
 exit /b 1
)
echo Ready: Souka.exe
pause
