@echo off
chcp 65001 >nul
echo ========================================
echo 启用Word开发者模式加载ProofRead
echo ========================================
echo.
echo 你的Office版本的加载项管理器中没有"Office加载项"选项
echo 我们将使用开发者模式来加载Web Add-in
echo.
pause

echo.
echo [步骤1] 配置开发者模式...
echo.

REM 启用开发者模式
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "UseDirectLoading" /t REG_DWORD /d 1 /f >nul 2>&1
if %errorlevel% equ 0 (
    echo ✓ 开发者模式已启用
) else (
    echo ✗ 无法启用开发者模式
)

REM 添加manifest路径到Developer目录
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "DeveloperManifestPath" /t REG_SZ /d "%USERPROFILE%\Documents\Office-Addins\ProofRead\manifest.xml" /f >nul 2>&1

echo.
echo [步骤2] 确保TrustedCatalogs配置...
echo.

reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v "Id" /t REG_SZ /d "{11111111-1111-1111-1111-111111111111}" /f >nul 2>&1
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v "Url" /t REG_SZ /d "%USERPROFILE%\Documents\Office-Addins\ProofRead" /f >nul 2>&1
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v "Flags" /t REG_DWORD /d 1 /f >nul 2>&1

echo ✓ TrustedCatalogs已配置

echo.
echo [步骤3] 清除Office缓存...
echo.

taskkill /f /im WINWORD.exe >nul 2>&1
timeout /t 2 >nul

rd /s /q "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" 2>nul
echo ✓ 缓存已清除

echo.
echo [步骤4] 启用"开发工具"选项卡...
echo.

reg add "HKCU\Software\Microsoft\Office\16.0\Word\Options" /v "DeveloperTools" /t REG_DWORD /d 1 /f >nul 2>&1
echo ✓ 开发工具选项卡已启用

echo.
echo ========================================
echo 配置完成！
echo ========================================
echo.
echo 现在请打开Word，你可以通过以下方式加载插件:
echo.
echo 方法1: 通过"插入"菜单
echo ----------------------------------------
echo   1. 打开Word
echo   2. 点击"插入"标签
echo   3. 找到"加载项"或"我的加载项"按钮
echo   4. 选择"ProofRead"
echo.
echo 方法2: 通过开发工具
echo ----------------------------------------  
echo   1. 打开Word
echo   2. 如果看到"开发工具"标签，点击它
echo   3. 点击"加载项"按钮
echo   4. 选择"ProofRead"
echo.
echo 方法3: 手动加载manifest
echo ----------------------------------------
echo   1. 打开Word
echo   2. 按 Alt+F11 打开VBA编辑器
echo   3. 关闭VBA编辑器
echo   4. 文件 → 选项 → 自定义功能区
echo   5. 右侧勾选"开发工具"
echo   6. 确定后，在"开发工具"标签中点击"加载项"
echo.
pause

echo.
echo 是否现在打开Word进行测试？(Y/N)
choice /c YN /n
if errorlevel 2 goto end
if errorlevel 1 (
    echo.
    echo 正在启动Word...
    start WINWORD.EXE
)

:end
echo.
echo 如果仍然无法加载，请查看 替代方案.txt
