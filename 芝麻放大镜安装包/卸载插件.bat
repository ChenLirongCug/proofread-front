@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
echo ========================================
echo 芝麻放大镜 卸载程序
echo ========================================
echo.

taskkill /F /IM WINWORD.EXE >nul 2>&1

set "SHARED_FOLDER=%USERPROFILE%\Documents\Office插件\芝麻放大镜"

if exist "%SHARED_FOLDER%" (
    rd /s /q "%SHARED_FOLDER%"
    echo ✓ 已删除插件目录
)

for %%V in (16.0 15.0) do (
    reg delete "HKCU\Software\Microsoft\Office\%%V\WEF\Developer" /v "芝麻放大镜" /f >nul 2>&1
    reg delete "HKCU\Software\Microsoft\Office\%%V\Word\Security\Trusted Locations\Location100" /f >nul 2>&1
)

echo.
echo ✓ 卸载完成！
pause
