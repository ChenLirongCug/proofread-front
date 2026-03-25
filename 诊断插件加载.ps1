# ProofRead 插件加载诊断工具
# 监控 Word 启动并记录插件加载过程

$logFile = "$PSScriptRoot\插件加载诊断日志.txt"
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

function Write-Log {
    param($Message, $Color = "White")
    $logMessage = "[$timestamp] $Message"
    Write-Host $logMessage -ForegroundColor $Color
    Add-Content -Path $logFile -Value $logMessage -Encoding UTF8
}

# 清空日志
"" | Out-File $logFile -Encoding UTF8
Write-Log "========================================" "Cyan"
Write-Log "ProofRead 插件加载诊断" "Cyan"
Write-Log "========================================" "Cyan"
Write-Log ""

# 步骤1: 检查注册表配置
Write-Log "【步骤1】检查注册表配置" "Yellow"
Write-Log "----------------------------------------"

$trustedCatalogs = Get-ChildItem "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs" -ErrorAction SilentlyContinue
if ($trustedCatalogs) {
    foreach ($catalog in $trustedCatalogs) {
        $props = Get-ItemProperty $catalog.PSPath
        Write-Log "找到 TrustedCatalog: $($catalog.PSChildName)" "Green"
        Write-Log "  路径: $($props.Url)"
        Write-Log "  标志: $($props.Flags)"
        
        # 检查目录是否存在
        if (Test-Path $props.Url) {
            Write-Log "  ✓ 目录存在" "Green"
            $xmlFiles = Get-ChildItem $props.Url -Filter "*.xml" -ErrorAction SilentlyContinue
            if ($xmlFiles) {
                foreach ($xml in $xmlFiles) {
                    Write-Log "  → manifest: $($xml.Name)"
                    
                    # 读取 manifest 内容
                    try {
                        $content = Get-Content $xml.FullName -Raw -Encoding UTF8
                        if ($content -match '<DisplayName[^>]*DefaultValue="([^"]*)"') {
                            Write-Log "    插件名称: $($matches[1])" "Cyan"
                        }
                        if ($content -match '<Id>([^<]+)</Id>') {
                            Write-Log "    插件ID: $($matches[1])"
                        }
                        if ($content -match '<Host\s+Name="([^"]+)"') {
                            Write-Log "    支持应用: $($matches[1])"
                        }
                        if ($content -match '<SourceLocation[^>]*DefaultValue="([^"]*)"') {
                            Write-Log "    源位置: $($matches[1])"
                        }
                    } catch {
                        Write-Log "    ✗ 解析失败: $_" "Red"
                    }
                }
            } else {
                Write-Log "  ✗ 目录中没有 XML 文件" "Red"
            }
        } else {
            Write-Log "  ✗ 目录不存在" "Red"
        }
        Write-Log ""
    }
} else {
    Write-Log "✗ 没有找到任何 TrustedCatalogs 注册表项" "Red"
}

# 检查 Developer 模式
$developers = Get-ChildItem "HKCU:\Software\Microsoft\Office\16.0\WEF\Developer" -ErrorAction SilentlyContinue
if ($developers) {
    Write-Log "【开发者模式】" "Yellow"
    foreach ($dev in $developers) {
        $props = Get-ItemProperty $dev.PSPath
        $manifestPath = $props.'(default)'
        Write-Log "插件 GUID: $($dev.PSChildName)" "Green"
        Write-Log "  Manifest: $manifestPath"
        if ($manifestPath -and (Test-Path $manifestPath)) {
            Write-Log "  ✓ Manifest 文件存在" "Green"
        } else {
            Write-Log "  ✗ Manifest 文件不存在" "Red"
        }
    }
    Write-Log ""
}

