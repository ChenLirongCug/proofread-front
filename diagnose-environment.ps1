# ProofRead - Development Environment Diagnostic Tool
# Check all configuration status to help troubleshoot issues

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead - Environment Diagnostic Tool" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$issues = @()
$warnings = @()

#region Function Definitions

function Test-Administrator {
    $currentUser = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
    return $currentUser.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-OfficeVersion {
    $versions = @("16.0", "15.0", "14.0")
    foreach ($ver in $versions) {
        if (Test-Path "HKCU:\Software\Microsoft\Office\$ver\Word") {
            return $ver
        }
    }
    return $null
}

function Get-ManifestId {
    param([string]$ManifestPath)
    try {
        if (Test-Path $ManifestPath) {
            [xml]$manifest = Get-Content $ManifestPath -Encoding UTF8
            return $manifest.OfficeApp.Id
        }
    } catch {}
    return $null
}

#endregion

# Determine project path (supports EXE runtime)
$projectPath = $PSScriptRoot
if (-not $projectPath -or -not (Test-Path "$projectPath\package.json")) {
    $projectPath = Get-Location
    if (-not (Test-Path "$projectPath\package.json")) {
        Write-Host "Error: Project directory not found" -ForegroundColor Red
        Write-Host "Please run this program in the project root directory" -ForegroundColor Yellow
        Write-Host "(directory containing package.json)" -ForegroundColor Gray
        Read-Host "Press Enter to exit"
        exit 1
    }
}
Set-Location $projectPath
Write-Host "Project Path: $projectPath" -ForegroundColor Gray
Write-Host ""

# 1. Check Administrator Privileges
Write-Host "[1] Administrator Privileges" -ForegroundColor Cyan
$isAdmin = Test-Administrator
if ($isAdmin) {
    Write-Host "   OK Running as Administrator" -ForegroundColor Green
} else {
    Write-Host "   WARN Non-administrator mode (some features limited)" -ForegroundColor Yellow
    $warnings += "Recommend running as Administrator to enable Loopback exemption"
}
Write-Host ""

# 2. Check Node.js
Write-Host "[2] Node.js Environment" -ForegroundColor Cyan
try {
    $nodeVersion = node --version 2>$null
    $npmVersion = npm --version 2>$null
    if ($nodeVersion) {
        Write-Host "   OK Node.js: $nodeVersion" -ForegroundColor Green
        Write-Host "   OK npm: $npmVersion" -ForegroundColor Green
    } else {
        Write-Host "   ERROR Node.js not installed" -ForegroundColor Red
        $issues += "Please install Node.js LTS version: https://nodejs.org/"
    }
} catch {
    Write-Host "   ERROR Node.js not installed or not added to PATH" -ForegroundColor Red
    $issues += "Please install Node.js LTS version"
}
Write-Host ""

# 3. Check Office Version
Write-Host "[3] Office Version" -ForegroundColor Cyan
$officeVersion = Get-OfficeVersion
if ($officeVersion) {
    $versionName = switch ($officeVersion) {
        "16.0" { "Office 2016/2019/365" }
        "15.0" { "Office 2013" }
        "14.0" { "Office 2010" }
        default { "Office $officeVersion" }
    }
    Write-Host "   OK Detected: $versionName" -ForegroundColor Green
    Write-Host "   OK Registry version: $officeVersion" -ForegroundColor Green
} else {
    Write-Host "   ERROR Office installation not detected" -ForegroundColor Red
    $issues += "Requires Office 2013 or higher"
}
Write-Host ""

# 4. Check Project Files
Write-Host "[4] Project Files" -ForegroundColor Cyan

# Check package.json
if (Test-Path "$projectPath\package.json") {
    Write-Host "   OK package.json exists" -ForegroundColor Green
} else {
    Write-Host "   ERROR package.json not found" -ForegroundColor Red
    $issues += "Missing package.json"
}

# Check node_modules
if (Test-Path "$projectPath\node_modules") {
    Write-Host "   OK node_modules exists" -ForegroundColor Green
    
    # Count packages
    $packageCount = (Get-ChildItem "$projectPath\node_modules" -Directory).Count
    Write-Host "   OK Installed packages: $packageCount" -ForegroundColor Gray
} else {
    Write-Host "   WARN node_modules not found" -ForegroundColor Yellow
    $warnings += "Run 'npm install' to install dependencies"
}

# Check manifest file
$manifestFiles = @("manifest.xml", "manifest-production.xml")
$foundManifest = $null
foreach ($mf in $manifestFiles) {
    if (Test-Path "$projectPath\$mf") {
        $foundManifest = $mf
        Write-Host "   OK $mf exists" -ForegroundColor Green
        break
    }
}
if (-not $foundManifest) {
    Write-Host "   ERROR No manifest file found" -ForegroundColor Red
    $issues += "Missing manifest.xml"
}
Write-Host ""

# 5. Check Developer Registration
if ($officeVersion -and $foundManifest) {
    Write-Host "[5] Developer Registration" -ForegroundColor Cyan
    
    $manifestPath = Join-Path $projectPath $foundManifest
    $addinId = Get-ManifestId -ManifestPath $manifestPath
    
    if ($addinId) {
        Write-Host "   OK Add-in ID: $addinId" -ForegroundColor Green
        
        # Check registry
        $devPath = "HKCU:\Software\Microsoft\Office\$officeVersion\WEF\Developer\$addinId"
        if (Test-Path $devPath) {
            Write-Host "   OK Registered in Developer mode" -ForegroundColor Green
            
            # Check manifest path
            try {
                $regManifestPath = (Get-ItemProperty -Path $devPath).'(Default)'
                if (Test-Path $regManifestPath) {
                    Write-Host "   OK Manifest path: $regManifestPath" -ForegroundColor Gray
                } else {
                    Write-Host "   WARN Registered manifest not found: $regManifestPath" -ForegroundColor Yellow
                    $warnings += "Registered manifest path invalid, re-run installation"
                }
            } catch {
                Write-Host "   WARN Cannot read registry manifest path" -ForegroundColor Yellow
            }
        } else {
            Write-Host "   WARN Not registered in Developer mode" -ForegroundColor Yellow
            $warnings += "Run installation script to register add-in"
        }
    } else {
        Write-Host "   ERROR Cannot read Add-in ID from manifest" -ForegroundColor Red
        $issues += "Manifest file may be corrupted"
    }
} else {
    Write-Host "[5] Developer Registration" -ForegroundColor Cyan
    Write-Host "   SKIP Cannot check (Office or manifest not found)" -ForegroundColor Gray
}
Write-Host ""

# 6. Check Loopback Exemption
Write-Host "[6] Loopback Exemption Status" -ForegroundColor Cyan
try {
    $loopbackOutput = CheckNetIsolation.exe LoopbackExempt -s 2>&1 | Out-String
    if ($loopbackOutput -match "microsoft.win32webviewhost") {
        Write-Host "   OK Loopback exemption configured" -ForegroundColor Green
    } else {
        Write-Host "   WARN Loopback exemption not found" -ForegroundColor Yellow
        $warnings += "Run enable-loopback.ps1 as Administrator to configure"
    }
} catch {
    Write-Host "   WARN Cannot check loopback status" -ForegroundColor Yellow
}
Write-Host ""

# 7. Check Port Availability
Write-Host "[7] Port Check" -ForegroundColor Cyan
$ports = @(3000, 3001)
foreach ($port in $ports) {
    try {
        $connection = Test-NetConnection -ComputerName localhost -Port $port -WarningAction SilentlyContinue
        if ($connection.TcpTestSucceeded) {
            Write-Host "   OK Port $port is in use (dev server may be running)" -ForegroundColor Yellow
        } else {
            Write-Host "   OK Port $port is available" -ForegroundColor Green
        }
    } catch {
        Write-Host "   OK Port $port is available" -ForegroundColor Green
    }
}
Write-Host ""

# Summary
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Diagnostic Summary" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

if ($issues.Count -eq 0 -and $warnings.Count -eq 0) {
    Write-Host "OK Everything looks good!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Cyan
    Write-Host "  1. Run as Administrator: .\enable-loopback.ps1" -ForegroundColor White
    Write-Host "  2. Start dev server: npm run start" -ForegroundColor White
    Write-Host "  3. Or use: Double-click '启动开发调试.bat'" -ForegroundColor White
} else {
    if ($issues.Count -gt 0) {
        Write-Host "ERRORS FOUND ($($issues.Count)):" -ForegroundColor Red
        foreach ($issue in $issues) {
            Write-Host "  X $issue" -ForegroundColor Red
        }
        Write-Host ""
    }
    
    if ($warnings.Count -gt 0) {
        Write-Host "WARNINGS ($($warnings.Count)):" -ForegroundColor Yellow
        foreach ($warning in $warnings) {
            Write-Host "  ! $warning" -ForegroundColor Yellow
        }
        Write-Host ""
    }
    
    Write-Host "Recommended actions:" -ForegroundColor Cyan
    if ($issues.Count -gt 0) {
        Write-Host "  1. Fix the errors listed above" -ForegroundColor White
        Write-Host "  2. Re-run this diagnostic tool" -ForegroundColor White
    } else {
        Write-Host "  1. Address warnings if needed" -ForegroundColor White
        Write-Host "  2. Try running the installation script" -ForegroundColor White
    }
}

Write-Host ""
Write-Host "For more help, see:" -ForegroundColor Gray
Write-Host "  - README.md" -ForegroundColor Gray
Write-Host "  - 闪退问题修复说明.md" -ForegroundColor Gray
Write-Host ""

Read-Host "Press Enter to exit"
