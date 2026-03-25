@echo off
chcp 65001 >nul
echo ========================================
echo ProofRead 安装测试流程
echo ========================================
echo.
echo 此脚本将引导你完成以下测试:
echo  1. 卸载旧版本
echo  2. 安装新版本
echo  3. 监控Word加载过程
echo  4. 验证ProofRead是否正确加载
echo.
pause
echo.

echo [步骤 1/4] 清理旧安装...
echo.
powershell -Command "Stop-Process -Name WINWORD -Force -ErrorAction SilentlyContinue"
timeout /t 2 >nul
powershell -Command "Remove-Item 'HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}' -Recurse -Force -ErrorAction SilentlyContinue"
powershell -Command "Remove-Item '%LOCALAPPDATA%\Microsoft\Office\16.0\Wef' -Recurse -Force -ErrorAction SilentlyContinue"
powershell -Command "Remove-Item '%USERPROFILE%\Documents\Office-Addins\ProofRead' -Recurse -Force -ErrorAction SilentlyContinue"
echo 清理完成!
echo.

echo [步骤 2/4] 运行安装程序...
echo.
start /wait "" "%~dp0installer-output\ProofRead-Setup.exe"
echo 安装完成!
echo.
pause

echo [步骤 3/4] 启动Word加载监控...
echo.
powershell -ExecutionPolicy Bypass -File "%~dp0Monitor-WordPluginLoading.ps1"
echo.

echo ========================================
echo 测试完成!
echo ========================================
pause
