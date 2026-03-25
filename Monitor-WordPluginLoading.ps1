# Real-time Word Plugin Loading Monitor
# Tracks why ProofRead plugin is not loading while XieZuoMao loads successfully

param(
    [string]$WordFilePath = ""
)

$ErrorActionPreference = "SilentlyContinue"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Word Plugin Loading Monitor" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Pre-launch Analysis
Write-Host "[Phase 1] PRE-LAUNCH ANALYSIS" -ForegroundColor Yellow
Write-Host "Time: $(Get-Date -Format 'HH:mm:ss')" -ForegroundColor Gray
Write-Host ""

# Check if Word is already running
$existingWord = Get-Process WINWORD -ErrorAction SilentlyContinue
if ($existingWord) {
    Write-Host "WARNING: Word is already running (PID: $($existingWord.Id))" -ForegroundColor Red
    $response = Read-Host "Close Word and continue? (Y/N)"
    if ($response -eq 'Y' -or $response -eq 'y') {
        Stop-Process -Name WINWORD -Force
        Start-Sleep -Seconds 2
        Write-Host "Word closed." -ForegroundColor Green
    } else {
        Write-Host "Monitoring cancelled." -ForegroundColor Yellow
        exit
    }
}

# Scan TrustedCatalogs
Write-Host "Scanning TrustedCatalogs registry..." -ForegroundColor White
$catalogPath = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs"
$registeredPlugins = @()

if (Test-Path $catalogPath) {
    $catalogs = Get-ChildItem $catalogPath
    
    foreach ($catalog in $catalogs) {
        $props = Get-ItemProperty $catalog.PSPath
        $guid = $catalog.PSChildName
        $url = $props.Url
        
        Write-Host "  Catalog: $guid" -ForegroundColor Cyan
        Write-Host "  Path: $url" -ForegroundColor Gray
        
        if (Test-Path $url) {
            $manifests = Get-ChildItem $url -Filter "*.xml"
            
            foreach ($manifest in $manifests) {
                try {
                    [xml]$xml = Get-Content $manifest.FullName -Encoding UTF8
                    $ns = New-Object System.Xml.XmlNamespaceManager($xml.NameTable)
                    $ns.AddNamespace("ov", "http://schemas.microsoft.com/office/appforoffice/1.1")
                    
                    $displayName = $xml.SelectSingleNode("//ov:DisplayName/@DefaultValue", $ns).Value
                    $id = $xml.SelectSingleNode("//ov:Id", $ns).InnerText
                    $version = $xml.SelectSingleNode("//ov:Version", $ns).InnerText
                    $sourceLocation = $xml.SelectSingleNode("//ov:SourceLocation/@DefaultValue", $ns).Value
                    
                    $pluginInfo = @{
                        Name = $displayName
                        Id = $id
                        Version = $version
                        ManifestFile = $manifest.FullName
                        SourceLocation = $sourceLocation
                        CatalogGUID = $guid
                    }
                    
                    $registeredPlugins += $pluginInfo
                    
                    Write-Host "    Found: $displayName" -ForegroundColor Green
                    Write-Host "      ID: $id" -ForegroundColor Gray
                    Write-Host "      Version: $version" -ForegroundColor Gray
                    Write-Host "      Source: $sourceLocation" -ForegroundColor Gray
                    
                    # Validate SourceLocation
                    if ($sourceLocation -like "~remoteAppUrl/*") {
                        $actualPath = $sourceLocation -replace "~remoteAppUrl/", "$($manifest.Directory.FullName)\"
                        if (Test-Path $actualPath) {
                            Write-Host "      Status: Source files accessible" -ForegroundColor Green
                        } else {
                            Write-Host "      ERROR: Source file missing: $actualPath" -ForegroundColor Red
                        }
                    } elseif ($sourceLocation -like "https://*") {
                        Write-Host "      Status: Remote URL (not validated)" -ForegroundColor Yellow
                    }
                    
                } catch {
                    Write-Host "    ERROR parsing $($manifest.Name): $_" -ForegroundColor Red
                }
            }
        } else {
            Write-Host "    WARNING: Directory does not exist!" -ForegroundColor Red
        }
        Write-Host ""
    }
} else {
    Write-Host "ERROR: TrustedCatalogs registry key not found!" -ForegroundColor Red
}

