@echo off
chcp 65001 >nul
title ProofRead - 开发环境安装

echo.
echo ========================================
echo   ProofRead 开发环境安装向导
echo ========================================
echo.
echo 正在启动安装程序...
echo.

REM 确保在当前 BAT 文件所在目录运行
cd /d "%~dp0"

powershell -ExecutionPolicy Bypass -File "%~dp0quick-install.ps1"

if errorlevel 1 (
    echo.
    echo 安装失败，请查看上述错误信息
    pause
    exit /b 1
)

pause
