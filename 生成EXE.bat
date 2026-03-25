@echo off
chcp 65001 >nul
title 生成 EXE 安装程序

echo.
echo ========================================
echo   生成 ProofRead 安装 EXE
echo ========================================
echo.
echo 正在启动转换工具...
echo.

powershell -ExecutionPolicy Bypass -File "%~dp0build-exe.ps1"

pause