Write-Host "Total registered plugins: $($registeredPlugins.Count)" -ForegroundColor White
Write-Host ""

# Check Office cache
Write-Host "Checking Office cache..." -ForegroundColor White
$cachePath = "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef"
if (Test-Path $cachePath) {
    $cacheSize = (Get-ChildItem $cachePath -Recurse | Measure-Object -Property Length -Sum).Sum
    Write-Host "  Cache exists: $([math]::Round($cacheSize/1KB, 2)) KB" -ForegroundColor Yellow
    Write-Host "  Location: $cachePath" -ForegroundColor Gray
    Write-Host "  Recommendation: Clear cache if plugins not loading" -ForegroundColor Gray
} else {
    Write-Host "  No cache found (clean state)" -ForegroundColor Green
}
Write-Host ""

# Step 2: Launch Word
Write-Host "[Phase 2] LAUNCHING WORD" -ForegroundColor Yellow
Write-Host "Time: $(Get-Date -Format 'HH:mm:ss')" -ForegroundColor Gray
Write-Host ""

if ($WordFilePath -and (Test-Path $WordFilePath)) {
    Write-Host "Opening file: $WordFilePath" -ForegroundColor White
    $wordProcess = Start-Process "WINWORD.EXE" -ArgumentList "`"$WordFilePath`"" -PassThru
} else {
    Write-Host "Starting Word (no specific file)..." -ForegroundColor White
    $wordProcess = Start-Process "WINWORD.EXE" -PassThru
}

Write-Host "Process ID: $($wordProcess.Id)" -ForegroundColor Gray
Write-Host ""

# Wait for Word to initialize
Write-Host "Waiting for Word to initialize (10 seconds)..." -ForegroundColor White
Start-Sleep -Seconds 10

# Step 3: Post-launch Analysis
Write-Host "[Phase 3] POST-LAUNCH ANALYSIS" -ForegroundColor Yellow
Write-Host "Time: $(Get-Date -Format 'HH:mm:ss')" -ForegroundColor Gray
Write-Host ""

# Check Word COM object
Write-Host "Attempting to connect to Word COM object..." -ForegroundColor White
try {
    $word = [Runtime.InteropServices.Marshal]::GetActiveObject("Word.Application")
    Write-Host "  Connected successfully" -ForegroundColor Green
    Write-Host "  Version: $($word.Version)" -ForegroundColor Gray
    Write-Host "  Build: $($word.Build)" -ForegroundColor Gray
    
    # Try to enumerate loaded add-ins via COM
    Write-Host ""
    Write-Host "Checking loaded COM Add-ins..." -ForegroundColor White
    if ($word.COMAddIns) {
        $comAddIns = $word.COMAddIns
        Write-Host "  Found $($comAddIns.Count) COM add-in(s)" -ForegroundColor Cyan
        for ($i = 1; $i -le $comAddIns.Count; $i++) {
            $addin = $comAddIns.Item($i)
            Write-Host "    - $($addin.Description)" -ForegroundColor White
        }
    }
    
    # Release COM object
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
    
} catch {
    Write-Host "  Could not connect to Word COM (expected for Web Add-ins)" -ForegroundColor Yellow
    Write-Host "  Error: $_" -ForegroundColor Gray
}

Write-Host ""

# Step 4: User Verification
Write-Host "[Phase 4] MANUAL VERIFICATION REQUIRED" -ForegroundColor Yellow
Write-Host ""
Write-Host "Please check Word manually:" -ForegroundColor Cyan
Write-Host "  1. In Word, click File > Options" -ForegroundColor White
Write-Host "  2. Go to Add-ins section" -ForegroundColor White
Write-Host "  3. At bottom: Manage dropdown > Select 'Office Add-ins' > Click 'Go...'" -ForegroundColor White
Write-Host "  4. Check 'SHARED FOLDER' tab" -ForegroundColor White
Write-Host ""
Write-Host "Expected plugins to see:" -ForegroundColor Cyan
foreach ($plugin in $registeredPlugins) {
    Write-Host "  - $($plugin.Name) (ID: $($plugin.Id))" -ForegroundColor Green
}
Write-Host ""

# Wait for user input
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
$loadedPlugins = Read-Host "Which plugins do you see loaded in Word? (comma-separated names)"
Write-Host ""

# Analysis
Write-Host "[Phase 5] ROOT CAUSE ANALYSIS" -ForegroundColor Yellow
Write-Host ""

$loadedList = $loadedPlugins -split "," | ForEach-Object { $_.Trim() }

foreach ($registered in $registeredPlugins) {
    $isLoaded = $loadedList -contains $registered.Name
    
    if ($isLoaded) {
        Write-Host "LOADED: $($registered.Name)" -ForegroundColor Green
    } else {
        Write-Host "NOT LOADED: $($registered.Name)" -ForegroundColor Red
        Write-Host "  Possible reasons:" -ForegroundColor Yellow
        
        # Check manifest file
        if (Test-Path $registered.ManifestFile) {
            Write-Host "    [OK] Manifest exists: $($registered.ManifestFile)" -ForegroundColor Green
        } else {
            Write-Host "    [FAIL] Manifest missing: $($registered.ManifestFile)" -ForegroundColor Red
        }
        
        # Check source location
        if ($registered.SourceLocation -like "~remoteAppUrl/*") {
            $manifestDir = Split-Path $registered.ManifestFile
            $relPath = $registered.SourceLocation -replace "~remoteAppUrl/", ""
            $fullPath = Join-Path $manifestDir $relPath
            
            if (Test-Path $fullPath) {
                Write-Host "    [OK] Source file exists: $fullPath" -ForegroundColor Green
            } else {
                Write-Host "    [FAIL] Source file missing: $fullPath" -ForegroundColor Red
            }
        }
        
        # Check for common issues
        Write-Host "    [?] Check if plugin is disabled in Word settings" -ForegroundColor Yellow
        Write-Host "    [?] Check if manifest.xml has correct Office version requirements" -ForegroundColor Yellow
        Write-Host "    [?] Check if there are JavaScript errors in browser console (F12)" -ForegroundColor Yellow
    }
    Write-Host ""
}

# Detailed comparison
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "DETAILED COMPARISON" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Registered in TrustedCatalogs:" -ForegroundColor White
foreach ($p in $registeredPlugins) {
    Write-Host "  - $($p.Name)" -ForegroundColor Cyan
}
Write-Host ""
Write-Host "Actually loaded in Word:" -ForegroundColor White
foreach ($p in $loadedList) {
    Write-Host "  - $p" -ForegroundColor Green
}
Write-Host ""

# Generate diagnostic report
$reportPath = "c:\Users\chenl\OfficeAddinApps\ProofRead - 副本\plugin-loading-report.txt"
$report = @"
Word Plugin Loading Diagnostic Report
Generated: $(Get-Date)
========================================

REGISTERED PLUGINS:
$($registeredPlugins | ForEach-Object { "- $($_.Name) ($($_.Id))`n  Manifest: $($_.ManifestFile)`n  Source: $($_.SourceLocation)`n" } | Out-String)

LOADED PLUGINS (user reported):
$($loadedList | ForEach-Object { "- $_" } | Out-String)

NOT LOADED:
$($registeredPlugins | Where-Object { $loadedList -notcontains $_.Name } | ForEach-Object { "- $($_.Name)" } | Out-String)

RECOMMENDATIONS:
1. Verify all source files (HTML/JS/CSS) exist in manifest directory
2. Clear Office cache: Remove-Item "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef" -Recurse -Force
3. Check Word > File > Options > Trust Center > Trust Center Settings > Trusted Add-in Catalogs
4. Enable Developer tab in Word and check for JavaScript errors (F12)
5. Check if plugin is manually disabled in Word > Options > Add-ins

CACHE STATUS:
$(if (Test-Path "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef") { "Cache exists - recommend clearing" } else { "No cache" })

"@

$report | Out-File $reportPath -Encoding UTF8
Write-Host "Report saved to: $reportPath" -ForegroundColor Cyan
Write-Host ""
Write-Host "Monitoring complete." -ForegroundColor Green
