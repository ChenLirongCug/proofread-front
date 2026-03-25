; ProofRead Office Add-in 安装程序
; 使用 Inno Setup 6.0+ 编译

#define MyAppName "ProofRead - 芝麻放大镜"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "北京木铎书态信息服务有限责任公司"
#define MyAppURL "https://www.md-yk.com"
#define MyAppGUID "51d7e134-fb87-40e4-ab87-504a1b58d010"

[Setup]
; 基本信息
AppId={{{#MyAppGUID}}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}

; 安装路径
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes

; 权限
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=dialog

; 输出
OutputDir=installer-output
OutputBaseFilename=ProofRead-Setup
; SetupIconFile=assets\icon-80.ico  ; 需要转换为ICO格式，暂时使用默认图标
Compression=lzma
SolidCompression=yes

; 界面
WizardStyle=modern
DisableWelcomePage=no

; 卸载
; UninstallDisplayIcon={app}\assets\icon-80.ico  ; 需要转换为ICO格式，暂时使用默认图标

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
; Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"  ; 需要额外下载中文语言包

[Files]
; 只复制打包后的插件文件（生产环境，无需开发服务器）
; Manifest 文件（本地安装版本）
Source: "芝麻放大镜安装包\manifest-local.xml"; DestDir: "{userdocs}\Office-Addins\ProofRead"; DestName: "manifest.xml"; Flags: ignoreversion

; 所有插件文件
Source: "芝麻放大镜安装包\taskpane.html"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "芝麻放大镜安装包\taskpane.js"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "芝麻放大镜安装包\taskpane.js.LICENSE.txt"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "芝麻放大镜安装包\*.css"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "芝麻放大镜安装包\commands.html"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "芝麻放大镜安装包\commands.js"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion
Source: "芝麻放大镜安装包\polyfill.js"; DestDir: "{userdocs}\Office-Addins\ProofRead"; Flags: ignoreversion

; 资源文件
Source: "芝麻放大镜安装包\assets\*"; DestDir: "{userdocs}\Office-Addins\ProofRead\assets"; Flags: ignoreversion recursesubdirs createallsubdirs

[Code]
const
  WM_SETTINGCHANGE = $001A;
  SMTO_ABORTIFHUNG = $0002;

// Windows API 函数
function SendTextMessageTimeout(hWnd: Integer; Msg: Integer; wParam: Integer; lParam: PAnsiChar; 
  fuFlags: Integer; uTimeout: Integer; out lpdwResult: Cardinal): Integer; 
  external 'SendMessageTimeoutA@user32.dll stdcall';

procedure SendBroadcastMessage(Msg: Integer; wParam: Integer; lParam: String);
var
  dwResult: Cardinal;
begin
  SendTextMessageTimeout(HWND_BROADCAST, Msg, wParam, PAnsiChar(lParam), 
    SMTO_ABORTIFHUNG, 5000, dwResult);
end;

var
  OfficeVersion: String;
  InstallPage: TOutputProgressWizardPage;

// ========== Office 版本检测 ==========
function DetectOfficeVersion(): String;
var
  Version: String;
begin
  Result := '';
  
  // 方法1: 从 Word.Application\CurVer 读取
  if RegQueryStringValue(HKEY_CLASSES_ROOT, 'Word.Application\CurVer', '', Version) then
  begin
    if Pos('16', Version) > 0 then
      Result := '16.0'
    else if Pos('15', Version) > 0 then
      Result := '15.0'
    else if Pos('14', Version) > 0 then
      Result := '14.0';
  end;
  
  // 方法2: 检查 Office 安装目录（更可靠）
  if Result = '' then
  begin
    // Office 2016/2019/2021/365 (64位)
    if RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\Microsoft\Office\16.0\Word\InstallRoot') or
       RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\Microsoft\Office\ClickToRun\Configuration') or
       RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\Microsoft\Office\16.0\Common\InstallRoot') then
      Result := '16.0'
    // Office 2016/2019/2021/365 (32位在64位系统)
    else if RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\WOW6432Node\Microsoft\Office\16.0\Word\InstallRoot') or
            RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\WOW6432Node\Microsoft\Office\16.0\Common\InstallRoot') then
      Result := '16.0'
    // Office 2013
    else if RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\Microsoft\Office\15.0\Word\InstallRoot') or
            RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\WOW6432Node\Microsoft\Office\15.0\Word\InstallRoot') then
      Result := '15.0'
    // Office 2010
    else if RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\Microsoft\Office\14.0\Word\InstallRoot') or
            RegKeyExists(HKEY_LOCAL_MACHINE, 'SOFTWARE\WOW6432Node\Microsoft\Office\14.0\Word\InstallRoot') then
      Result := '14.0';
  end;
  
  // 方法3: 尝试从当前用户注册表读取
  if Result = '' then
  begin
    if RegKeyExists(HKEY_CURRENT_USER, 'Software\Microsoft\Office\16.0\Word') then
      Result := '16.0'
    else if RegKeyExists(HKEY_CURRENT_USER, 'Software\Microsoft\Office\15.0\Word') then
      Result := '15.0';
  end;
end;

// ========== 注册表配置（生产模式 - TrustedCatalogs）==========
procedure RegisterManifestToRegistry();
var
  ManifestDir: String;
  CatalogGUID: String;
  RegPath16, RegPath15: String;
begin
  // Manifest 文件所在目录
  ManifestDir := ExpandConstant('{userdocs}\Office-Addins\ProofRead');
  CatalogGUID := '{11111111-1111-1111-1111-111111111111}';
  
  // Office 2016/2019/2021/365
  RegPath16 := 'Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\' + CatalogGUID;
  RegWriteStringValue(HKEY_CURRENT_USER, RegPath16, 'Id', CatalogGUID);
  RegWriteStringValue(HKEY_CURRENT_USER, RegPath16, 'Url', ManifestDir);
  RegWriteDWordValue(HKEY_CURRENT_USER, RegPath16, 'Flags', 1);
  
  // 启用开发者选项卡
  RegWriteDWordValue(HKEY_CURRENT_USER, 'Software\Microsoft\Office\16.0\Word\Options', 'DontShowDeveloperTab', 0);
  
  // Office 2013 (15.0)
  RegPath15 := 'Software\Microsoft\Office\15.0\WEF\TrustedCatalogs\' + CatalogGUID;
  RegWriteStringValue(HKEY_CURRENT_USER, RegPath15, 'Id', CatalogGUID);
  RegWriteStringValue(HKEY_CURRENT_USER, RegPath15, 'Url', ManifestDir);
  RegWriteDWordValue(HKEY_CURRENT_USER, RegPath15, 'Flags', 1);
  
  RegWriteDWordValue(HKEY_CURRENT_USER, 'Software\Microsoft\Office\15.0\Word\Options', 'DontShowDeveloperTab', 0);
end;

// ========== 安装 npm 依赖 ==========
function InstallNpmDependencies(): Boolean;
var
  ResultCode: Integer;
  AppDir: String;
  NpmPath: String;
begin
  Result := False;
  AppDir := ExpandConstant('{app}');
  
  InstallPage.SetText('正在安装项目依赖...', '这可能需要几分钟');
  InstallPage.SetProgress(50, 100);
  
  // 尝试找到 npm 的完整路径
  NpmPath := '';
  
  // 检查常见的 Node.js 安装路径
  if FileExists(ExpandConstant('{pf}\nodejs\npm.cmd')) then
    NpmPath := ExpandConstant('{pf}\nodejs\npm.cmd')
  else if FileExists(ExpandConstant('{pf32}\nodejs\npm.cmd')) then
    NpmPath := ExpandConstant('{pf32}\nodejs\npm.cmd')
  else if FileExists(ExpandConstant('{localappdata}\Programs\nodejs\npm.cmd')) then
    NpmPath := ExpandConstant('{localappdata}\Programs\nodejs\npm.cmd');
  
  // 运行 npm install
  if NpmPath <> '' then
  begin
    // 使用完整路径执行
    if Exec('cmd.exe', '/c cd /d "' + AppDir + '" && "' + NpmPath + '" install --prefer-offline --no-audit', '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    begin
      Result := (ResultCode = 0);
    end;
  end
  else
  begin
    // 回退到直接调用 npm（假设在 PATH 中）
    if Exec('cmd.exe', '/c cd /d "' + AppDir + '" && npm install --prefer-offline --no-audit', '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    begin
      Result := (ResultCode = 0);
    end;
  end;
end;

// ========== 创建启动脚本 ==========
procedure CreateStartupScript();
var
  StartScript: String;
  Lines: TArrayOfString;
  ManifestFile: String;
begin
  StartScript := ExpandConstant('{app}\启动ProofRead.bat');
  
  // 确定要使用的 manifest 文件
  if FileExists(ExpandConstant('{app}\manifest-production.xml')) then
    ManifestFile := 'manifest-production.xml'
  else
    ManifestFile := 'manifest.xml';
  
  SetArrayLength(Lines, 31);
  Lines[0] := '@echo off';
  Lines[1] := 'chcp 65001 >nul';
  Lines[2] := 'echo ========================================';
  Lines[3] := 'echo   启动 ProofRead 开发服务器';
  Lines[4] := 'echo ========================================';
  Lines[5] := 'echo.';
  Lines[6] := '';
  Lines[7] := 'REM 确保在 BAT 文件所在目录运行';
  Lines[8] := 'cd /d "%~dp0"';
  Lines[9] := '';
  Lines[10] := 'REM 检查 node_modules 是否存在';
  Lines[11] := 'if not exist "node_modules\" (';
  Lines[12] := '    echo [1/2] 检测到依赖未安装，正在安装...';
  Lines[13] := '    echo.';
  Lines[14] := '    npm install --prefer-offline --no-audit';
  Lines[15] := '    if errorlevel 1 (';
  Lines[16] := '        echo.';
  Lines[17] := '        echo [错误] npm install 失败';
  Lines[18] := '        echo 请检查网络连接或手动运行: npm install';
  Lines[19] := '        pause';
  Lines[20] := '        exit /b 1';
  Lines[21] := '    )';
  Lines[22] := '    echo [1/2] 依赖安装完成';
  Lines[23] := '    echo.';
  Lines[24] := ')';
  Lines[25] := '';
  Lines[26] := 'echo [2/2] 启动开发服务器...';
  Lines[27] := 'echo.';
  Lines[28] := 'npx office-addin-debugging start ' + ManifestFile + ' desktop --app word';
  Lines[29] := '';
  Lines[30] := 'pause';
  
  SaveStringsToFile(StartScript, Lines, False);
end;

// ========== 初始化向导 ==========
procedure InitializeWizard();
begin
  InstallPage := CreateOutputProgressPage('安装进度', '正在安装 ProofRead...');
end;

// ========== 安装前检查（简化版 - 不需要 Node.js）==========
function NextButtonClick(CurPageID: Integer): Boolean;
var
  OfficeVer: String;
begin
  Result := True;
  
  if CurPageID = wpReady then
  begin
    // 检测 Office 版本
    InstallPage.SetText('正在检测 Office 版本...', '');
    InstallPage.SetProgress(0, 100);
    InstallPage.Show;
    
    try
      OfficeVer := DetectOfficeVersion();
      
      if OfficeVer = '' then
      begin
        MsgBox('未检测到 Microsoft Office。' + #13#10 + #13#10 +
               '请确保已安装以下版本之一：' + #13#10 +
               '• Office 365 / Microsoft 365' + #13#10 +
               '• Office 2021' + #13#10 +
               '• Office 2019' + #13#10 +
               '• Office 2016' + #13#10 +
               '• Office 2013' + #13#10 + #13#10 +
               '安装 Office 后，请重新运行此安装程序。', mbError, MB_OK);
        Result := False;
        Exit;
      end;
      
      InstallPage.SetText('检测到 Office 已安装', '');
      InstallPage.SetProgress(50, 100);
      
    finally
      InstallPage.Hide;
    end;
  end;
end;

// ========== 安装后配置 ==========
procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    InstallPage.Show;
    
    try
      // [2/5] 安装 npm 依赖
      InstallPage.SetText('[2/5] 安装项目依赖...', '');
      if not InstallNpmDependencies() then
      begin
        // npm install 失败，但继续安装
        InstallPage.SetText('[2/5] 依赖安装跳过（将在首次启动时自动安装）', '');
      end
      else
      begin
        InstallPage.SetText('[2/5] 依赖安装完成', '');
      end;
      
      InstallPage.SetProgress(70, 100);
      
      // [3/5] 注册 manifest 到注册表
      InstallPage.SetText('[3/5] 注册插件到 Office...', '');
      RegisterManifestToRegistry();
      
      InstallPage.SetProgress(85, 100);
      
      // [4/5] 创建启动脚本
      InstallPage.SetText('[4/5] 创建启动脚本...', '');
      CreateStartupScript();
      
      InstallPage.SetProgress(95, 100);
      
      // [5/5] 完成
      InstallPage.SetText('[5/5] 安装完成!', '');
      InstallPage.SetProgress(100, 100);
      
      Sleep(1000);
      
    finally
      InstallPage.Hide;
    end;
  end;
end;

// ========== 卸载注册表 ==========
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  CatalogGUID: String;
begin
  if CurUninstallStep = usPostUninstall then
  begin
    CatalogGUID := '{11111111-1111-1111-1111-111111111111}';
    
    // 删除注册表项 (Office 2016+)
    RegDeleteKeyIncludingSubkeys(HKEY_CURRENT_USER, 
      'Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\' + CatalogGUID);
    
    // 删除注册表项 (Office 2013)
    RegDeleteKeyIncludingSubkeys(HKEY_CURRENT_USER, 
      'Software\Microsoft\Office\15.0\WEF\TrustedCatalogs\' + CatalogGUID);
    
    // 删除插件文件目录
    DelTree(ExpandConstant('{userdocs}\Office-Addins\ProofRead'), True, True, True);
  end;
end;

[Icons]
; 不创建快捷方式（生产模式不需要）

[Tasks]
; 无额外任务

[Run]
; 不自动打开 Word，让用户手动启动
; Filename: "WINWORD.EXE"; Description: "打开 Word 以查看插件"; Flags: postinstall nowait skipifsilent

[UninstallDelete]
; 卸载时删除的文件
Type: filesandordirs; Name: "{userdocs}\Office-Addins\ProofRead"
