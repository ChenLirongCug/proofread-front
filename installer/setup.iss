; Inno Setup Script for ProofRead Word Add-in

#define MyAppName "芝麻放大镜"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "北京木铎书态信息服务有限责任公司"
#define MyAppURL "https://www.md-yk.com"
#define MyAppId "{{51D7E134-FB87-40E4-AB87-504A1B58D010}}"

[Setup]
AppId={#MyAppId}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}/support.html
AppUpdatesURL={#MyAppURL}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=芝麻放大镜安装程序_v{#MyAppVersion}
Compression=lzma2/max
SolidCompression=yes
MinVersion=6.1sp1
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
WizardStyle=modern
DisableWelcomePage=no
LicenseFile=..\LICENSE.txt
InfoBeforeFile=..\installer\readme-before-install.txt

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
; Manifest 文件（本地安装版本，使用 ~remoteAppUrl）
Source: "..\芝麻放大镜安装包\manifest-local.xml"; DestDir: "{userdocs}\Office-Addins\ProofRead"; DestName: "manifest.xml"; Flags: ignoreversion

; 所有插件文件
Source: "..\芝麻放大镜安装包\taskpane.html"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "..\芝麻放大镜安装包\taskpane.js"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "..\芝麻放大镜安装包\taskpane.js.LICENSE.txt"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "..\芝麻放大镜安装包\*.css"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "..\芝麻放大镜安装包\commands.html"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "..\芝麻放大镜安装包\commands.js"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "..\芝麻放大镜安装包\polyfill.js"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion

; 资源文件
Source: "..\芝麻放大镜安装包\assets\*"; DestDir: "{userdocs}\Office-Addins\ProofRead\assets"; Flags: ignoreversion recursesubdirs createallsubdirs

; 安装辅助脚本
Source: "..\installer\enable-developer-tab.vbs"; DestDir: "{tmp}"; Flags: deleteafterinstall
Source: "..\installer\open-word-addin.vbs"; DestDir: "{tmp}"; Flags: deleteafterinstall

[Run]
Filename: "wscript.exe"; Parameters: """{tmp}\enable-developer-tab.vbs"""; Description: "Enable Developer tab in Word"; Flags: runhidden
Filename: "wscript.exe"; Parameters: """{tmp}\open-word-addin.vbs"""; Description: "Open Word and show add-ins"; Flags: postinstall nowait skipifsilent

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{{{{11111111-1111-1111-1111-111111111111}}}}"; ValueType: string; ValueName: "Id"; ValueData: "{{11111111-1111-1111-1111-111111111111}}"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{{{{11111111-1111-1111-1111-111111111111}}}}"; ValueType: string; ValueName: "Url"; ValueData: "{userdocs}\Office-Addins\ProofRead"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{{{{11111111-1111-1111-1111-111111111111}}}}"; ValueType: dword; ValueName: "Flags"; ValueData: "1"; Flags: uninsdeletekey

Root: HKCU; Subkey: "Software\Microsoft\Office\15.0\WEF\TrustedCatalogs\{{{{11111111-1111-1111-1111-111111111111}}}}"; ValueType: string; ValueName: "Id"; ValueData: "{{11111111-1111-1111-1111-111111111111}}"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Microsoft\Office\15.0\WEF\TrustedCatalogs\{{{{11111111-1111-1111-1111-111111111111}}}}"; ValueType: string; ValueName: "Url"; ValueData: "{userdocs}\Office-Addins\ProofRead"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Microsoft\Office\15.0\WEF\TrustedCatalogs\{{{{11111111-1111-1111-1111-111111111111}}}}"; ValueType: dword; ValueName: "Flags"; ValueData: "1"; Flags: uninsdeletekey

; Enable Developer Tab in Word
Root: HKCU; Subkey: "Software\Microsoft\Office\16.0\Word\Options"; ValueType: dword; ValueName: "DontShowDeveloperTab"; ValueData: "0"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\Microsoft\Office\15.0\Word\Options"; ValueType: dword; ValueName: "DontShowDeveloperTab"; ValueData: "0"; Flags: uninsdeletevalue