# 步骤2: 检查文件完整性
Write-Log "【步骤2】检查 ProofRead 文件" "Yellow"
Write-Log "----------------------------------------"
$proofReadDir = "$env:USERPROFILE\Documents\Office-Addins\ProofRead"
if (Test-Path $proofReadDir) {
    Write-Log "✓ ProofRead 目录存在: $proofReadDir" "Green"
    
    $requiredFiles = @(
        "manifest.xml",
        "taskpane.html",
        "taskpane.js",
        "commands.html",
        "commands.js"
    )
    
    foreach ($file in $requiredFiles) {
        $filePath = Join-Path $proofReadDir $file
        if (Test-Path $filePath) {
            $size = (Get-Item $filePath).Length
            Write-Log "  ✓ $file ($size 字节)" "Green"
        } else {
            Write-Log "  ✗ $file 缺失" "Red"
        }
    }
    
    # 检查 assets
    $assetsDir = Join-Path $proofReadDir "assets"
    if (Test-Path $assetsDir) {
        $assetCount = (Get-ChildItem $assetsDir).Count
        Write-Log "  ✓ assets 目录 ($assetCount 个文件)" "Green"
    } else {
        Write-Log "  ✗ assets 目录缺失" "Red"
    }
} else {
    Write-Log "✗ ProofRead 目录不存在: $proofReadDir" "Red"
}
Write-Log ""

# 步骤3: 验证 manifest.xml
Write-Log "【步骤3】验证 manifest.xml" "Yellow"
Write-Log "----------------------------------------"
$manifestPath = "$proofReadDir\manifest.xml"
if (Test-Path $manifestPath) {
    try {
        # 检查编码
        $bytes = [System.IO.File]::ReadAllBytes($manifestPath)
        if ($bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
            Write-Log "✓ UTF-8 BOM 编码" "Green"
        } elseif ($bytes[0] -eq 0xFF -and $bytes[1] -eq 0xFE) {
            Write-Log "⚠ UTF-16 LE 编码（可能有问题）" "Yellow"
        } else {
            Write-Log "✓ UTF-8 无 BOM 编码" "Green"
        }
        
        # 验证 XML 格式
        [xml]$manifest = Get-Content $manifestPath -Encoding UTF8
        Write-Log "✓ XML 格式有效" "Green"
        
        # 检查关键元素
        $id = $manifest.OfficeApp.Id
        $displayName = $manifest.OfficeApp.DisplayName.DefaultValue
        $host = $manifest.OfficeApp.Hosts.Host.Name
        
        Write-Log "  ID: $id"
        Write-Log "  名称: $displayName"
        Write-Log "  支持: $host"
        
        if ($host -ne "Document") {
            Write-Log "  ✗ Host 应该是 'Document' 而不是 '$host'" "Red"
        }
        
    } catch {
        Write-Log "✗ Manifest 验证失败: $_" "Red"
    }
} else {
    Write-Log "✗ manifest.xml 不存在" "Red"
}
Write-Log ""

