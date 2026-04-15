@echo off
setlocal EnableDelayedExpansion

pushd "%~dp0"

echo ========================================
echo   LyttisRx Windows Build + Installer
echo ========================================

REM 1. Ask for version
set /p VERSION="Enter version number (e.g., 1.0.34): "

if "%VERSION%"=="" (
    echo Error: Version cannot be empty.
    pause
    exit /b 1
)

REM 2. Kill any lingering processes that might lock files
echo Closing any active LyttisRx or Python processes...
taskkill /F /IM LyttisRx.exe /T >nul 2>&1
taskkill /F /IM PharmacyTracker.exe /T >nul 2>&1
taskkill /F /IM python.exe /T >nul 2>&1

echo.
echo Starting build for version %VERSION%...
echo.

REM 3. Check required files
if not exist "PharmacyTracker.spec" (
    echo ERROR: PharmacyTracker.spec not found in current directory.
    pause
    exit /b 1
)

if not exist "icon.ico" (
    echo WARNING: icon.ico not found - the app will use default icon.
    echo.
)

if not exist "installer.nsi" (
    echo ERROR: installer.nsi not found in current directory.
    pause
    exit /b 1
)

REM 4. Clean only Windows-specific output and temp build folder
if exist "dist\windows" (
    echo Cleaning dist\windows folder...
    rmdir /s /q "dist\windows"
)

if exist "dist\PharmacyTracker" (
    echo Cleaning previous Windows application bundle...
    rmdir /s /q "dist\PharmacyTracker"
)

if exist "build" (
    echo Cleaning temporary build folder...
    rmdir /s /q "build"
)

REM Give the OS a moment to finalize deletions
timeout /t 2 >nul

REM 5. Build the executable using PyInstaller
echo Building application folder with PyInstaller...
python -m PyInstaller --clean --noconfirm PharmacyTracker.spec

if errorlevel 1 (
    echo.
    echo ERROR: PyInstaller failed. Check the output above for details.
    pause
    exit /b 1
)

REM 6. Verify build output
if not exist "dist\PharmacyTracker\PharmacyTracker.exe" (
    echo ERROR: Build failed. dist\PharmacyTracker\PharmacyTracker.exe not found.
    pause
    exit /b 1
)

REM 7. Find NSIS compiler
set "MAKENSIS="
if exist "C:\Program Files (x86)\NSIS\makensis.exe" (
    set "MAKENSIS=C:\Program Files (x86)\NSIS\makensis.exe"
) else if exist "C:\Program Files\NSIS\makensis.exe" (
    set "MAKENSIS=C:\Program Files\NSIS\makensis.exe"
) else (
    where makensis >nul 2>&1
    if not errorlevel 1 (
        set "MAKENSIS=makensis"
    )
)

if "%MAKENSIS%"=="" (
    echo ERROR: NSIS not found.
    echo Download and install from: https://nsis.sourceforge.io/Download
    pause
    exit /b 1
)

echo NSIS found at: %MAKENSIS%

REM 8. Compile NSIS installer
echo.
echo Creating installer with NSIS...
"%MAKENSIS%" /DVERSION=%VERSION% /V2 installer.nsi

if errorlevel 1 (
    echo.
    echo ERROR: NSIS compilation failed. Check output above.
    pause
    exit /b 1
)

REM 9. Organize output into dist\windows\
if not exist "dist\windows" mkdir "dist\windows"

set "INSTALLER_SRC=%~dp0LyttisRx-Installer-v%VERSION%.exe"
set "INSTALLER_DST=%~dp0dist\windows\LyttisRx-Installer-v%VERSION%.exe"

if exist "%INSTALLER_SRC%" (
    echo Moving installer to dist\windows\...
    move /y "%INSTALLER_SRC%" "%INSTALLER_DST%" >nul
) else (
    echo ERROR: Installer not found at %INSTALLER_SRC%
    pause
    exit /b 1
)

REM 10. Copy installer to Desktop for easy access
echo Copying installer to Desktop...
copy /y "%INSTALLER_DST%" "%USERPROFILE%\Desktop\LyttisRx-Installer-v%VERSION%.exe" >nul

REM 11. Final success message
echo.
echo ========================================
echo BUILD + INSTALLER SUCCESSFUL!
echo.
echo Version: %VERSION%
echo.
echo Windows Installer Location:
echo   %USERPROFILE%\Desktop\LyttisRx-Installer-v%VERSION%.exe
echo ========================================

pause
popd
endlocal