@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
echo ========================================
echo 芝麻放大镜 Office 插件一键安装程序
echo ========================================
echo.

:: 检查管理员权限
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [错误] 需要管理员权限！
    echo 请右键点击此文件，选择"以管理员身份运行"
    echo.
    pause
    exit /b 1
)

echo [1/7] 正在检测 Word 版本...
:: 检测Office版本
set "OFFICE_VERSION="
for %%V in (16.0 15.0 14.0) do (
    reg query "HKCU\Software\Microsoft\Office\%%V\Word" >nul 2>&1
    if !errorLevel! equ 0 (
        set "OFFICE_VERSION=%%V"
        goto :version_found
    )
)

:version_found
if "%OFFICE_VERSION%"=="" (
    echo [错误] 未检测到 Microsoft Word！
    echo.
    echo 请确保已安装以下版本之一：
    echo - Office 2016 或更高版本
    echo - Office 365
    echo.
    pause
    exit /b 1
)

if "%OFFICE_VERSION%"=="14.0" (
    echo [警告] 检测到 Office 2010，此版本不支持！
    echo 请升级到 Office 2016 或更高版本
    pause
    exit /b 1
)

if "%OFFICE_VERSION%"=="15.0" (
    echo [警告] 检测到 Office 2013，支持有限
    set /p "continue=是否继续安装？(Y/N): "
    if /i not "!continue!"=="Y" exit /b 1
)

echo ✓ 检测到 Office 版本: %OFFICE_VERSION%

set "SHARED_FOLDER=%USERPROFILE%\Documents\Office插件\芝麻放大镜"
set "SOURCE_DIR=%~dp0"

echo [2/7] 正在创建安装目录...
if not exist "%SHARED_FOLDER%" mkdir "%SHARED_FOLDER%"
echo ✓ 目录已创建

echo [3/7] 正在复制插件文件...
xcopy /E /I /Y "%SOURCE_DIR%*" "%SHARED_FOLDER%\" >nul
echo ✓ 文件已复制

echo [4/7] 正在注册插件...
reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\WEF\Developer" /v "芝麻放大镜" /t REG_SZ /d "%SHARED_FOLDER%\manifest.xml" /f >nul 2>&1

:: 添加自动加载配置
set "MANIFEST_ID=51d7e134-fb87-40e4-ab87-504a1b58d010"
reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\WEF\Win32WebViewWebExtension\%MANIFEST_ID%" /v "ManifestPath" /t REG_SZ /d "%SHARED_FOLDER%\manifest.xml" /f >nul 2>&1
reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\WEF\Win32WebViewWebExtension\%MANIFEST_ID%" /v "State" /t REG_DWORD /d 1 /f >nul 2>&1
reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\WEF\Win32WebViewWebExtension\%MANIFEST_ID%" /v "Store" /t REG_SZ /d "Developer" /f >nul 2>&1
echo ✓ 插件已注册并配置自动加载

echo [5/7] 复制到 Wef 文件夹...
set "WEF_FOLDER=%LOCALAPPDATA%\Microsoft\Office\%OFFICE_VERSION%\Wef"
if not exist "%WEF_FOLDER%" mkdir "%WEF_FOLDER%"
copy /Y "%SHARED_FOLDER%\manifest.xml" "%WEF_FOLDER%\芝麻放大镜.xml" >nul 2>&1
echo ✓ 已复制到 Wef 文件夹

echo [6/7] 正在添加受信任目录...
reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\Word\Security\Trusted Locations" /f >nul 2>&1
echo Y | reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\Word\Security\Trusted Locations\Location100" /v "Path" /t REG_SZ /d "%SHARED_FOLDER%\" 2>nul
echo Y | reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\Word\Security\Trusted Locations\Location100" /v "AllowSubFolders" /t REG_DWORD /d 1 2>nul
echo Y | reg add "HKCU\Software\Microsoft\Office\%OFFICE_VERSION%\Word\Security\Trusted Locations\Location100" /v "Description" /t REG_SZ /d "芝麻放大镜插件目录" 2>nul
echo ✓ 受信任目录已配置

echo [7/8] 清除 Office 缓存...
del /F /Q "%LOCALAPPDATA%\Microsoft\Office\%OFFICE_VERSION%\Wef\*" >nul 2>&1
echo ✓ 缓存已清除

echo [8/8] 正在关闭并重启Word...
taskkill /F /IM WINWORD.EXE >nul 2>&1
timeout /t 2 /nobreak >nul

set "WORD_FOUND="
for %%P in (
    "C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE"
    "C:\Program Files (x86)\Microsoft Office\root\Office16\WINWORD.EXE"
) do (
    if exist %%P (
        start "" %%P
        set "WORD_FOUND=1"
        goto :word_started
    )
)

:word_started
echo.
echo ========================================
echo ✓ 安装完成！
echo ========================================
echo.
echo 【重要】首次使用需要手动添加一次：
echo 1. 在 Word 中点击：插入 → 我的加载项
echo 2. 选择【开发人员加载项】标签
echo 3. 找到【芝麻放大镜】并点击【添加】
echo.
echo 添加后：
echo - 任务窗格会在右侧打开
echo - 开始选项卡会出现【芝麻放大镜】按钮
echo - 以后重启 Word 按钮会自动保留
echo.
echo ========================================
echo ========================================
echo.
echo 【重要】如何启用插件：
echo 1. Word已自动启动
echo 2. 点击："插入" -^> "我的加载项"
echo 3. 找到"芝麻放大镜"点击"添加"
echo.
pause
