@echo off
echo ========================================
echo   编译 ProofRead 安装程序
echo ========================================
echo.

REM 检查 Inno Setup 是否安装
set INNO_PATH=C:\Program Files (x86)\Inno Setup 6\ISCC.exe

if not exist "%INNO_PATH%" (
    echo 错误: 未找到 Inno Setup
    echo.
    echo 请先安装 Inno Setup 6.0+
    echo 下载地址: https://jrsoftware.org/isdl.php
    echo.
    pause
    exit /b 1
)

echo 找到 Inno Setup: %INNO_PATH%
echo.

REM 检查脚本文件
if not exist "ProofRead-Setup.iss" (
    echo 错误: 未找到 ProofRead-Setup.iss
    echo 请确保在正确的目录下运行此脚本
    echo.
    pause
    exit /b 1
)

echo 开始编译...
echo.

REM 编译安装程序
"%INNO_PATH%" "ProofRead-Setup.iss"

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo   编译成功！
    echo ========================================
    echo.
    echo 安装程序位置: installer-output\ProofRead-Setup.exe
    echo.
    
    REM 询问是否打开输出文件夹
    choice /M "是否打开输出文件夹?"
    if %ERRORLEVEL% EQU 1 (
        explorer installer-output
    )
) else (
    echo.
    echo ========================================
    echo   编译失败！
    echo ========================================
    echo.
    echo 请检查错误信息
)

pause
