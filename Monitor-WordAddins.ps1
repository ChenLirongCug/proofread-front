# Office Add-ins Loading Monitor
# This script shows how Word loads add-ins like "XieZuoMao"

param(
    [switch]$Detailed
)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Office Add-ins Loading Monitor" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Registry Scan
Write-Host "[Step 1] Word reads TrustedCatalogs from Registry" -ForegroundColor Yellow
Write-Host "Path: HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs" -ForegroundColor Gray
Write-Host ""

$catalogPath = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs"
$catalogs = @()

if (Test-Path $catalogPath) {
    $catalogKeys = Get-ChildItem $catalogPath -ErrorAction SilentlyContinue
    
    foreach ($key in $catalogKeys) {
        $props = Get-ItemProperty $key.PSPath
        $catalogInfo = @{
            GUID = $key.PSChildName
            Url = $props.Url
            Manifests = @()
        }
        
        # Step 2: Directory Scan
        if (Test-Path $props.Url) {
            $xmlFiles = Get-ChildItem $props.Url -Filter "*.xml" -ErrorAction SilentlyContinue
            
            foreach ($xmlFile in $xmlFiles) {
                # Step 3: Manifest Parse
                try {
                    $content = Get-Content $xmlFile.FullName -Raw -Encoding UTF8
                    
                    # Extract DisplayName
                    $displayName = "Unknown"
                    if ($content -match '<DisplayName[^>]*DefaultValue="([^"]*)"') {
                        $displayName = $matches[1]
                    }
                    
                    # Extract ID
                    $id = "Unknown"
                    if ($content -match '<Id>([^<]+)</Id>') {
                        $id = $matches[1]
                    }
                    
                    # Extract SourceLocation
                    $sourceLocation = "Unknown"
                    if ($content -match 'SourceLocation="([^"]*)"') {
                        $sourceLocation = $matches[1]
                    }
                    
                    $catalogInfo.Manifests += @{
                        File = $xmlFile.Name
                        DisplayName = $displayName
                        Id = $id
                        SourceLocation = $sourceLocation
                    }
                } catch {
                    Write-Host "  [Warning] Failed to parse: $($xmlFile.Name)" -ForegroundColor Red
                }
            }
        }
        
        $catalogs += $catalogInfo
    }
}

Write-Host "Found $($catalogs.Count) TrustedCatalog(s):" -ForegroundColor Green
Write-Host ""

foreach ($catalog in $catalogs) {
    Write-Host "Catalog GUID: $($catalog.GUID)" -ForegroundColor White
    Write-Host "Directory: $($catalog.Url)" -ForegroundColor Gray
    
    if ($catalog.Manifests.Count -eq 0) {
        Write-Host "  [No manifests found]" -ForegroundColor Red
    } else {
        foreach ($manifest in $catalog.Manifests) {
            Write-Host ""
            Write-Host "  Manifest: $($manifest.File)" -ForegroundColor Cyan
            Write-Host "    Display Name: $($manifest.DisplayName)" -ForegroundColor Green
            Write-Host "    ID: $($manifest.Id)" -ForegroundColor Gray
            Write-Host "    Source: $($manifest.SourceLocation)" -ForegroundColor Gray
        }
    }
    Write-Host ""
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "[Step 4] Office Decides Which to Load" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Office will load add-ins that meet these criteria:" -ForegroundColor White
Write-Host "  1. Valid manifest XML structure" -ForegroundColor Gray
Write-Host "  2. SourceLocation is accessible (~remoteAppUrl or https://)" -ForegroundColor Gray
Write-Host "  3. User has enabled the add-in (first-time approval)" -ForegroundColor Gray
Write-Host "  4. No security/trust issues" -ForegroundColor Gray
Write-Host ""

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "[Step 5] Start Word to See Results" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$response = Read-Host "Start Word now? (Y/N)"
if ($response -eq 'Y' -or $response -eq 'y') {
    Write-Host ""
    Write-Host "Starting Word..." -ForegroundColor Green
    Start-Process "WINWORD.EXE"
    Start-Sleep -Seconds 3
    
    Write-Host ""
    Write-Host "To verify loaded add-ins in Word:" -ForegroundColor Cyan
    Write-Host "  1. Click File > Options" -ForegroundColor White
    Write-Host "  2. Select Add-ins" -ForegroundColor White
    Write-Host "  3. At bottom: Manage: Office Add-ins > Go" -ForegroundColor White
    Write-Host "  4. Check 'Shared Folder' tab" -ForegroundColor White
    Write-Host ""
    Write-Host "All manifests listed above should appear there." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Monitoring complete." -ForegroundColor Green
