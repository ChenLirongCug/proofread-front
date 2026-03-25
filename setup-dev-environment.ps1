# ProofRead - Development Environment Setup (EXE Version)
# This script will be converted to EXE

param(
    [switch]$Silent = $false
)

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

function Show-Message {
    param([string]$Message, [string]$Title = "ProofRead 开发环境安装")
    if (-not $Silent) {
        [System.Windows.Forms.MessageBox]::Show($Message, $Title)
    }
}

function Write-Log {
    param([string]$Message, [string]$Color = "White")
    Write-Host $Message -ForegroundColor $Color
}

# Main Installation Process
try {
    Write-Log ""
    Write-Log "========================================" "Cyan"
    Write-Log "ProofRead - 开发环境安装程序" "Yellow"
    Write-Log "========================================" "Cyan"
    Write-Log ""

    # Get script directory (支持 EXE 运行)
    $scriptPath = $PSScriptRoot
    if (-not $scriptPath -or -not (Test-Path "$scriptPath\package.json")) {
        # EXE 运行时使用当前工作目录
        $scriptPath = Get-Location
        if (-not (Test-Path "$scriptPath\package.json")) {
            Show-Message "错误: 未找到项目目录!`n`n请在项目根目录运行此程序`n(包含 package.json 的目录)" "错误"
            exit 1
        }
    }
    Set-Location $scriptPath
    Write-Log "项目路径: $scriptPath" "Gray"

    # Step 1: Check Node.js
    Write-Log "[1/5] 检查 Node.js..." "Cyan"
    try {
        $nodeVer = node --version 2>$null
        if ($nodeVer) {
            Write-Log "   ✓ Node.js: $nodeVer" "Green"
        } else {
            throw "Node.js not found"
        }
    } catch {
        Write-Log "   ✗ 未安装 Node.js" "Red"
        Show-Message "未检测到 Node.js!`n`n请先安装 Node.js LTS 版本`n下载地址: https://nodejs.org/" "错误"
        exit 1
    }
    Write-Log ""

    # Step 2: Install dependencies
    Write-Log "[2/5] 安装 npm 依赖..." "Cyan"
    if (Test-Path "node_modules") {
        Write-Log "   ✓ 依赖已安装" "Green"
    } else {
        Write-Log "   正在安装（首次可能需几分钟）..." "Yellow"
        $npmResult = npm install 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Log "   ✓ 安装完成" "Green"
        } else {
            Write-Log "   ✗ 安装失败" "Red"
            Show-Message "npm 依赖安装失败!`n`n请检查网络连接或手动运行: npm install" "错误"
            exit 1
        }
    }
    Write-Log ""

    # Step 3: Detect Office version
    Write-Log "[3/5] 检测 Office 版本..." "Cyan"
    $officeVer = $null
    $verName = ""
    foreach ($v in @("16.0", "15.0")) {
        if (Test-Path "HKCU:\Software\Microsoft\Office\$v\Word") {
            $officeVer = $v
            $verName = if ($v -eq "16.0") { "Office 2016/2019/365" } else { "Office 2013" }
            break
        }
    }
    
    if ($officeVer) {
        Write-Log "   ✓ 检测到: $verName" "Green"
    } else {
        Write-Log "   ✗ 未找到 Office" "Red"
        Show-Message "未检测到 Office 2013 或更高版本!`n`n需要 Office 2013+ 才能开发 Word 加载项" "错误"
        exit 1
    }
    Write-Log ""

    # Step 4: Find manifest file
    Write-Log "[4/5] 查找 Manifest..." "Cyan"
    $manifestFile = Get-ChildItem -Recurse -Filter "manifest.xml" -File -ErrorAction SilentlyContinue | 
                    Where-Object { $_.FullName -notlike "*node_modules*" } | 
                    Select-Object -First 1

    if (-not $manifestFile) {
        $manifestFile = Get-ChildItem -Recurse -Filter "manifest*.xml" -File -ErrorAction SilentlyContinue | 
                        Where-Object { $_.FullName -notlike "*node_modules*" } | 
                        Select-Object -First 1
    }

    if ($manifestFile) {
        try {
            [xml]$manifest = Get-Content $manifestFile.FullName -Encoding UTF8
            $addinId = $manifest.OfficeApp.Id
            Write-Log "   ✓ Manifest: $($manifestFile.Name)" "Green"
            Write-Log "   ✓ 加载项 ID: $addinId" "Green"
        } catch {
            Write-Log "   ✗ 读取失败: $_" "Red"
            Show-Message "无法读取 Manifest 文件!`n`n错误: $_" "错误"
            exit 1
        }
    } else {
        Write-Log "   ✗ 未找到 manifest.xml" "Red"
        Show-Message "未找到 manifest.xml 文件!`n`n请确保项目目录正确" "错误"
        exit 1
    }
    Write-Log ""

    # Step 5: Register to Developer mode
    Write-Log "[5/5] 注册开发者模式..." "Cyan"
    $devPath = "HKCU:\Software\Microsoft\Office\$officeVer\WEF\Developer"
    $addinPath = "$devPath\$addinId"

    try {
        # Create registry keys
        if (-not (Test-Path $devPath)) {
            New-Item -Path $devPath -Force | Out-Null
        }
        if (-not (Test-Path $addinPath)) {
            New-Item -Path $addinPath -Force | Out-Null
        }

        # Set properties
        Set-ItemProperty -Path $addinPath -Name "(Default)" -Value $manifestFile.FullName
        Set-ItemProperty -Path $addinPath -Name "UseDirectDebugger" -Value 1 -Type DWord
        Set-ItemProperty -Path $addinPath -Name "UseWebDebugger" -Value 0 -Type DWord

        # Enable runtime logging
        $logPath = "$devPath\RuntimeLogging"
        if (-not (Test-Path $logPath)) {
            New-Item -Path $logPath -Force | Out-Null
        }
        Set-ItemProperty -Path $logPath -Name "(Default)" -Value "$env:TEMP\OfficeAddins.log.txt"

        Write-Log "   ✓ 注册完成" "Green"
    } catch {
        Write-Log "   ✗ 注册失败: $_" "Red"
        Show-Message "注册表配置失败!`n`n错误: $_" "错误"
        exit 1
    }
    Write-Log ""

    # Close Word processes
    $wordProcesses = Get-Process WINWORD -ErrorAction SilentlyContinue
    if ($wordProcesses) {
        Write-Log "正在关闭 Word..." "Yellow"
        $wordProcesses | Stop-Process -Force
        Start-Sleep -Seconds 1
        Write-Log "✓ Word 已关闭" "Green"
    }

    # Success
    Write-Log ""
    Write-Log "========================================" "Green"
    Write-Log "✓ 安装完成！" "Green"
    Write-Log "========================================" "Green"
    Write-Log ""
    Write-Log "配置详情:" "Cyan"
    Write-Log "  Office 版本: $verName" "Gray"
    Write-Log "  加载项 ID: $addinId" "Gray"
    Write-Log "  Manifest: $($manifestFile.FullName)" "Gray"
    Write-Log "  注册表: $addinPath" "Gray"
    Write-Log ""
    Write-Log "下一步操作:" "Cyan"
    Write-Log "  1. [推荐] 以管理员运行 enable-loopback.ps1" "Yellow"
    Write-Log "     (启用 localhost 访问)" "Gray"
    Write-Log ""
    Write-Log "  2. 启动开发调试: npm run start" "Yellow"
    Write-Log "     或在 VS Code 中按 F5" "Gray"
    Write-Log ""

    $successMsg = @"
✓ 开发环境安装完成！

配置详情:
• Office 版本: $verName
• 加载项 ID: $addinId
• 注册表已配置

下一步操作:
1. 以管理员运行 enable-loopback.ps1
2. 启动调试: npm run start

日志位置: $env:TEMP\OfficeAddins.log.txt
"@

    Show-Message $successMsg "安装成功"

    if (-not $Silent) {
        Read-Host "按 Enter 键退出"
    }

} catch {
    Write-Log ""
    Write-Log "========================================" "Red"
    Write-Log "✗ 安装失败" "Red"
    Write-Log "========================================" "Red"
    Write-Log ""
    Write-Log "错误: $_" "Red"
    Write-Log ""
    
    Show-Message "安装过程出错!`n`n错误信息: $_" "安装失败"
    
    if (-not $Silent) {
        Read-Host "按 Enter 键退出"
    }
    exit 1
}
