<#
  build-msi.ps1
  - 查找 WiX 的 candle.exe 和 light.exe
  - 使用 candle 编译 .wxs 为 .wixobj，然后用 light 链接为 .msi
#>

Write-Host "=== ProofRead: 构建 MSI (WiX) ===" -ForegroundColor Cyan

function Find-Wix {
    $candidates = @(
        "C:\\Program Files (x86)\\WiX Toolset v3.11\\bin\\candle.exe",
        "C:\\Program Files\\WiX Toolset v3.11\\bin\\candle.exe",
        "C:\\Program Files (x86)\\WiX Toolset v3.14\\bin\\candle.exe",
        "C:\\Program Files\\WiX Toolset v3.14\\bin\\candle.exe"
    )
    foreach ($p in $candidates) {
        if (Test-Path $p) { return (Split-Path $p -Parent) }
    }
    # try to find in PATH
    $candle = Get-Command candle.exe -ErrorAction SilentlyContinue
    if ($candle) { return (Split-Path $candle.Path -Parent) }
    return $null
}

$wixBin = Find-Wix
if (-not $wixBin) {
    Write-Host "未找到 WiX 工具 (candle.exe/light.exe)。请先安装 WiX Toolset: https://wixtoolset.org/" -ForegroundColor Red
    exit 1
}

$candle = Join-Path $wixBin "candle.exe"
$light = Join-Path $wixBin "light.exe"
Write-Host "找到 WiX: $wixBin" -ForegroundColor Green

# 工作目录
$root = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $root

$outDir = "..\dist"
if (!(Test-Path $outDir)) { New-Item -Path $outDir -ItemType Directory -Force | Out-Null }

# 编译
$wxs = "Product.wxs"
$wixobj = "Product.wixobj"

Write-Host "运行 candle..." -ForegroundColor Cyan
& $candle -o $wixobj $wxs
if ($LASTEXITCODE -ne 0) { Write-Host "candle 失败" -ForegroundColor Red; exit 1 }

Write-Host "运行 light..." -ForegroundColor Cyan
& $light -o "..\dist\ProofRead-Setup.msi" $wixobj
if ($LASTEXITCODE -ne 0) { Write-Host "light 失败" -ForegroundColor Red; exit 1 }

Write-Host "生成成功: dist\ProofRead-Setup.msi" -ForegroundColor Green
explorer.exe (Resolve-Path "..\dist").Path
