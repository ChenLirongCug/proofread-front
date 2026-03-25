# 芝麻放大镜 - 生成安装程序

Write-Host "========================================"
Write-Host "芝麻放大镜 - 生成安装程序" -ForegroundColor Yellow
Write-Host "========================================"
Write-Host ""

# 检测 Inno Setup
$isccPath = $null
$paths = @(
    "C:\Program Files (x86)\Inno Setup 6\ISCC.exe",
    "C:\Program Files\Inno Setup 6\ISCC.exe"
)

foreach ($p in $paths) {
    if (Test-Path $p) {
        $isccPath = $p
        break
    }
}

if (!$isccPath) {
    Write-Host "[错误] 未找到 Inno Setup！" -ForegroundColor Red
    Write-Host "请从 https://jrsoftware.org/isdl.php 下载安装"
    Read-Host "按 Enter 退出"
    exit 1
}

Write-Host "[1/4] 找到 Inno Setup: $isccPath" -ForegroundColor Green
Write-Host ""

# 检查文件
Write-Host "[2/4] 检查必需文件..." -ForegroundColor Cyan
$files = @(
    "installer\setup.iss",
    "installer\readme-before-install.txt",
    "芝麻放大镜安装包\manifest-local.xml",
    "LICENSE.txt"
)

$missing = @()
foreach ($f in $files) {
    if (!(Test-Path $f)) {
        $missing += $f
    }
}

if ($missing.Count -gt 0) {
    Write-Host "[错误] 缺少文件：" -ForegroundColor Red
    $missing | ForEach-Object { Write-Host "  - $_" }
    Read-Host "按 Enter 退出"
    exit 1
}

Write-Host "所有文件已就绪" -ForegroundColor Green
Write-Host ""

# 创建输出目录
Write-Host "[3/4] 创建输出目录..." -ForegroundColor Cyan
if (!(Test-Path "dist")) {
    New-Item -Path "dist" -ItemType Directory -Force | Out-Null
}
Write-Host "输出目录：dist\" -ForegroundColor Green
Write-Host ""

# 编译
Write-Host "[4/4] 编译安装程序..." -ForegroundColor Cyan
Write-Host ""

$result = & $isccPath "installer\setup.iss" 2>&1
$code = $LASTEXITCODE

if ($code -eq 0) {
    Write-Host ""
    Write-Host "========================================"  -ForegroundColor Green
    Write-Host "编译成功！" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    
    $exe = Get-ChildItem "dist\*.exe" | Select-Object -First 1
    if ($exe) {
        $size = [math]::Round($exe.Length / 1MB, 2)
        Write-Host "文件名：$($exe.Name)"
        Write-Host "大小：$size MB"
        Write-Host "路径：$($exe.FullName)"
        Write-Host ""
        Write-Host "已自动打开输出文件夹" -ForegroundColor Green
        explorer.exe (Resolve-Path "dist").Path
    }
} else {
    Write-Host ""
    Write-Host "[错误] 编译失败！" -ForegroundColor Red
    Write-Host $result
    Read-Host "按 Enter 退出"
    exit 1
}

Write-Host ""
Write-Host "详细文档：installer\README.md" -ForegroundColor Cyan
Write-Host ""
