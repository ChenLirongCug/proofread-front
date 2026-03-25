@echo off
chcp 65001 >nul
title ProofRead - 环境诊断

echo.
echo ========================================
echo   ProofRead 环境诊断工具
echo ========================================
echo.

REM 确保在当前 BAT 文件所在目录运行
cd /d "%~dp0"

powershell -ExecutionPolicy Bypass -File "%~dp0diagnose-environment.ps1"
