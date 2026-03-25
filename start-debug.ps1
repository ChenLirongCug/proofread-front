# ProofRead - 启动开发调试服务器
# 自动检查环境配置并启动 office-addin-debugging

param(
    [string]$ManifestPath = "manifest.xml",
    [string]$AppType = "word"
)

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead - 启动开发调试" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Continue"

#region 函数定义

function Get-OfficeVersion {
    $versions = @("16.0", "15.0")
    foreach ($ver in $versions) {
        if (Test-Path "HKCU:\Software\Microsoft\Office\$ver\Word") {
            return $ver
        }
    }
    return $null
}

function Test-AddinRegistered {
    param(
        [string]$OfficeVersion,
        [string]$AddinId
    )
    
    $addinPath = "HKCU:\Software\Microsoft\Office\$OfficeVersion\WEF\Developer\$AddinId"
    return (Test-Path $addinPath)
}

function Get-ManifestId {
    param([string]$ManifestPath)
    
    if (Test-Path $ManifestPath) {
        [xml]$manifest = Get-Content $ManifestPath
        return $manifest.OfficeApp.Id
    }
    return $null
}

#endregion

try {
    # 检查 Manifest
    Write-Host "[检查] Manifest 文件..." -ForegroundColor Cyan
    
    # 确定项目路径（支持 EXE 运行）
    $projectPath = $PSScriptRoot
    if (-not $projectPath -or -not (Test-Path "$projectPath\package.json")) {
        $projectPath = Get-Location
        if (-not (Test-Path "$projectPath\package.json")) {
            Write-Host "✗ 未找到项目目录" -ForegroundColor Red
            Write-Host "请在项目根目录运行此程序" -ForegroundColor Yellow
            throw "项目目录未找到"
        }
    }
    Write-Host "项目路径: $projectPath" -ForegroundColor Gray
    
    $manifestFullPath = Join-Path $projectPath $ManifestPath
    
    if (-not (Test-Path $manifestFullPath)) {
        Write-Host "✗ 未找到 Manifest: $manifestFullPath" -ForegroundColor Red
        
        # 尝试查找
        $found = Get-ChildItem -Path $projectPath -Filter "manifest*.xml" -File | Select-Object -First 1
        if ($found) {
            Write-Host "找到: $($found.Name)" -ForegroundColor Yellow
            $manifestFullPath = $found.FullName
            $ManifestPath = $found.Name
        } else {
            throw "未找到 Manifest 文件"
        }
    }
    
    $addinId = Get-ManifestId -ManifestPath $manifestFullPath
    Write-Host "✓ Manifest: $ManifestPath" -ForegroundColor Green
    Write-Host "✓ 加载项 ID: $addinId" -ForegroundColor Green
    Write-Host ""
    
    # 检查 Office 版本
    Write-Host "[检查] Office 版本..." -ForegroundColor Cyan
    $officeVersion = Get-OfficeVersion
    if (-not $officeVersion) {
        throw "未检测到 Office 安装"
    }
    Write-Host "✓ Office 版本: $officeVersion" -ForegroundColor Green
    Write-Host ""
    
    # 检查注册表
    Write-Host "[检查] 开发者注册..." -ForegroundColor Cyan
    $isRegistered = Test-AddinRegistered -OfficeVersion $officeVersion -AddinId $addinId
    
    if (-not $isRegistered) {
        Write-Host "⚠ 加载项尚未注册到开发者模式" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "请先运行安装脚本:" -ForegroundColor Yellow
        Write-Host "  .\install-dev-environment.ps1" -ForegroundColor White
        Write-Host "  或" -ForegroundColor Gray
        Write-Host "  双击运行: 安装开发环境.bat" -ForegroundColor White
        Write-Host ""
        
        $response = Read-Host "是否现在运行安装脚本？(Y/N)"
        if ($response -eq "Y" -or $response -eq "y") {
            Write-Host ""
            & "$PSScriptRoot\install-dev-environment.ps1" -ManifestPath $ManifestPath
            exit
        } else {
            exit 1
        }
    } else {
        Write-Host "✓ 已注册到开发者模式" -ForegroundColor Green
        Write-Host ""
    }
    
    # 关闭 Word
    Write-Host "[准备] 关闭 Word..." -ForegroundColor Cyan
    $wordProcesses = Get-Process -Name "WINWORD" -ErrorAction SilentlyContinue
    if ($wordProcesses) {
        $wordProcesses | Stop-Process -Force
        Start-Sleep -Seconds 2
        Write-Host "✓ 已关闭运行中的 Word" -ForegroundColor Green
    } else {
        Write-Host "✓ 无需关闭" -ForegroundColor Green
    }
    Write-Host ""
    
    # 启动开发服务器
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "正在启动开发调试服务器..." -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "提示:" -ForegroundColor Cyan
    Write-Host "  - Word 将自动打开并加载插件" -ForegroundColor Gray
    Write-Host "  - 开发服务器运行在 localhost:3000" -ForegroundColor Gray
    Write-Host "  - 按 Ctrl+C 可停止服务器" -ForegroundColor Gray
    Write-Host ""
    Write-Host "日志文件: $env:TEMP\OfficeAddins.log.txt" -ForegroundColor Gray
    Write-Host ""
    
    # 使用 npm 启动
    if ($AppType -and $AppType -ne "word") {
        npm run start -- desktop --app $AppType
    } else {
        npm run start
    }
    
} catch {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "✗ 启动失败" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "错误: $_" -ForegroundColor Red
    Write-Host ""
    Read-Host "按 Enter 键退出"
    exit 1
}