# 步骤4: 检查 Office 缓存
Write-Log "【步骤4】检查 Office 缓存" "Yellow"
Write-Log "----------------------------------------"
$wefCache = "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef"
if (Test-Path $wefCache) {
    $cacheSize = (Get-ChildItem $wefCache -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    if ($cacheSize) {
        $cacheSizeMB = [math]::Round($cacheSize / 1MB, 2)
        Write-Log "Office WEF 缓存: $cacheSizeMB MB" "Yellow"
        Write-Log "⚠ 建议清除缓存后重试" "Yellow"
    }
} else {
    Write-Log "✓ 没有 WEF 缓存" "Green"
}
Write-Log ""

# 步骤5: 检查 Word 进程
Write-Log "【步骤5】检查 Word 进程" "Yellow"
Write-Log "----------------------------------------"
$wordProcesses = Get-Process -Name "WINWORD" -ErrorAction SilentlyContinue
if ($wordProcesses) {
    Write-Log "⚠ 发现 $($wordProcesses.Count) 个 Word 进程正在运行" "Yellow"
    Write-Log "  建议关闭所有 Word 窗口后重试" "Yellow"
    foreach ($proc in $wordProcesses) {
        Write-Log "  PID: $($proc.Id), 启动时间: $($proc.StartTime)"
    }
} else {
    Write-Log "✓ 没有 Word 进程运行" "Green"
}
Write-Log ""

# 步骤6: 对比写作猫配置
Write-Log "【步骤6】对比其他插件（如写作猫）" "Yellow"
Write-Log "----------------------------------------"
Write-Log "查找所有已注册的插件..."
$allCatalogs = Get-ChildItem "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs" -ErrorAction SilentlyContinue
$pluginCount = 0
foreach ($catalog in $allCatalogs) {
    $props = Get-ItemProperty $catalog.PSPath
    if (Test-Path $props.Url) {
        $xmls = Get-ChildItem $props.Url -Filter "*.xml" -ErrorAction SilentlyContinue
        foreach ($xml in $xmls) {
            $pluginCount++
            $content = Get-Content $xml.FullName -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
            if ($content -and $content -match '<DisplayName[^>]*DefaultValue="([^"]*)"') {
                $name = $matches[1]
                Write-Log "插件 $pluginCount : $name" "Cyan"
                Write-Log "  目录: $($props.Url)"
                Write-Log "  文件: $($xml.Name)"
                
                # 检查是否是网络加载
                if ($content -match '<SourceLocation[^>]*DefaultValue="([^"]*)"') {
                    $source = $matches[1]
                    if ($source -match "^https?://") {
                        Write-Log "  类型: 网络加载 ($source)" "Yellow"
                    } elseif ($source -match "^~remoteAppUrl") {
                        Write-Log "  类型: 本地加载 (~remoteAppUrl)" "Green"
                    } else {
                        Write-Log "  类型: 其他 ($source)"
                    }
                }
            }
        }
    }
}

if ($pluginCount -eq 0) {
    Write-Log "⚠ 没有找到任何已注册的插件" "Yellow"
} else {
    Write-Log "总共找到 $pluginCount 个插件" "Green"
}
Write-Log ""

# 诊断结论
Write-Log "========================================" "Cyan"
Write-Log "【诊断结论】" "Cyan"
Write-Log "========================================" "Cyan"

$issues = @()
$suggestions = @()

# 检查是否所有必需配置都存在
if (-not (Test-Path "$env:USERPROFILE\Documents\Office-Addins\ProofRead\manifest.xml")) {
    $issues += "manifest.xml 文件不存在"
    $suggestions += "重新运行安装程序"
}

if (-not (Get-ItemProperty "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" -ErrorAction SilentlyContinue)) {
    $issues += "注册表项不存在"
    $suggestions += "重新运行安装程序"
}

if ($wordProcesses) {
    $issues += "Word 进程正在运行"
    $suggestions += "关闭所有 Word 窗口"
}

if (Test-Path $wefCache) {
    $suggestions += "清除 Office 缓存: Remove-Item '$wefCache' -Recurse -Force"
}

if ($issues.Count -eq 0) {
    Write-Log "✓ 所有配置看起来都正确" "Green"
    Write-Log ""
    Write-Log "建议操作：" "Yellow"
    Write-Log "1. 完全关闭所有 Word 窗口"
    Write-Log "2. 清除 Office 缓存（运行下面的命令）："
    Write-Log "   Remove-Item '$wefCache' -Recurse -Force -ErrorAction SilentlyContinue"
    Write-Log "3. 重新启动 Word"
    Write-Log "4. 检查'开始'标签页是否有'芝麻放大镜'按钮"
} else {
    Write-Log "发现以下问题：" "Red"
    foreach ($issue in $issues) {
        Write-Log "  ✗ $issue" "Red"
    }
    Write-Log ""
    Write-Log "建议修复步骤：" "Yellow"
    foreach ($suggestion in $suggestions) {
        Write-Log "  → $suggestion" "Yellow"
    }
}

Write-Log ""
Write-Log "诊断日志已保存到: $logFile" "Cyan"
Write-Log "========================================" "Cyan"

# 提供快速修复选项
Write-Host ""
$response = Read-Host "是否要自动清除 Office 缓存并准备启动 Word？(Y/N)"
if ($response -eq 'Y' -or $response -eq 'y') {
    Write-Host "正在清除 Office 缓存..." -ForegroundColor Yellow
    Remove-Item "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef" -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "✓ 缓存已清除" -ForegroundColor Green
    
    Write-Host ""
    Write-Host "请手动启动 Word 并检查插件是否出现" -ForegroundColor Cyan
    Write-Host "如果仍然没有显示，请查看日志文件：" -ForegroundColor Cyan
    Write-Host $logFile -ForegroundColor Yellow
}
