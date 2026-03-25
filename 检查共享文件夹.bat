@echo off
chcp 65001 >nul
echo ========================================
echo Word共享文件夹检查助手
echo ========================================
echo.

echo [检查1] 注册表状态
echo ----------------------------------------
reg query "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" >nul 2>&1
if %errorlevel% equ 0 (
    echo ✓ 注册表已配置
    reg query "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v Url
) else (
    echo ✗ 注册表未配置！
    echo.
    echo 是否现在修复？(Y/N)
    choice /c YN /n
    if errorlevel 2 goto skip_reg
    if errorlevel 1 call "%~dp0修复插件.bat"
)
:skip_reg

echo.
echo [检查2] 安装文件状态  
echo ----------------------------------------
if exist "%USERPROFILE%\Documents\Office-Addins\ProofRead\manifest.xml" (
    echo ✓ manifest.xml 存在
) else (
    echo ✗ manifest.xml 不存在
    goto install_missing
)

if exist "%USERPROFILE%\Documents\Office-Addins\ProofRead\taskpane.html" (
    echo ✓ taskpane.html 存在
) else (
    echo ✗ taskpane.html 不存在
    goto install_missing
)

if exist "%USERPROFILE%\Documents\Office-Addins\ProofRead\taskpane.js" (
    echo ✓ taskpane.js 存在
) else (
    echo ✗ taskpane.js 不存在  
    goto install_missing
)

echo.
echo [检查3] Word进程状态
echo ----------------------------------------
tasklist /fi "imagename eq WINWORD.EXE" 2>nul | find /i "WINWORD.EXE" >nul
if %errorlevel% equ 0 (
    echo ⚠ Word正在运行
    echo.
    echo 建议: 关闭Word后重新打开，确保插件已加载
    echo.
    echo 是否现在关闭Word？(Y/N)
    choice /c YN /n
    if errorlevel 2 goto skip_close
    if errorlevel 1 taskkill /f /im WINWORD.exe >nul 2>&1
    echo ✓ Word已关闭
) else (
    echo ✓ Word未运行
)
:skip_close

echo.
echo [检查4] Office缓存
echo ----------------------------------------
if exist "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" (
    echo ⚠ Office缓存存在
    echo 位置: %LOCALAPPDATA%\Microsoft\Office\16.0\Wef
    echo.
    echo 如果插件不显示，可以清除缓存
    echo 是否现在清除缓存？(Y/N)
    choice /c YN /n
    if errorlevel 2 goto skip_cache
    if errorlevel 1 (
        rd /s /q "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" 2>nul
        echo ✓ 缓存已清除
    )
) else (
    echo ✓ 无缓存（干净状态）
)
:skip_cache

echo.
echo ========================================
echo 手动检查步骤
echo ========================================
echo.
echo 现在请打开Word，按以下步骤检查:
echo.
echo 1. 打开Word（任意文档或空白文档）
echo.
echo 2. 点击 "文件" → "选项"
echo.
echo 3. 左侧选择 "加载项"
echo.
echo 4. **最底部**:
echo    - "管理:" 下拉菜单选择 "Office加载项"
echo    - 点击 "转到..." 按钮
echo.
echo 5. 在弹出窗口中点击 "共享文件夹" 标签
echo.
echo 6. 你应该看到 "ProofRead" 插件
echo.
echo ========================================
echo.
echo 你看到"共享文件夹"标签了吗？(Y/N)
choice /c YN /n
if errorlevel 2 goto no_tab
if errorlevel 1 goto has_tab

:has_tab
echo.
echo 太好了！请问里面有ProofRead吗？(Y/N)
choice /c YN /n  
if errorlevel 2 goto no_plugin
if errorlevel 1 goto success

:success
echo.
echo ========================================
echo ✓ 成功！
echo ========================================
echo.
echo ProofRead Web Add-in已正确安装和注册！
echo.
echo 请勾选ProofRead并点击确定，
echo 然后在Word的"开始"标签中找到ProofRead按钮。
echo.
goto end

:no_plugin
echo.
echo 有"共享文件夹"标签，但没有ProofRead插件。
echo.
echo 可能原因:
echo   - manifest.xml有语法错误
echo   - Office版本不支持
echo.
echo 正在生成诊断报告...
powershell -Command "& '%~dp0Monitor-WordAddins.ps1'"
goto end

:no_tab
echo.
echo 没有"共享文件夹"标签。
echo.
echo 可能原因:
echo   1. 打开的是"COM加载项"而不是"Office加载项"
echo      → 请确保底部选择的是"Office加载项"
echo.  
echo   2. Office版本太旧（需要2013及以上）
echo.
echo   3. 注册表配置问题
echo      → 运行 修复插件.bat
echo.
goto end

:install_missing
echo.
echo ✗ 安装文件不完整！
echo.
echo 请重新运行安装程序:
echo   %~dp0installer-output\ProofRead-Setup.exe
echo.
goto end

:end
echo.
pause
