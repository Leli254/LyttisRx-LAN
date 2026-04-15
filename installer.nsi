; LyttisRx Windows Installer
; Uses Modern UI 2
; Optimized for OneDir (Folder-based) Build

!include "MUI2.nsh"

; General settings
Name "LyttisRx"
OutFile "LyttisRx-Installer-v${VERSION}.exe"
InstallDir "$PROGRAMFILES64\LyttisRx"
RequestExecutionLevel admin

; Branding / UI
BrandingText "LyttisRx v${VERSION} - https://github.com/Leli254/Pharmacy-Tracker-Desktop"
!define MUI_ABORTWARNING
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"

; Pages
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_WELCOME
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH

; Language
!insertmacro MUI_LANGUAGE "English"

; Main installation section
Section "MainSection" SEC01

  SetOutPath "$INSTDIR"
  
  ; IMPORTANT: Copy the entire contents of the PyInstaller 'dist\PharmacyTracker' folder
  File /r "dist\PharmacyTracker\*.*"

  ; Create desktop shortcut (Points to the exe inside the installation folder)
  CreateShortCut "$DESKTOP\LyttisRx.lnk" \
    "$INSTDIR\PharmacyTracker.exe" "" \
    "$INSTDIR\PharmacyTracker.exe" 0

  ; Create Start Menu folder + shortcuts
  CreateDirectory "$SMPROGRAMS\LyttisRx"
  CreateShortCut "$SMPROGRAMS\LyttisRx\LyttisRx.lnk" \
    "$INSTDIR\PharmacyTracker.exe" "" \
    "$INSTDIR\PharmacyTracker.exe" 0
  CreateShortCut "$SMPROGRAMS\LyttisRx\Uninstall.lnk" \
    "$INSTDIR\uninstall.exe"

  ; Create uninstaller
  WriteUninstaller "$INSTDIR\uninstall.exe"

  ; Register in Add/Remove Programs
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "DisplayName" "LyttisRx"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "UninstallString" "$INSTDIR\uninstall.exe"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "DisplayIcon" "$INSTDIR\PharmacyTracker.exe"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "Publisher" "Leli"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "URLInfoAbout" "https://github.com/Leli254/Pharmacy-Tracker-Desktop"
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "NoModify" 1
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx" \
    "NoRepair" 1

SectionEnd

; Uninstaller section
Section "Uninstall"

  ; Remove the entire directory and its contents
  RMDir /r "$INSTDIR"

  Delete "$DESKTOP\LyttisRx.lnk"
  Delete "$SMPROGRAMS\LyttisRx\LyttisRx.lnk"
  Delete "$SMPROGRAMS\LyttisRx\Uninstall.lnk"
  RMDir "$SMPROGRAMS\LyttisRx"

  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"

SectionEnd