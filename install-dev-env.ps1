# ProofRead Word Addin - 开发环境安装脚本
# 自动配置开发调试环境，包括依赖检查、注册表配置等

param(
    [string]$ManifestPath = "manifest.xml",
    [string]$AppType = "word"
)

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead - 开发环境安装向导" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Stop"
$WarningPreference = "SilentlyContinue"

#region 函数定义

function Test-Administrator {
    $currentUser = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
    return $currentUser.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-OfficeVersion {
    $versions = @("16.0", "15.0", "14.0")
    foreach ($ver in $versions) {
        $path = "HKCU:\Software\Microsoft\Office\$ver\Word"
        if (Test-Path $path) {
            $versionName = switch ($ver) {
                "16.0" { "Office 2016/2019/365" }
                "15.0" { "Office 2013" }
                "14.0" { "Office 2010" }
                default { "Office $ver" }
            }
            return @{
                Version = $ver
                Name = $versionName
                Supported = ($ver -in @("16.0", "15.0"))
            }
        }
    }
    return $null
}

function Test-NodeInstalled {
    try {
        $nodeVersion = node --version 2>$null
        if ($nodeVersion) {
            return @{
                Installed = $true
                Version = $nodeVersion
            }
        }
    }
    catch {
    }
    return @{
        Installed = $false
        Version = $null
    }
}

function Install-NodeDependencies {
    param([string]$ProjectPath)
    
    $currentLocation = Get-Location
    try {
        Set-Location $ProjectPath
        
        if (Test-Path "package.json") {
            if (-not (Test-Path "node_modules")) {
                Write-Host "   正在安装 npm 依赖包（首次安装可能需要几分钟）..." -ForegroundColor Yellow
                npm install --silent 2>&1 | Out-Null
                Write-Host "   ✓ npm 依赖安装完成" -ForegroundColor Green
            }
            else {
                Write-Host "   ✓ npm 依赖已存在" -ForegroundColor Green
            }
            return $true
        }
        else {
            Write-Host "   ✗ 未找到 package.json" -ForegroundColor Red
            return $false
        }
    }
    catch {
        Write-Host "   ✗ npm 依赖安装失败: $_" -ForegroundColor Red
        return $false
    }
    finally {
        Set-Location $currentLocation
    }
}

function Get-ManifestId {
    param([string]$ManifestPath)
    
    if (Test-Path $ManifestPath) {
        [xml]$manifest = Get-Content $ManifestPath
        $id = $manifest.OfficeApp.Id
        return $id
    }
    return $null
}

function Register-OfficeAddinDevelopment {
    param(
        [string]$ManifestPath,
        [string]$OfficeVersion,
        [string]$AddinId
    )
    
    $developerPath = "HKCU:\Software\Microsoft\Office\$OfficeVersion\WEF\Developer"
    
    # 创建 Developer 主键
    if (-not (Test-Path $developerPath)) {
        New-Item -Path $developerPath -Force | Out-Null
    }
    
    # 创建加载项的注册表项
    $addinPath = "$developerPath\$AddinId"
    if (-not (Test-Path $addinPath)) {
        New-Item -Path $addinPath -Force | Out-Null
    }
    
    # 设置 manifest 文件路径（必须是完整路径）
    $fullManifestPath = (Resolve-Path $ManifestPath).Path
    Set-ItemProperty -Path $addinPath -Name "(Default)" -Value $fullManifestPath -Type String
    
    # 设置调试选项
    Set-ItemProperty -Path $addinPath -Name "UseDirectDebugger" -Value 1 -Type DWord
    Set-ItemProperty -Path $addinPath -Name "UseWebDebugger" -Value 0 -Type DWord
    Set-ItemProperty -Path $addinPath -Name "UseLiveReload" -Value 0 -Type DWord
    
    Write-Host "   ✓ 注册表项已创建: $addinPath" -ForegroundColor Green
    Write-Host "   ✓ Manifest 路径: $fullManifestPath" -ForegroundColor Green
}

function Enable-RuntimeLogging {
    param([string]$OfficeVersion)
    
    $logPath = "$env:TEMP\OfficeAddins.log.txt"
    $runtimeLoggingPath = "HKCU:\Software\Microsoft\Office\$OfficeVersion\WEF\Developer\RuntimeLogging"
    
    if (-not (Test-Path $runtimeLoggingPath)) {
        New-Item -Path $runtimeLoggingPath -Force | Out-Null
    }
    
    Set-ItemProperty -Path $runtimeLoggingPath -Name "(Default)" -Value $logPath -Type String
    
    Write-Host "   ✓ 运行时日志已启用: $logPath" -ForegroundColor Green
}

function Enable-LoopbackExemption {
    if (-not (Test-Administrator)) {
        Write-Host "   ⚠ 需要管理员权限添加 Loopback 豁免" -ForegroundColor Yellow
        Write-Host "   ⚠ 将跳过此步骤（可能影响 localhost 调试）" -ForegroundColor Yellow
        return $false
    }
    
    try {
        Write-Host "   正在添加 Loopback 豁免..." -ForegroundColor Yellow
        
        # 为 Edge WebView2 添加豁免
        & CheckNetIsolation LoopbackExempt -a -n=Microsoft.Win32WebViewHost_cw5n1h2txyewy 2>&1 | Out-Null
        
        # 为 Edge 添加豁免
        & CheckNetIsolation LoopbackExempt -a -n=Microsoft.MicrosoftEdge_8wekyb3d8bbwe 2>&1 | Out-Null
        
        # 为 Office 添加豁免
        & CheckNetIsolation LoopbackExempt -a -n=Microsoft.Office.Desktop_8wekyb3d8bbwe 2>&1 | Out-Null
        
        Write-Host "   ✓ Loopback 豁免添加成功" -ForegroundColor Green
        return $true
    }
    catch {
        Write-Host "   ✗ Loopback 豁免添加失败: $_" -ForegroundColor Red
        return $false
    }
}

function Close-WordProcesses {
    $wordProcesses = Get-Process -Name "WINWORD" -ErrorAction SilentlyContinue
    if ($wordProcesses) {
        Write-Host "   正在关闭 Word 进程..." -ForegroundColor Yellow
        $wordProcesses | Stop-Process -Force
        Start-Sleep -Seconds 2
        Write-Host "   ✓ Word 进程已关闭" -ForegroundColor Green
    }
    else {
        Write-Host "   ✓ 没有运行中的 Word 进程" -ForegroundColor Green
    }
}

#endregion

#region 主流程

try {
    # 步骤 1: 检查 Node.js
    Write-Host "[1/7] 检查 Node.js 环境..." -ForegroundColor Cyan
    $nodeInfo = Test-NodeInstalled
    if ($nodeInfo.Installed) {
        Write-Host "   ✓ Node.js 已安装: $($nodeInfo.Version)" -ForegroundColor Green
    }
    else {
        Write-Host "   ✗ 未检测到 Node.js" -ForegroundColor Red
        Write-Host ""
        Write-Host "请先安装 Node.js LTS 版本:" -ForegroundColor Yellow
        Write-Host "下载地址: https://nodejs.org/" -ForegroundColor Yellow
        Write-Host ""
        Read-Host "按 Enter 键退出"
        exit 1
    }
    Write-Host ""
    
    # 步骤 2: 检查并安装项目依赖
    Write-Host "[2/7] 检查项目依赖..." -ForegroundColor Cyan
    $projectPath = $PSScriptRoot
    if (-not $projectPath) {
        $projectPath = Get-Location
    }
    
    $installed = Install-NodeDependencies -ProjectPath $projectPath
    if (-not $installed) {
        Write-Host ""
        Write-Host "依赖安装失败，请手动运行: npm install" -ForegroundColor Red
        Read-Host "按 Enter 键退出"
        exit 1
    }
    Write-Host ""
    
    # 步骤 3: 检查 Office 版本
    Write-Host "[3/7] 检测 Office 版本..." -ForegroundColor Cyan
    $officeInfo = Get-OfficeVersion
    if (-not $officeInfo) {
        Write-Host "   ✗ 未检测到 Office 安装" -ForegroundColor Red
        Write-Host ""
        Read-Host "按 Enter 键退出"
        exit 1
    }
    
    Write-Host "   ✓ 检测到: $($officeInfo.Name) (版本 $($officeInfo.Version))" -ForegroundColor Green
    
    if (-not $officeInfo.Supported) {
        Write-Host "   ⚠ 此 Office 版本可能不支持 Web 加载项" -ForegroundColor Yellow
    }
    Write-Host ""
    
    # 步骤 4: 检查 Manifest 文件
    Write-Host "[4/7] 检查 Manifest 文件..." -ForegroundColor Cyan
    $manifestFullPath = Join-Path $projectPath $ManifestPath
    
    if (-not (Test-Path $manifestFullPath)) {
        Write-Host "   ✗ 未找到 Manifest 文件: $manifestFullPath" -ForegroundColor Red
        Write-Host ""
        
        # 尝试查找其他可能的 manifest 文件
        $alternativeManifests = Get-ChildItem -Path $projectPath -Filter "manifest*.xml" -File
        if ($alternativeManifests) {
            Write-Host "   找到以下 Manifest 文件:" -ForegroundColor Yellow
            $alternativeManifests | ForEach-Object { Write-Host "     - $($_.Name)" -ForegroundColor Gray }
            Write-Host ""
        }
        
        Read-Host "按 Enter 键退出"
        exit 1
    }
    
    $addinId = Get-ManifestId -ManifestPath $manifestFullPath
    if (-not $addinId) {
        Write-Host "   ✗ 无法从 Manifest 读取加载项 ID" -ForegroundColor Red
        Read-Host "按 Enter 键退出"
        exit 1
    }
    
    Write-Host "   ✓ Manifest 文件: $ManifestPath" -ForegroundColor Green
    Write-Host "   ✓ 加载项 ID: $addinId" -ForegroundColor Green
    Write-Host ""
    
    # 步骤 5: 关闭 Word
    Write-Host "[5/7] 关闭 Word 应用..." -ForegroundColor Cyan
    Close-WordProcesses
    Write-Host ""
    
    # 步骤 6: 注册开发者加载项
    Write-Host "[6/7] 配置开发者模式..." -ForegroundColor Cyan
    Register-OfficeAddinDevelopment -ManifestPath $manifestFullPath -OfficeVersion $officeInfo.Version -AddinId $addinId
    Enable-RuntimeLogging -OfficeVersion $officeInfo.Version
    Write-Host ""
    
    # 步骤 7: 启用 Loopback 豁免
    Write-Host "[7/7] 配置 Loopback 豁免..." -ForegroundColor Cyan
    $loopbackEnabled = Enable-LoopbackExemption
    Write-Host ""
    
    # 完成
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "✓ 开发环境配置完成！" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    
    Write-Host "配置详情:" -ForegroundColor Cyan
    Write-Host "  Office 版本: $($officeInfo.Name)" -ForegroundColor Gray
    Write-Host "  加载项 ID: $addinId" -ForegroundColor Gray
    Write-Host "  注册表路径: HKCU:\Software\Microsoft\Office\$($officeInfo.Version)\WEF\Developer\$addinId" -ForegroundColor Gray
    Write-Host "  Manifest: $manifestFullPath" -ForegroundColor Gray
    Write-Host ""
    
    Write-Host "下一步操作:" -ForegroundColor Cyan
    if (-not $loopbackEnabled) {
        Write-Host "  1. [重要] 以管理员身份运行: .\enable-loopback.ps1" -ForegroundColor Yellow
        Write-Host "     （启用 localhost 访问权限）" -ForegroundColor Gray
        Write-Host ""
    }
    Write-Host "  启动开发服务器:" -ForegroundColor Yellow
    Write-Host "     npm run start" -ForegroundColor White
    Write-Host "     或者" -ForegroundColor Gray
    Write-Host "     在 VS Code 中按 F5 启动调试" -ForegroundColor White
    Write-Host ""
    
    # 查询是否立即启动开发服务器
    Write-Host "是否现在启动开发服务器？(Y/N): " -ForegroundColor Yellow -NoNewline
    $response = Read-Host
    
    if ($response -eq "Y" -or $response -eq "y") {
        Write-Host ""
        Write-Host "正在启动开发服务器..." -ForegroundColor Cyan
        Write-Host "按 Ctrl+C 可停止服务器" -ForegroundColor Gray
        Write-Host ""
        
        # 启动开发服务器
        npm run start
    }
    else {
        Write-Host ""
        Write-Host "稍后可运行 'npm run start' 启动开发服务器" -ForegroundColor Gray
        Write-Host ""
        Read-Host "按 Enter 键退出"
    }
}
catch {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "✗ 安装过程出错" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "错误信息: $_" -ForegroundColor Red
    Write-Host ""
    Write-Host "堆栈跟踪:" -ForegroundColor Yellow
    Write-Host $_.ScriptStackTrace -ForegroundColor Gray
    Write-Host ""
    Read-Host "按 Enter 键退出"
    exit 1
}

#endregion
