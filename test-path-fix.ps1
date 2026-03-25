# 快速测试脚本 - 验证路径修复
# 此脚本验证所有关键脚本的路径检测是否正常工作

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead - Path Fix Verification" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$testResults = @()

function Test-ScriptPathDetection {
    param(
        [string]$ScriptPath,
        [string]$ScriptName
    )
    
    Write-Host "Testing: $ScriptName" -ForegroundColor Cyan
    
    if (-not (Test-Path $ScriptPath)) {
        Write-Host "  ERROR: Script not found: $ScriptPath" -ForegroundColor Red
        return $false
    }
    
    # Read script content
    $content = Get-Content $ScriptPath -Raw
    
    # Check for proper path detection
    $hasPathDetection = $content -match '\$projectPath = \$PSScriptRoot' -and 
                       ($content -match 'Get-Location' -or $content -match 'if \(-not \$projectPath')
    
    if ($hasPathDetection) {
        Write-Host "  OK: Has proper path detection" -ForegroundColor Green
        $script:testResults += @{Name = $ScriptName; Status = "PASS"}
        return $true
    } else {
        Write-Host "  WARN: May not have proper path detection" -ForegroundColor Yellow
        $script:testResults += @{Name = $ScriptName; Status = "WARN"}
        return $false
    }
}

# Test all critical scripts
Write-Host "Checking PowerShell scripts..." -ForegroundColor Cyan
Write-Host ""

Test-ScriptPathDetection ".\quick-install.ps1" "quick-install.ps1"
Test-ScriptPathDetection ".\setup-dev-environment.ps1" "setup-dev-environment.ps1"
Test-ScriptPathDetection ".\start-debug.ps1" "start-debug.ps1"
Test-ScriptPathDetection ".\diagnose-environment.ps1" "diagnose-environment.ps1"

Write-Host ""
Write-Host "Checking BAT files..." -ForegroundColor Cyan
Write-Host ""

# Check BAT files for cd /d
$batFiles = @(
    @{Path = ".\安装开发环境.bat"; Name = "安装开发环境.bat"},
    @{Path = ".\启动开发调试.bat"; Name = "启动开发调试.bat"},
    @{Path = ".\诊断环境.bat"; Name = "诊断环境.bat"}
)

foreach ($bat in $batFiles) {
    Write-Host "Testing: $($bat.Name)" -ForegroundColor Cyan
    
    if (Test-Path $bat.Path) {
        $content = Get-Content $bat.Path -Raw
        if ($content -match 'cd /d "%~dp0"') {
            Write-Host "  OK: Has directory change" -ForegroundColor Green
            $testResults += @{Name = $bat.Name; Status = "PASS"}
        } else {
            Write-Host "  WARN: May not change to correct directory" -ForegroundColor Yellow
            $testResults += @{Name = $bat.Name; Status = "WARN"}
        }
    } else {
        Write-Host "  ERROR: File not found" -ForegroundColor Red
        $testResults += @{Name = $bat.Name; Status = "FAIL"}
    }
}

# Summary
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Test Summary" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$passed = ($testResults | Where-Object { $_.Status -eq "PASS" }).Count
$warned = ($testResults | Where-Object { $_.Status -eq "WARN" }).Count
$failed = ($testResults | Where-Object { $_.Status -eq "FAIL" }).Count

Write-Host "Total tests: $($testResults.Count)" -ForegroundColor White
Write-Host "Passed: $passed" -ForegroundColor Green
if ($warned -gt 0) { Write-Host "Warnings: $warned" -ForegroundColor Yellow }
if ($failed -gt 0) { Write-Host "Failed: $failed" -ForegroundColor Red }

Write-Host ""
if ($failed -eq 0 -and $warned -eq 0) {
    Write-Host "OK All scripts have proper path handling!" -ForegroundColor Green
    Write-Host ""
    Write-Host "The 'system cannot find the path' error should be fixed." -ForegroundColor Green
    Write-Host ""
    Write-Host "To verify:" -ForegroundColor Cyan
    Write-Host "  1. Run '.\安装开发环境.bat'" -ForegroundColor White
    Write-Host "  2. Or run '.\诊断环境.bat'" -ForegroundColor White
} else {
    Write-Host "Some issues detected. Please review warnings/errors above." -ForegroundColor Yellow
}

Write-Host ""
Read-Host "Press Enter to exit"
