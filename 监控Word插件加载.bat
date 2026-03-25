@echo off
chcp 65001 >nul
echo ========================================
echo Word插件加载监控器
echo ========================================
echo.
echo 请将桌面上要打开的Word文件拖到此窗口，然后按回车
echo.
set /p WORDFILE="Word文件路径: "

if not exist %WORDFILE% (
    echo.
    echo 错误：文件不存在！
    pause
    exit /b
)

echo.
echo 正在启动监控程序...
powershell -ExecutionPolicy Bypass -File "%~dp0Monitor-WordPluginLoading.ps1" -WordFilePath %WORDFILE%

pause
