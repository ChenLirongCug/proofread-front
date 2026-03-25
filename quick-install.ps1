# ProofRead - Development Environment Quick Setup

# 确定项目路径（支持 EXE 运行）
$projectPath = $PSScriptRoot
if (-not $projectPath -or -not (Test-Path "$projectPath\package.json")) {
    # EXE 运行时 PSScriptRoot 可能为空或指向临时目录
    # 使用当前工作目录
    $projectPath = Get-Location
    if (-not (Test-Path "$projectPath\package.json")) {
        Write-Host "错误: 未找到项目目录" -ForegroundColor Red
        Write-Host "请在项目根目录运行此程序" -ForegroundColor Yellow
        Write-Host "(包含 package.json 的目录)" -ForegroundColor Gray
        Read-Host "按 Enter 退出"
        exit 1
    }
}
Set-Location $projectPath

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead - 开发环境安装向导" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "项目路径: $projectPath" -ForegroundColor Gray
Write-Host ""

# Step 1: Check and Install Node.js
Write-Host "[1/5] 检查 Node.js..." -ForegroundColor Cyan
try {
    $nodeVer = node --version
    Write-Host "   OK Node.js: $nodeVer" -ForegroundColor Green
} catch {
    Write-Host "   未安装 Node.js，开始自动安装..." -ForegroundColor Yellow
    Write-Host ""
    
    # Check if running as administrator for Node.js installation
    $isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    
    if (-not $isAdmin) {
        Write-Host "   ERROR Node.js 安装需要管理员权限" -ForegroundColor Red
        Write-Host ""
        Write-Host "   请执行以下操作之一:" -ForegroundColor Yellow
        Write-Host "   1. 右键点击安装程序，选择'以管理员身份运行'" -ForegroundColor Yellow
        Write-Host "   2. 手动安装 Node.js: https://nodejs.org/" -ForegroundColor Yellow
        Write-Host ""
        Read-Host "按 Enter 退出"
        exit 1
    }
    
    # Download Node.js installer
    $nodeVersion = "20.11.0"  # LTS version
    $arch = if ([Environment]::Is64BitOperatingSystem) { "x64" } else { "x86" }
    $installerUrl = "https://nodejs.org/dist/v$nodeVersion/node-v$nodeVersion-$arch.msi"
    $installerPath = "$env:TEMP\node-installer.msi"
    
    Write-Host "   正在下载 Node.js v$nodeVersion ($arch)..." -ForegroundColor Yellow
    try {
        # Use .NET WebClient for download with progress
        $webClient = New-Object System.Net.WebClient
        $webClient.DownloadFile($installerUrl, $installerPath)
        Write-Host "   OK 下载完成" -ForegroundColor Green
    } catch {
        Write-Host "   ERROR 下载失败: $_" -ForegroundColor Red
        Write-Host "   请手动下载: https://nodejs.org/" -ForegroundColor Yellow
        Read-Host "按 Enter 退出"
        exit 1
    }
    
    # Install Node.js silently
    Write-Host "   正在安装 Node.js（这可能需要几分钟）..." -ForegroundColor Yellow
    Write-Host "   提示: 安装过程中可能会出现短暂的窗口闪烁" -ForegroundColor Gray
    try {
        $installArgs = "/i `"$installerPath`" /quiet /norestart ADDLOCAL=ALL"
        $process = Start-Process "msiexec.exe" -ArgumentList $installArgs -Wait -NoNewWindow -PassThru
        
        if ($process.ExitCode -eq 0 -or $process.ExitCode -eq 3010) {
            Write-Host "   OK Node.js 安装成功" -ForegroundColor Green
            
            # Clean up installer
            Remove-Item $installerPath -Force -ErrorAction SilentlyContinue
            
            # Node.js installed successfully, but need to restart to load PATH
            Write-Host ""
            Write-Host "   IMPORTANT 环境变量需要刷新" -ForegroundColor Yellow
            Write-Host "   请关闭此窗口，然后重新运行安装程序以完成配置" -ForegroundColor Yellow
            Write-Host ""
            Read-Host "按 Enter 退出"
            exit 0
        } else {
            throw "MSI 安装返回错误代码: $($process.ExitCode)"
        }
    } catch {
        Write-Host "   ERROR 安装失败: $_" -ForegroundColor Red
        Write-Host ""
        Write-Host "   常见解决方案:" -ForegroundColor Yellow
        Write-Host "   1. 确保以管理员身份运行此安装程序" -ForegroundColor Yellow
        Write-Host "   2. 关闭所有正在运行的 Node.js 相关程序" -ForegroundColor Yellow
        Write-Host "   3. 手动安装 Node.js: https://nodejs.org/" -ForegroundColor Yellow
        Write-Host ""
        Remove-Item $installerPath -Force -ErrorAction SilentlyContinue
        Read-Host "按 Enter 退出"
        exit 1
    }
}
Write-Host ""

# Step 2: Install dependencies
Write-Host "[2/5] 安装 npm 依赖..." -ForegroundColor Cyan
if (Test-Path "node_modules") {
    Write-Host "   OK 依赖已安装" -ForegroundColor Green
} else {
    Write-Host "   正在安装..." -ForegroundColor Yellow
    npm install 2>&1 | Out-Null
    Write-Host "   OK 安装完成" -ForegroundColor Green
}
Write-Host ""

# Step 3: Detect Office version
Write-Host "[3/5] 检测 Office 版本..." -ForegroundColor Cyan
$officeVer = $null
foreach ($v in @("16.0", "15.0")) {
    if (Test-Path "HKCU:\Software\Microsoft\Office\$v\Word") {
        $officeVer = $v
        break
    }
}
if ($officeVer) {
    if ($officeVer -eq "16.0") {
        $verName = "Office 2016/2019/365"
    } else {
        $verName = "Office 2013"
    }
    Write-Host "   OK 检测到: $verName" -ForegroundColor Green
} else {
    Write-Host "   ERROR 未找到 Office" -ForegroundColor Red
    Read-Host "按 Enter 退出"
    exit 1
}
Write-Host ""

# Step 4: Find and prepare manifest file
Write-Host "[4/5] 查找 Manifest..." -ForegroundColor Cyan

# First, try to find manifest-production.xml (preferred)
$manifestFile = Get-ChildItem -Recurse -Filter "manifest-production.xml" -File -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notlike "*node_modules*" } | Select-Object -First 1

# If not found, try manifest.xml in current directory
if (-not $manifestFile) {
    if (Test-Path "manifest.xml") {
        $manifestFile = Get-Item "manifest.xml"
    }
}

# If still not found, search recursively for any manifest*.xml
if (-not $manifestFile) {
    $manifestFile = Get-ChildItem -Recurse -Filter "manifest*.xml" -File -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notlike "*node_modules*" } | Select-Object -First 1
}

if ($manifestFile) {
    # Copy to root directory as manifest.xml if it doesn't exist
    $rootManifest = Join-Path $PWD "manifest.xml"
    if (-not (Test-Path $rootManifest)) {
        Write-Host "   正在复制 manifest 到根目录..." -ForegroundColor Yellow
        Copy-Item -Path $manifestFile.FullName -Destination $rootManifest -Force
        Write-Host "   OK 已创建: manifest.xml" -ForegroundColor Green
        $manifestFile = Get-Item $rootManifest
    }
    
    try {
        [xml]$manifest = Get-Content $manifestFile.FullName -Encoding UTF8
        $addinId = $manifest.OfficeApp.Id
        Write-Host "   OK Manifest: $($manifestFile.Name)" -ForegroundColor Green
        Write-Host "   OK ID: $addinId" -ForegroundColor Green
    } catch {
        Write-Host "   ERROR 读取失败: $_" -ForegroundColor Red
        Read-Host "按 Enter 退出"
        exit 1
    }
} else {
    Write-Host "   ERROR 未找到 manifest 文件" -ForegroundColor Red
    Read-Host "按 Enter 退出"
    exit 1
}
Write-Host ""

# Step 5: Register to Developer mode
Write-Host "[5/5] 注册开发者模式..." -ForegroundColor Cyan
$devPath = "HKCU:\Software\Microsoft\Office\$officeVer\WEF\Developer"
$addinPath = "$devPath\$addinId"

if (-not (Test-Path $devPath)) {
    New-Item -Path $devPath -Force | Out-Null
}
if (-not (Test-Path $addinPath)) {
    New-Item -Path $addinPath -Force | Out-Null
}

Set-ItemProperty -Path $addinPath -Name "(Default)" -Value $manifestFile.FullName
Set-ItemProperty -Path $addinPath -Name "UseDirectDebugger" -Value 1 -Type DWord
Set-ItemProperty -Path $addinPath -Name "UseWebDebugger" -Value 0 -Type DWord

$logPath = "$devPath\RuntimeLogging"
if (-not (Test-Path $logPath)) {
    New-Item -Path $logPath -Force | Out-Null
}
Set-ItemProperty -Path $logPath -Name "(Default)" -Value "$env:TEMP\OfficeAddins.log.txt"

Write-Host "   OK 注册完成" -ForegroundColor Green
Write-Host ""

# Close Word
$word = Get-Process WINWORD -ErrorAction SilentlyContinue
if ($word) {
    Write-Host "关闭 Word..." -ForegroundColor Yellow
    $word | Stop-Process -Force
    Start-Sleep -Seconds 1
}

# Complete
Write-Host "========================================" -ForegroundColor Green
Write-Host "OK 安装完成！" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "下一步:" -ForegroundColor Cyan
Write-Host "  1. 以管理员运行: .\enable-loopback.ps1" -ForegroundColor Yellow
Write-Host "  2. 启动调试: npm run start" -ForegroundColor Yellow
Write-Host ""

# Ask if user wants to start dev server
Write-Host "是否现在启动开发服务器？(Y/N): " -ForegroundColor Yellow -NoNewline
$response = Read-Host

if ($response -eq "Y" -or $response -eq "y") {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "正在启动开发服务器..." -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "提示:" -ForegroundColor Cyan
    Write-Host "  - Word 将自动打开并加载插件" -ForegroundColor Gray
    Write-Host "  - 开发服务器运行在 localhost:3000" -ForegroundColor Gray
    Write-Host "  - 按 Ctrl+C 可停止服务器" -ForegroundColor Gray
    Write-Host ""
    
    # Start dev server
    npm run start
} else {
    Write-Host ""
    Write-Host "稍后可运行 'npm run start' 启动开发服务器" -ForegroundColor Gray
    Write-Host ""
    Read-Host "按 Enter 退出"
}
