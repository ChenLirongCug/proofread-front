# ProofRead Plugin Diagnostics
$logFile = "$PSScriptRoot\plugin-diagnostics.log"
"" | Out-File $logFile -Encoding UTF8

function Write-Log($msg, $color="White") {
    Write-Host $msg -ForegroundColor $color
    Add-Content $logFile $msg -Encoding UTF8
}

Write-Log "=== ProofRead Plugin Diagnostics ===" "Cyan"
Write-Log ""

Write-Log "[Step 1] Check Registry" "Yellow"
$catalog = Get-ItemProperty "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" -ErrorAction SilentlyContinue
if ($catalog) {
    Write-Log "OK: Registry found" "Green"
    Write-Log "  Url: $($catalog.Url)"
    Write-Log "  Flags: $($catalog.Flags)"
} else {
    Write-Log "ERROR: Registry not found" "Red"
}
Write-Log ""

Write-Log "[Step 2] Check Files" "Yellow"
$dir = "$env:USERPROFILE\Documents\Office-Addins\ProofRead"
if (Test-Path $dir) {
    Write-Log "OK: Directory exists" "Green"
    $files = "manifest.xml","taskpane.html","taskpane.js","commands.html","commands.js"
    foreach ($f in $files) {
        if (Test-Path "$dir\$f") {
            Write-Log "  OK: $f" "Green"
        } else {
            Write-Log "  ERROR: $f missing" "Red"
        }
    }
} else {
    Write-Log "ERROR: Directory not found" "Red"
}
Write-Log ""

Write-Log "[Step 3] Validate manifest.xml" "Yellow"
$manifestPath = "$dir\manifest.xml"
if (Test-Path $manifestPath) {
    try {
        [xml]$xml = Get-Content $manifestPath -Encoding UTF8
        Write-Log "OK: manifest.xml is valid XML" "Green"
        Write-Log "  ID: $($xml.OfficeApp.Id)"
        Write-Log "  Name: $($xml.OfficeApp.DisplayName.DefaultValue)"
        Write-Log "  Host: $($xml.OfficeApp.Hosts.Host.Name)"
    } catch {
        Write-Log "ERROR: Invalid XML - $_" "Red"
    }
} else {
    Write-Log "ERROR: manifest.xml not found" "Red"
}
Write-Log ""

Write-Log "[Step 4] Check Word Process" "Yellow"
$word = Get-Process WINWORD -ErrorAction SilentlyContinue
if ($word) {
    Write-Log "WARNING: Word is running ($($word.Count) processes)" "Yellow"
    Write-Log "  Close all Word windows and try again"
} else {
    Write-Log "OK: No Word process running" "Green"
}
Write-Log ""

Write-Log "[Step 5] Check Office Cache" "Yellow"
$cache = "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef"
if (Test-Path $cache) {
    Write-Log "WARNING: Office cache exists" "Yellow"
    Write-Log "  Recommend clearing cache"
} else {
    Write-Log "OK: No cache" "Green"
}
Write-Log ""

Write-Log "[Step 6] Compare with other plugins" "Yellow"
$allCatalogs = Get-ChildItem "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs" -ErrorAction SilentlyContinue
$count = 0
foreach ($cat in $allCatalogs) {
    $props = Get-ItemProperty $cat.PSPath
    if (Test-Path $props.Url) {
        $xmls = Get-ChildItem $props.Url -Filter "*.xml" -ErrorAction SilentlyContinue
        foreach ($x in $xmls) {
            $count++
            $content = Get-Content $x.FullName -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
            if ($content -match "<DisplayName[^>]*DefaultValue=`"([^`"]*)`"") {
                Write-Log "Plugin $count : $($matches[1])" "Cyan"
                Write-Log "  Path: $($props.Url)"
            }
        }
    }
}
Write-Log "Total plugins found: $count"
Write-Log ""

Write-Log "=== CONCLUSION ===" "Cyan"
if ($catalog -and (Test-Path $manifestPath) -and -not $word) {
    Write-Log "Configuration looks correct!" "Green"
    Write-Log ""
    Write-Log "Recommended actions:" "Yellow"
    Write-Log "1. Clear Office cache:"
    Write-Log "   Remove-Item `"$cache`" -Recurse -Force -ErrorAction SilentlyContinue"
    Write-Log "2. Restart Word"
    Write-Log "3. Check for plugin button in Home tab"
} else {
    Write-Log "Issues detected - check log above" "Red"
}

Write-Log ""
Write-Log "Log saved to: $logFile"
Write-Host ""
Write-Host "=== Launching Word Monitoring ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Word will now start and load all registered plugins"
Write-Host ""
Write-Host "Observed plugins that should load:"
$catalogs = Get-ChildItem "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs" -ErrorAction SilentlyContinue
foreach ($cat in $catalogs) {
    $props = Get-ItemProperty $cat.PSPath
    if (Test-Path $props.Url) {
        $xmls = Get-ChildItem $props.Url -Filter "*.xml" -ErrorAction SilentlyContinue
        foreach ($x in $xmls) {
            $c = Get-Content $x.FullName -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
            if ($c -match '<DisplayName[^>]*DefaultValue="([^"]*)"') {
                Write-Host "  - $($matches[1])" -ForegroundColor Green
            }
        }
    }
}
Write-Host ""
Read-Host "Press Enter to start Word"
Start-Process "WINWORD.EXE"
Write-Host ""
Write-Host "Check Word for loaded plugins:"
Write-Host "  File -> Options -> Add-ins -> Manage: Office Add-ins -> Go"
Write-Host "  Click 'Shared Folder' tab"