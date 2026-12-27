[Setup]
AppId=io.github.luckadev.blackwire
AppName=BLACKWIRE Rooms
AppVersion={#BuildVersion}
AppPublisher=Blackwire contributors
DefaultDirName={localappdata}\Programs\Blackwire
DefaultGroupName=BLACKWIRE Rooms
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\artifacts
OutputBaseFilename=Blackwire-Windows-x64
SetupIconFile=obj\mark.ico
UninstallDisplayIcon={app}\Blackwire.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
DisableProgramGroupPage=yes
CloseApplications=yes
RestartApplications=no

[Files]
Source: "bin\package\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\BLACKWIRE Rooms"; Filename: "{app}\Blackwire.exe"
