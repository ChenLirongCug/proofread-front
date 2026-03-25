@echo off
echo ========================================
echo 启用Office Add-in Localhost访问权限
echo ========================================
echo.

echo 正在以管理员权限运行...
net session >nul 2>&1
if %errorLevel% == 0 (
    echo 已获得管理员权限
    goto :run
) else (
    echo 需要管理员权限，正在请求...
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

:run
echo.
echo 为Microsoft Edge WebView启用loopback...
CheckNetIsolation LoopbackExempt -a -n=Microsoft.Win32WebViewHost_cw5n1h2txyewy

echo.
echo 为Microsoft Edge添加loopback...
CheckNetIsolation LoopbackExempt -a -n=Microsoft.MicrosoftEdge_8wekyb3d8bbwe

echo.
echo 查看当前loopback豁免列表：
CheckNetIsolation LoopbackExempt -s

echo.
echo ========================================
echo 完成！请重新启动Word插件调试
echo ========================================
pause
