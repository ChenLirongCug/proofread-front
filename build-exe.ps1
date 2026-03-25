# 将 PowerShell 脚本转换为 EXE
# 使用 ps2exe 工具

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "PowerShell to EXE 转换工具" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 检查是否安装了 ps2exe
Write-Host "检查 ps2exe 模块..." -ForegroundColor Cyan
$ps2exeInstalled = Get-Module -ListAvailable -Name ps2exe

if (-not $ps2exeInstalled) {
    Write-Host "未找到 ps2exe 模块，正在安装..." -ForegroundColor Yellow
    Write-Host ""
    
    try {
        # 设置 PSGallery 为受信任的源
        Set-PSRepository -Name PSGallery -InstallationPolicy Trusted -ErrorAction SilentlyContinue
        
        # 安装 ps2exe
        Install-Module -Name ps2exe -Scope CurrentUser -Force
        Write-Host "✓ ps2exe 安装成功" -ForegroundColor Green
    } catch {
        Write-Host "✗ ps2exe 安装失败: $_" -ForegroundColor Red
        Write-Host ""
        Write-Host "请手动安装:" -ForegroundColor Yellow
        Write-Host "  Install-Module -Name ps2exe -Scope CurrentUser" -ForegroundColor White
        Read-Host "按 Enter 退出"
        exit 1
    }
} else {
    Write-Host "✓ ps2exe 已安装" -ForegroundColor Green
}
Write-Host ""

# 导入模块
Import-Module ps2exe

# 设置路径
$scriptPath = "setup-dev-environment.ps1"
$exePath = "ProofRead开发环境安装.exe"
$iconPath = "assets\icon-32.png"  # 如果有图标的话

Write-Host "开始转换..." -ForegroundColor Cyan
Write-Host "  源文件: $scriptPath" -ForegroundColor Gray
Write-Host "  目标: $exePath" -ForegroundColor Gray
Write-Host ""

try {
    # 转换参数
    $params = @{
        InputFile = $scriptPath
        OutputFile = $exePath
        NoConsole = $false  # 显示控制台窗口
        NoError = $false
        NoOutput = $false
        Verbose = $true
        Title = "ProofRead 开发环境安装"
        Description = "ProofRead Word Add-in Development Environment Setup"
        Company = "ProofRead"
        Product = "ProofRead Development Tools"
        Version = "1.0.0.0"
        RequireAdmin = $false  # 不强制要求管理员（Loopback需要单独处理）
    }
    
    # 如果存在图标文件，添加图标
    if (Test-Path $iconPath) {
        $params.IconFile = $iconPath
    }
    
    # 执行转换
    Invoke-ps2exe @params
    
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "✓ 转换成功！" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "生成的 EXE 文件:" -ForegroundColor Cyan
    Write-Host "  $exePath" -ForegroundColor White
    Write-Host ""
    
    if (Test-Path $exePath) {
        $exeInfo = Get-Item $exePath
        Write-Host "文件信息:" -ForegroundColor Cyan
        Write-Host "  大小: $([math]::Round($exeInfo.Length / 1MB, 2)) MB" -ForegroundColor Gray
        Write-Host "  路径: $($exeInfo.FullName)" -ForegroundColor Gray
        Write-Host ""
        
        # 询问是否立即运行
        $response = Read-Host "是否立即测试运行？(Y/N)"
        if ($response -eq "Y" -or $response -eq "y") {
            Write-Host ""
            Write-Host "启动 $exePath ..." -ForegroundColor Yellow
            Start-Process $exePath
        }
    }
    
} catch {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "✗ 转换失败" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "错误: $_" -ForegroundColor Red
    Write-Host ""
}

Write-Host ""
Read-Host "按 Enter 退出"
