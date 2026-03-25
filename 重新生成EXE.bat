@echo off
chcp 65001 >nul
title 重新生成 EXE

echo.
echo ========================================
echo   重新生成安装开发环境.exe
echo ========================================
echo.

powershell -ExecutionPolicy Bypass -Command "Import-Module ps2exe; Invoke-ps2exe -InputFile 'quick-install.ps1' -OutputFile '安装开发环境.exe' -Title 'ProofRead 开发环境安装' -NoConsole:$false -Verbose; if (Test-Path '安装开发环境.exe') { Write-Host ''; Write-Host '✓ EXE 生成成功！' -ForegroundColor Green; $exe = Get-Item '安装开发环境.exe'; Write-Host '  大小: ' -NoNewline; Write-Host \"$([math]::Round($exe.Length / 1MB, 2)) MB\" -ForegroundColor Cyan } else { Write-Host '✗ 生成失败' -ForegroundColor Red }"

echo.
echo.
pause
