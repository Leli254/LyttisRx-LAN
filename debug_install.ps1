Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Pharmacy Tracker Install Debug Check" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# --- 1. Check install directory ---
Write-Host "[1] Checking install directory..." -ForegroundColor Yellow
$possibleDirs = @(
    "$env:ProgramFiles\PharmacyTracker",
    "${env:ProgramFiles(x86)}\PharmacyTracker",
    "$env:ProgramFiles\Pharmacy Tracker",
    "${env:ProgramFiles(x86)}\Pharmacy Tracker"
)
$foundDir = $false
foreach ($dir in $possibleDirs) {
    if (Test-Path $dir) {
        Write-Host "  FOUND: $dir" -ForegroundColor Green
        Get-ChildItem $dir | Format-Table Name, Length, LastWriteTime
        $foundDir = $true
    }
}
if (-not $foundDir) {
    Write-Host "  NOT FOUND in any expected location:" -ForegroundColor Red
    $possibleDirs | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
}

# --- 2. Check desktop shortcuts ---
Write-Host "[2] Checking Desktop shortcuts..." -ForegroundColor Yellow
$desktopPaths = @(
    "$env:USERPROFILE\Desktop\Pharmacy Tracker.lnk",
    "$env:PUBLIC\Desktop\Pharmacy Tracker.lnk"
)
$foundDesktop = $false
foreach ($lnk in $desktopPaths) {
    if (Test-Path $lnk) {
        Write-Host "  FOUND: $lnk" -ForegroundColor Green
        $sh = New-Object -ComObject WScript.Shell
        $shortcut = $sh.CreateShortcut($lnk)
        Write-Host "    -> Target: $($shortcut.TargetPath)" -ForegroundColor Gray
        $foundDesktop = $true
    }
}
if (-not $foundDesktop) {
    Write-Host "  NOT FOUND on Desktop" -ForegroundColor Red
    Write-Host "  Checked:" -ForegroundColor Red
    $desktopPaths | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
}

# --- 3. Check Start Menu ---
Write-Host ""
Write-Host "[3] Checking Start Menu shortcuts..." -ForegroundColor Yellow
$startMenuPaths = @(
    "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Pharmacy Tracker",
    "$env:ProgramData\Microsoft\Windows\Start Menu\Programs\Pharmacy Tracker"
)
$foundStartMenu = $false
foreach ($sm in $startMenuPaths) {
    if (Test-Path $sm) {
        Write-Host "  FOUND: $sm" -ForegroundColor Green
        Get-ChildItem $sm | Format-Table Name
        $foundStartMenu = $true
    }
}
if (-not $foundStartMenu) {
    Write-Host "  NOT FOUND in Start Menu" -ForegroundColor Red
    $startMenuPaths | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
}

# --- 4. Check registry uninstall entry ---
Write-Host ""
Write-Host "[4] Checking registry uninstall entry..." -ForegroundColor Yellow
$regPaths = @(
    "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PharmacyTracker",
    "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PharmacyTracker",
    "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\PharmacyTracker"
)
$foundReg = $false
foreach ($reg in $regPaths) {
    if (Test-Path $reg) {
        Write-Host "  FOUND: $reg" -ForegroundColor Green
        Get-ItemProperty $reg | Format-List DisplayName, DisplayVersion, Publisher, InstallLocation, UninstallString, DisplayIcon
        if ($reg -like "*HKCU*") {
            Write-Host "  WARNING: Entry is in HKCU not HKLM - installer did NOT run as admin!" -ForegroundColor Red
        }
        $foundReg = $true
    }
}
if (-not $foundReg) {
    Write-Host "  NOT FOUND in registry anywhere" -ForegroundColor Red
}

# --- 5. Check Inno Setup log ---
Write-Host ""
Write-Host "[5] Checking Inno Setup install log..." -ForegroundColor Yellow
$logs = Get-ChildItem "$env:TEMP\Setup Log*.txt" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending
if ($logs.Count -gt 0) {
    $latestLog = $logs[0]
    Write-Host "  Latest log: $($latestLog.FullName)" -ForegroundColor Green
    Write-Host "  --- Last 40 lines ---" -ForegroundColor Gray
    Get-Content $latestLog.FullName | Select-Object -Last 40 | ForEach-Object {
        if ($_ -match "error|fail|denied|cannot|not found" ) {
            Write-Host "  $_" -ForegroundColor Red
        } else {
            Write-Host "  $_" -ForegroundColor Gray
        }
    }
} else {
    Write-Host "  No Inno Setup log found in $env:TEMP" -ForegroundColor Red
    Write-Host "  Make sure SetupLogging=yes is set in installer.iss" -ForegroundColor Red
}

# --- 6. Check if running as admin ---
Write-Host ""
Write-Host "[6] Checking admin privileges of THIS script..." -ForegroundColor Yellow
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($isAdmin) {
    Write-Host "  Running as Administrator - registry checks are reliable" -ForegroundColor Green
} else {
    Write-Host "  NOT running as Administrator!" -ForegroundColor Red
    Write-Host "  Re-run this script as Admin for accurate registry results" -ForegroundColor Red
}

# --- 7. Search entire uninstall registry for any pharmacy entry ---
Write-Host ""
Write-Host "[7] Scanning full uninstall registry for any 'Pharmacy' entry..." -ForegroundColor Yellow
$allUninstall = @(
    "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall",
    "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall",
    "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall"
)
$foundAny = $false
foreach ($root in $allUninstall) {
    Get-ChildItem $root -ErrorAction SilentlyContinue | ForEach-Object {
        $props = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
        if ($props.DisplayName -like "*Pharmacy*") {
            Write-Host "  FOUND: $($props.DisplayName) at $($_.PSPath)" -ForegroundColor Green
            $props | Format-List DisplayName, DisplayVersion, InstallLocation, UninstallString
            $foundAny = $true
        }
    }
}
if (-not $foundAny) {
    Write-Host "  No 'Pharmacy' entry found anywhere in uninstall registry" -ForegroundColor Red
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Debug check complete." -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Read-Host "Press Enter to exit"