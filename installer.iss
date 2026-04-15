[Setup]
AppName=LyttisRx
AppVersion={#VERSION}
AppPublisher=lyttis
AppPublisherURL=https://lyttis.com
AppSupportURL=https://lyttis.com
AppUpdatesURL=https://github.com/Leli254/Pharmacy-Tracker-Desktop
DefaultDirName={autopf}\LyttisRx
DefaultGroupName=LyttisRx
OutputDir=.
OutputBaseFilename=LyttisRx-Installer-v{#VERSION}
SetupIconFile=icon.ico
Compression=lzma
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
ArchitecturesInstallIn64BitMode=x64compatible

; Enable setup logging - log file will be at %TEMP%\Setup Log <date>.txt
SetupLogging=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[Files]
Source: "dist\PharmacyTracker\PharmacyTracker.exe"; DestDir: "{app}"; DestName: "LyttisRx.exe"; Flags: ignoreversion

[Icons]
Name: "{group}\LyttisRx"; Filename: "{app}\LyttisRx.exe"
Name: "{group}\Uninstall LyttisRx"; Filename: "{uninstallexe}"
Name: "{autodesktop}\LyttisRx"; Filename: "{app}\LyttisRx.exe"; Tasks: desktopicon

[Registry]
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: string; ValueName: "DisplayName"; ValueData: "LyttisRx"; Flags: createvalueifdoesntexist
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: string; ValueName: "DisplayVersion"; ValueData: "{#VERSION}"; Flags: createvalueifdoesntexist
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: string; ValueName: "Publisher"; ValueData: "Leli"; Flags: createvalueifdoesntexist
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: string; ValueName: "DisplayIcon"; ValueData: "{app}\LyttisRx.exe"; Flags: createvalueifdoesntexist
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: string; ValueName: "UninstallString"; ValueData: "{uninstallexe}"; Flags: createvalueifdoesntexist
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: string; ValueName: "URLInfoAbout"; ValueData: "https://github.com/Leli254/Pharmacy-Tracker-Desktop"; Flags: createvalueifdoesntexist
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: dword; ValueName: "NoModify"; ValueData: "1"; Flags: createvalueifdoesntexist
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyttisRx"; ValueType: dword; ValueName: "NoRepair"; ValueData: "1"; Flags: createvalueifdoesntexist

[Run]
Filename: "{app}\LyttisRx.exe"; Description: "{cm:LaunchProgram,LyttisRx}"; Flags: nowait postinstall skipifsilent