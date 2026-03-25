# ProofRead Word Addin - Installation Script
# Automatically configure and enable the add-in

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead Word Addin - Installation" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check administrator privileges
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[ERROR] Administrator rights required!" -ForegroundColor Red
    Write-Host "Please right-click install.bat and select 'Run as administrator'" -ForegroundColor Yellow
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "[1/5] Detecting Word version..." -ForegroundColor Cyan
$officeVersions = @("16.0", "15.0")
$officeVersion = $null
foreach ($version in $officeVersions) {
    if (Test-Path "HKCU:\Software\Microsoft\Office\$version\Word") {
        $officeVersion = $version
        break
    }
}

if (-not $officeVersion) {
    Write-Host "[ERROR] Office 2013+ not detected!" -ForegroundColor Red
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Detected Office $officeVersion" -ForegroundColor Green
Write-Host ""

Write-Host "[2/5] Closing Word..." -ForegroundColor Cyan
Get-Process -Name "WINWORD" -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 1
Write-Host "Done" -ForegroundColor Green
Write-Host ""

Write-Host "[3/5] Creating shared folder..." -ForegroundColor Cyan
$sharedFolder = "$env:USERPROFILE\Documents\Office-Addins\ProofRead"
if (-not (Test-Path $sharedFolder)) {
    New-Item -Path $sharedFolder -ItemType Directory -Force | Out-Null
}
Write-Host "Folder created: $sharedFolder" -ForegroundColor Green
Write-Host ""

Write-Host "[4/5] Downloading manifest file..." -ForegroundColor Cyan
$manifestUrl = "https://www.md-yk.com:4443/manifest-production.xml"
$manifestPath = "$sharedFolder\manifest.xml"

try {
    # Download manifest file
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
    $webClient = New-Object System.Net.WebClient
    $webClient.DownloadFile($manifestUrl, $manifestPath)
    Write-Host "Manifest downloaded successfully" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Failed to download manifest: $_" -ForegroundColor Red
    Write-Host "Please check your internet connection" -ForegroundColor Yellow
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host ""

Write-Host "[5/5] Registering shared folder..." -ForegroundColor Cyan
$catalogPath = "HKCU:\Software\Microsoft\Office\$officeVersion\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}"
if (-not (Test-Path $catalogPath)) {
    New-Item -Path $catalogPath -Force | Out-Null
}
Set-ItemProperty -Path $catalogPath -Name "Id" -Value "{11111111-1111-1111-1111-111111111111}" -Type String
Set-ItemProperty -Path $catalogPath -Name "Url" -Value $sharedFolder -Type String
Set-ItemProperty -Path $catalogPath -Name "Flags" -Value 1 -Type DWord

Write-Host "Shared folder registered successfully" -ForegroundColor Green
Write-Host ""

Write-Host "========================================" -ForegroundColor Green
Write-Host "Installation Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

Write-Host "How to use:" -ForegroundColor Cyan
Write-Host "  1. Open Microsoft Word" -ForegroundColor Yellow
Write-Host "  2. Click Insert -> My Add-ins" -ForegroundColor Yellow
Write-Host "  3. Go to SHARED FOLDER tab" -ForegroundColor Yellow
Write-Host "  4. You will see 'ProofRead' - click Add" -ForegroundColor Yellow
Write-Host ""

Write-Host "Installation Details:" -ForegroundColor Cyan
Write-Host "  Shared Folder: $sharedFolder" -ForegroundColor Gray
Write-Host "  Manifest File: $manifestPath" -ForegroundColor Gray
Write-Host "  Server URL: https://www.md-yk.com:4443" -ForegroundColor Gray
Write-Host ""

Write-Host "Test Account:" -ForegroundColor Cyan
Write-Host "  Username: testuser" -ForegroundColor Yellow
Write-Host "  Password: Test1234!" -ForegroundColor Yellow
Write-Host ""

Write-Host "Features:" -ForegroundColor Cyan
Write-Host "  - Sentence-by-sentence proofreading" -ForegroundColor Green
Write-Host "  - Real-time progress display" -ForegroundColor Green
Write-Host "  - Auto-update to latest version" -ForegroundColor Green
Write-Host ""

Write-Host "Technical Support:" -ForegroundColor Gray
Write-Host "  Chen Lirong - WeChat 15001168567" -ForegroundColor Gray
Write-Host ""

$response = Read-Host "Launch Word now? (Y/N)"
if ($response -eq "Y" -or $response -eq "y") {
    Write-Host ""
    Write-Host "Starting Word..." -ForegroundColor Cyan
    Start-Process "winword.exe"
    Start-Sleep -Seconds 2
    Write-Host "Word launched!" -ForegroundColor Green
}

Write-Host ""
Read-Host "Press Enter to close this window"
