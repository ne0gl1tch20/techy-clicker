#define AppName "Techy Clicker Debug"
#ifndef AppVersion
  #define AppVersion "0.3.0"
#endif
#define AppPublisher "Techy Clicker"
#define AppExeName "techy-clicker-debug.exe"
#ifndef OutputBaseFilename
  #define OutputBaseFilename "Techy Clicker Debug Setup"
#endif

[Setup]
AppId={{A1C4B9A2-3D71-4F39-9B18-123456789001}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={autopf}\Techy Clicker Debug
DefaultGroupName={#AppName}
OutputDir=..\dist-windows
OutputBaseFilename={#OutputBaseFilename}
ArchitecturesInstallIn64BitMode=x64
ArchitecturesAllowed=x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\{#AppExeName}

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Files]
Source: "..\src-tauri\target\release\techy-clicker-debug.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"; AppUserModelID: "TechyClicker.Debug"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon; AppUserModelID: "TechyClicker.Debug"

[Run]
Filename: "{app}\{#AppExeName}"; Description: "Launch {#AppName}"; Flags: postinstall nowait skipifsilent
