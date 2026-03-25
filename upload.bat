@echo off
REM ProofRead - Windows 快速上传脚本
REM 用于将本地构建的文件上传到远程服务器

setlocal enabledelayedexpansion

chcp 65001 >nul 2>&1

echo.
echo ========================================
echo 芝麻放大镜 - 快速部署脚本
echo ========================================
echo.

REM 变量定义
set "SERVER_USER=root"
set "SERVER_HOST=123.56.67.218"
set "REMOTE_PATH=/var/www/proofread-frontend"
set "LOCAL_PATH=dist"

echo 服务器配置：
echo   用户: %SERVER_USER%
echo   主机: %SERVER_HOST%
echo   远程路径: %REMOTE_PATH%
echo   本地路径: %LOCAL_PATH%
echo.

REM 检查本地dist目录是否存在
if not exist "%LOCAL_PATH%" (
    echo ❌ 错误：本地构建目录不存在！
    echo 请先运行: npm run build
    pause
    exit /b 1
)

echo 正在上传文件到远程服务器...
echo 这可能需要几分钟，请耐心等待...
echo.

REM 上传文件
scp -r "%LOCAL_PATH%\*" "%SERVER_USER%@%SERVER_HOST%:%REMOTE_PATH%/"

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ 上传成功！
    echo.
    echo 后续步骤：
    echo 1. 登录远程服务器确认文件已上传
    echo 2. 验证 Nginx 配置指向正确路径
    echo 3. 测试访问 https://www.md-yk.com:4443/taskpane.html
) else (
    echo.
    echo ❌ 上传失败！
    echo 可能原因：
    echo - SSH 密钥未配置
    echo - 网络连接问题
    echo - 远程服务器无法访问
    echo.
    echo 提示：
    echo 如果未配置 SSH，请参考以下步骤：
    echo 1. 确保已安装 OpenSSH（Windows 10/11 已内置）
    echo 2. 配置 SSH 密钥或输入服务器密码
    echo.
)

pause
