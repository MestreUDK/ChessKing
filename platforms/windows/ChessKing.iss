; Installer for the tested portable distribution. Persistent tournament data lives
; outside {app}; no uninstall cleanup may target it.
#ifndef AppVersion
  #error AppVersion required
#endif
#ifndef PortableDir
  #error PortableDir required
#endif
#ifndef OutputDir
  #error OutputDir required
#endif
[Setup]
AppId={{7E6EABC0-29A7-4C71-9674-7C8DD4B93F02}
AppName=ChessKing
AppVersion={#AppVersion}
AppVerName=ChessKing {#AppVersion}
AppPublisher=Prof. Vinicius de Moraes
AppPublisherURL=https://github.com/MestreUDK/ChessKing
AppSupportURL=https://github.com/MestreUDK/ChessKing/issues
DefaultDirName={localappdata}\Programs\ChessKing
DefaultGroupName=ChessKing
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir={#OutputDir}
OutputBaseFilename=ChessKing-v{#AppVersion}-Setup-x64
SetupIconFile=chessking.ico
UninstallDisplayIcon={app}\ChessKing.exe
VersionInfoVersion={#AppVersion}.0
VersionInfoProductName=ChessKing
VersionInfoDescription=Instalador do ChessKing
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
AllowNoIcons=yes
UsePreviousAppDir=yes
; The installer's own uninstaller handles only the program files it installs.
[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"
[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
[Files]
Source: "{#PortableDir}\*"; DestDir: "{app}"; Excludes: "ChessKing-Host.exe,data\*,desktop-smoke-*"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "chessking-installed.flag"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{autoprograms}\ChessKing"; Filename: "{app}\ChessKing.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\ChessKing"; Filename: "{app}\ChessKing.exe"; WorkingDir: "{app}"; Tasks: desktopicon
[Run]
Filename: "{app}\ChessKing.exe"; Description: "{cm:LaunchProgram,ChessKing}"; Flags: nowait postinstall skipifsilent
