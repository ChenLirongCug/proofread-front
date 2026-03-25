@echo off
chcp 65001 >nul
title ProofRead - 启动开发调试

echo.
echo ========================================
echo   ProofRead 开发调试服务器
echo ========================================
echo.

REM 确保在当前 BAT 文件所在目录运行
cd /d "%~dp0"

powershell -ExecutionPolicy Bypass -File "%~dp0start-debug.ps1"

pause
