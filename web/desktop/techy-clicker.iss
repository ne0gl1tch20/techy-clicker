#define AppName "Techy Clicker"
#define AppVersion "0.3.0"
#define AppPublisher "Techy Clicker"
#define AppExeName "techy-clicker.exe"

[Setup]
AppId={{A1C4B9A2-3D71-4F39-9B18-TECHYCLICKER01}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={autopf}\Techy Clicker
DefaultGroupName={#AppName}
OutputDir=..\dist-windows
OutputBaseFilename=Techy Clicker Setup
ArchitecturesInstallIn64BitMode=x64
ArchitecturesAllowed=x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\{#AppExeName}

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Files]
Source: "..\src-tauri\target\release\techy-clicker.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "Launch {#AppName}"; Flags: postinstall nowait skipifsilent
