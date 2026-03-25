@echo off
chcp 65001 >nul
echo ========================================
echo ProofRead 插件诊断与修复工具
echo ========================================
echo.

echo [步骤 1] 关闭所有 Word 进程...
taskkill /F /IM WINWORD.EXE >nul 2>&1
timeout /t 2 >nul
echo ✓ Word 进程已关闭
echo.

echo [步骤 2] 清除 Office 缓存...
rd /s /q "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" >nul 2>&1
echo ✓ 缓存已清除
echo.

echo [步骤 3] 验证插件文件...
if exist "%USERPROFILE%\Documents\Office-Addins\ProofRead\manifest.xml" (
    echo ✓ manifest.xml 存在
) else (
    echo ✗ manifest.xml 不存在，需要重新安装
    pause
    exit /b 1
)

if exist "%USERPROFILE%\Documents\Office-Addins\ProofRead\taskpane.html" (
    echo ✓ taskpane.html 存在
) else (
    echo ✗ taskpane.html 不存在
)
echo.

echo [步骤 4] 验证注册表...
reg query "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo ✓ 注册表配置正确
) else (
    echo ✗ 注册表未配置，正在修复...
    
    reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v Id /t REG_SZ /d "{11111111-1111-1111-1111-111111111111}" /f >nul
    reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v Url /t REG_SZ /d "%USERPROFILE%\Documents\Office-Addins\ProofRead" /f >nul
    reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v Flags /t REG_DWORD /d 1 /f >nul
    
    echo ✓ 注册表已修复
)

REM 启用开发者选项卡
reg add "HKCU\Software\Microsoft\Office\16.0\Word\Options" /v DontShowDeveloperTab /t REG_DWORD /d 0 /f >nul 2>&1

echo.
echo [步骤 5] 启动 Word...
start "" "WINWORD.EXE"
timeout /t 3 >nul
echo.
echo ========================================
echo 诊断完成！
echo ========================================
echo.
echo 请检查 Word 中的"开始"标签页
echo 应该能看到"芝麻放大镜"按钮
echo.
echo 如果还没有，请：
echo 1. 完全关闭 Word（所有窗口）
echo 2. 重新启动 Word
echo 3. 或者点击 Word 中的"文件→选项→加载项"查看
echo.
pause
