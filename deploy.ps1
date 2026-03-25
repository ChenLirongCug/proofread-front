# ProofRead - Production Deployment Script
# This script builds and deploys the frontend

param(
    [switch]$SkipBuild = $false,
    [switch]$SkipUpload = $false
)

Write-Host "======================================" -ForegroundColor Cyan
Write-Host "芝麻放大镜 Office 插件部署工具" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# 1. 构建生产版本
if (-not $SkipBuild) {
    Write-Host "[1/4] 正在构建生产版本..." -ForegroundColor Yellow
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "构建失败！" -ForegroundColor Red
        exit 1
    }
    Write-Host "✓ 构建完成" -ForegroundColor Green
    Write-Host ""
} else {
    Write-Host "[1/4] 跳过构建步骤" -ForegroundColor Gray
}

# 2. 复制生产环境 manifest
Write-Host "[2/4] 准备生产环境配置..." -ForegroundColor Yellow
Copy-Item -Path "manifest-production.xml" -Destination "dist\manifest.xml" -Force
Write-Host "✓ Manifest 文件已更新" -ForegroundColor Green
Write-Host ""

# 3. 上传到服务器
if (-not $SkipUpload) {
    Write-Host "[3/4] 上传文件到服务器..." -ForegroundColor Yellow
    
    # 检查 SSH 配置
    $serverUser = "root"
    $serverHost = "123.56.67.218"
    $remotePath = "/var/www/proofread-frontend"
    
    Write-Host "服务器: $serverUser@$serverHost" -ForegroundColor Cyan
    Write-Host "目标路径: $remotePath" -ForegroundColor Cyan
    
    # 使用 SCP 上传（需要配置 SSH 密钥或手动输入密码）
    Write-Host "上传 dist 目录到服务器..." -ForegroundColor Yellow
    scp -r dist/* "${serverUser}@${serverHost}:${remotePath}/"
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "上传失败！请检查 SSH 连接配置" -ForegroundColor Red
        Write-Host "提示：可以使用 -SkipUpload 参数跳过上传，手动传输文件" -ForegroundColor Yellow
        exit 1
    }
    
    Write-Host "✓ 文件上传完成" -ForegroundColor Green
    Write-Host ""
} else {
    Write-Host "[3/4] 跳过上传步骤" -ForegroundColor Gray
    Write-Host "请手动将 dist 目录上传到服务器 /var/www/proofread-frontend/" -ForegroundColor Yellow
    Write-Host ""
}

# 4. 配置 Nginx（提示）
Write-Host "[4/4] 服务器配置检查清单" -ForegroundColor Yellow
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host "□ 确保 Nginx 配置正确指向 /var/www/proofread-frontend/" -ForegroundColor White
Write-Host "□ 确保 SSL 证书有效（HTTPS 是必需的）" -ForegroundColor White
Write-Host "□ 确保后端服务运行正常（pm2 list）" -ForegroundColor White
Write-Host "□ 测试访问 https://www.md-yk.com:4443/taskpane.html" -ForegroundColor White
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host ""

# 5. 生成安装包
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "生成用户安装文件" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan

# 创建安装包目录
$installDir = "芝麻放大镜安装包"
if (Test-Path $installDir) {
    Remove-Item -Path $installDir -Recurse -Force
}
New-Item -ItemType Directory -Path $installDir | Out-Null

# 复制 manifest 文件
Copy-Item -Path "dist\manifest.xml" -Destination "$installDir\芝麻放大镜.xml"

# 创建安装说明
$readme = @"
# 芝麻放大镜 Office 插件安装指南

## 方法一：双击安装（推荐）

1. 双击 `安装芝麻放大镜.bat` 文件
2. 按照提示完成安装
3. 重启 Microsoft Word
4. 在 Word 的"开始"选项卡中找到"芝麻放大镜"按钮

## 方法二：手动安装

### Windows 用户

1. 打开文件资源管理器
2. 在地址栏输入：`%LOCALAPPDATA%\Microsoft\Office\16.0\Wef`
3. 如果没有该文件夹，请手动创建
4. 将 `芝麻放大镜.xml` 文件复制到该目录
5. 重启 Microsoft Word

### Mac 用户

1. 将 `芝麻放大镜.xml` 复制到：
   `~/Library/Containers/com.microsoft.Word/Data/Documents/wef`
2. 重启 Microsoft Word

## 卸载方法

从上述文件夹中删除 `芝麻放大镜.xml` 文件，然后重启 Word。

## 技术支持

联系人：陈丽蓉（网络空间技术学院）
微信：15001168567

北京木译书态信息服务有限责任公司
"@

Set-Content -Path "$installDir\安装说明.txt" -Value $readme -Encoding UTF8

# 创建安装批处理文件
$installBat = @"
@echo off
chcp 65001 >nul
echo ======================================
echo 芝麻放大镜 Office 插件 - 自动安装程序
echo ======================================
echo.

set "MANIFEST=%~dp0芝麻放大镜.xml"
set "WEF_DIR=%LOCALAPPDATA%\Microsoft\Office\16.0\Wef"

echo [1/3] 检查文件...
if not exist "%MANIFEST%" (
    echo 错误：找不到 芝麻放大镜.xml 文件
    pause
    exit /b 1
)
echo ✓ 清单文件已找到

echo.
echo [2/3] 创建安装目录...
if not exist "%WEF_DIR%" (
    mkdir "%WEF_DIR%"
    echo ✓ 目录已创建：%WEF_DIR%
) else (
    echo ✓ 目录已存在：%WEF_DIR%
)

echo.
echo [3/3] 复制文件...
copy /Y "%MANIFEST%" "%WEF_DIR%\芝麻放大镜.xml"
if errorlevel 1 (
    echo 错误：文件复制失败
    pause
    exit /b 1
)
echo ✓ 安装完成

echo.
echo ======================================
echo 安装成功！
echo ======================================
echo.
echo 请重启 Microsoft Word 以使用芝麻放大镜插件
echo 您将在 Word 的"开始"选项卡中看到插件按钮
echo.
pause
"@

Set-Content -Path "$installDir\安装芝麻放大镜.bat" -Value $installBat -Encoding Default

# 创建卸载批处理文件
$uninstallBat = @"
@echo off
chcp 65001 >nul
echo ======================================
echo 芝麻放大镜 - 卸载程序
echo ======================================
echo.

set "WEF_FILE=%LOCALAPPDATA%\Microsoft\Office\16.0\Wef\芝麻放大镜.xml"

if exist "%WEF_FILE%" (
    del "%WEF_FILE%"
    echo ✓ 已卸载芝麻放大镜插件
) else (
    echo 插件未安装或已被卸载
)

echo.
echo 请重启 Microsoft Word 以完成卸载
echo.
pause
"@

Set-Content -Path "$installDir\卸载芝麻放大镜.bat" -Value $uninstallBat -Encoding Default

Write-Host "✓ 安装包已生成：$installDir\" -ForegroundColor Green
Write-Host ""
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "部署完成！" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "下一步操作：" -ForegroundColor Yellow
Write-Host "1. 将 '$installDir' 文件夹分发给用户" -ForegroundColor White
Write-Host "2. 用户运行 '安装芝麻放大镜.bat' 即可完成安装" -ForegroundColor White
Write-Host ""
Write-Host "访问地址：https://www.md-yk.com:4443/taskpane.html" -ForegroundColor Cyan
Write-Host ""
