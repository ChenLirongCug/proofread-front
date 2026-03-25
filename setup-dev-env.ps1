# ProofRead - 开发环境快速安装

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead - 开发环境安装向导" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. 检查 Node.js
Write-Host "[1/5] 检查 Node.js..." -ForegroundColor Cyan
try {
    $nodeVer = node --version
    Write-Host "    Node.js: $nodeVer" -ForegroundColor Green
} catch {
    Write-Host "    未安装 Node.js" -ForegroundColor Red
    Write-Host "   下载: https://nodejs.org/" -ForegroundColor Yellow
    Read-Host "按 Enter 退出"
    exit 1
}
Write-Host ""

# 2. 安装依赖
Write-Host "[2/5] 安装 npm 依赖..." -ForegroundColor Cyan
if (Test-Path "node_modules") {
    Write-Host "    依赖已安装" -ForegroundColor Green
} else {
    Write-Host "   正在安装（首次可能需几分钟）..." -ForegroundColor Yellow
    npm install 2>&1 | Out-Null
    Write-Host "    安装完成" -ForegroundColor Green
}
Write-Host ""

# 3. 检测 Office 版本
Write-Host "[3/5] 检测 Office 版本..." -ForegroundColor Cyan
$officeVer = $null
foreach ($v in @("16.0", "15.0")) {
    if (Test-Path "HKCU:\Software\Microsoft\Office\$v\Word") {
        $officeVer = $v
        break
    }
}
if ($officeVer) {
    $verName = if ($officeVer -eq "16.0") { "Office 2016/2019/365" } else { "Office 2013" }
    Write-Host "    检测到: $verName" -ForegroundColor Green
} else {
    Write-Host "    未找到 Office 2013+" -ForegroundColor Red
    Read-Host "按 Enter 退出"
    exit 1
}
Write-Host ""

# 4. 查找 manifest 文件
Write-Host "[4/5] 查找 Manifest 文件..." -ForegroundColor Cyan
$manifestFile = Get-ChildItem -Recurse -Filter "manifest.xml" -File | Where-Object { $_.FullName -notlike "*node_modules*" } | Select-Object -First 1

if (-not $manifestFile) {
    $manifestFile = Get-ChildItem -Recurse -Filter "manifest*.xml" -File | Where-Object { $_.FullName -notlike "*node_modules*" } | Select-Object -First 1
}

if ($manifestFile) {
    try {
        [xml]$manifest = Get-Content $manifestFile.FullName -Encoding UTF8
        $addinId = $manifest.OfficeApp.Id
        Write-Host "    Manifest: $($manifestFile.Name)" -ForegroundColor Green
        Write-Host "    加载项 ID: $addinId" -ForegroundColor Green
    } catch {
        Write-Host "    读取 manifest 失败: $_" -ForegroundColor Red
        Read-Host "按 Enter 退出"
        exit 1
    }
} else {
    Write-Host "    未找到 manifest.xml" -ForegroundColor Red
    Read-Host "按 Enter 退出"
    exit 1
}
Write-Host ""

# 5. 注册到开发者模式
Write-Host "[5/5] 注册开发者模式..." -ForegroundColor Cyan
$devPath = "HKCU:\Software\Microsoft\Office\$officeVer\WEF\Developer"
$addinPath = "$devPath\$addinId"

# 创建注册表项
if (-not (Test-Path $devPath)) {
    New-Item -Path $devPath -Force | Out-Null
}
if (-not (Test-Path $addinPath)) {
    New-Item -Path $addinPath -Force | Out-Null
}

# 设置 manifest 路径和调试选项
Set-ItemProperty -Path $addinPath -Name "(Default)" -Value $manifestFile.FullName
Set-ItemProperty -Path $addinPath -Name "UseDirectDebugger" -Value 1 -Type DWord
Set-ItemProperty -Path $addinPath -Name "UseWebDebugger" -Value 0 -Type DWord

# 启用运行时日志
$logPath = "$devPath\RuntimeLogging"
if (-not (Test-Path $logPath)) {
    New-Item -Path $logPath -Force | Out-Null
}
Set-ItemProperty -Path $logPath -Name "(Default)" -Value "$env:TEMP\OfficeAddins.log.txt"

Write-Host "    注册完成" -ForegroundColor Green
Write-Host "    注册表: $addinPath" -ForegroundColor Gray
Write-Host ""

# 关闭 Word
$word = Get-Process WINWORD -ErrorAction SilentlyContinue
if ($word) {
    Write-Host "正在关闭 Word..." -ForegroundColor Yellow
    $word | Stop-Process -Force
    Start-Sleep -Seconds 1
}

# 完成
Write-Host "========================================" -ForegroundColor Green
Write-Host " 安装完成！" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "下一步操作:" -ForegroundColor Cyan
Write-Host "  1. [推荐] 以管理员运行: .\enable-loopback.ps1" -ForegroundColor Yellow
Write-Host "     (启用 localhost 访问)" -ForegroundColor Gray
Write-Host ""
Write-Host "  2. 启动开发调试: npm run start" -ForegroundColor Yellow
Write-Host "     或在 VS Code 中按 F5" -ForegroundColor Gray
Write-Host ""
Write-Host "日志位置: $env:TEMP\OfficeAddins.log.txt" -ForegroundColor Gray
Write-Host ""
Read-Host "按 Enter 退出"
