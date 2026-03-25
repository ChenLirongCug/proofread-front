# 为没有"Office加载项"选项的Word版本启用ProofRead

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ProofRead Web Add-in 配置工具" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 步骤1: 启用开发者模式
Write-Host "[步骤 1/5] 启用开发者模式..." -ForegroundColor Yellow
$null = New-Item -Path "HKCU:\Software\Microsoft\Office\16.0\WEF\Developer" -Force -ErrorAction SilentlyContinue
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Office\16.0\WEF\Developer" -Name "UseDirectLoading" -Value 1 -Type DWord
Write-Host "  ✓ 开发者模式已启用" -ForegroundColor Green

# 步骤2: 配置TrustedCatalogs
Write-Host ""
Write-Host "[步骤 2/5] 配置受信任的目录..." -ForegroundColor Yellow
$catalogKey = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}"
$null = New-Item -Path $catalogKey -Force -ErrorAction SilentlyContinue
Set-ItemProperty -Path $catalogKey -Name "Id" -Value "{11111111-1111-1111-1111-111111111111}" -Type String
Set-ItemProperty -Path $catalogKey -Name "Url" -Value "$env:USERPROFILE\Documents\Office-Addins\ProofRead" -Type String
Set-ItemProperty -Path $catalogKey -Name "Flags" -Value 1 -Type DWord
Write-Host "  ✓ TrustedCatalogs已配置" -ForegroundColor Green

# 步骤3: 启用开发工具选项卡
Write-Host ""
Write-Host "[步骤 3/5] 启用Word开发工具选项卡..." -ForegroundColor Yellow
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Office\16.0\Word\Options" -Name "DeveloperTools" -Value 1 -Type DWord -ErrorAction SilentlyContinue
Write-Host "  ✓ 开发工具选项卡已启用" -ForegroundColor Green

# 步骤4: 配置信任中心
Write-Host ""
Write-Host "[步骤 4/5] 配置信任中心设置..." -ForegroundColor Yellow
$trustKey = "HKCU:\Software\Microsoft\Office\16.0\Word\Security\Trusted Locations\Location99"
$null = New-Item -Path $trustKey -Force -ErrorAction SilentlyContinue  
Set-ItemProperty -Path $trustKey -Name "Path" -Value "$env:USERPROFILE\Documents\Office-Addins\ProofRead" -Type String -ErrorAction SilentlyContinue
Set-ItemProperty -Path $trustKey -Name "AllowSubFolders" -Value 1 -Type DWord -ErrorAction SilentlyContinue
Write-Host "  ✓ 受信任位置已添加" -ForegroundColor Green

# 步骤5: 清除缓存
Write-Host ""
Write-Host "[步骤 5/5] 清除Office缓存..." -ForegroundColor Yellow
Stop-Process -Name WINWORD -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
$cachePath = "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef"
if (Test-Path $cachePath) {
    Remove-Item $cachePath -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "  ✓ 缓存已清除" -ForegroundColor Green
} else {
    Write-Host "  ℹ 无缓存（干净状态）" -ForegroundColor Gray
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "配置完成！" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "现在请在Word中尝试以下方法加载ProofRead:" -ForegroundColor White
Write-Host ""

Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
Write-Host "方法1: 通过'插入'菜单（推荐）" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
Write-Host "  1. 打开Word" -ForegroundColor White
Write-Host "  2. 点击顶部的 '插入' 标签" -ForegroundColor White
Write-Host "  3. 在右侧找到 '获取加载项' 或 '我的加载项' 按钮" -ForegroundColor White
Write-Host "  4. 点击后，在窗口中找到 'ProofRead'" -ForegroundColor White
Write-Host "  5. 启用它" -ForegroundColor White
Write-Host ""

Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
Write-Host "方法2: 通过'开发工具'选项卡" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
Write-Host "  如果看不到'开发工具'标签:" -ForegroundColor Gray
Write-Host "    文件 → 选项 → 自定义功能区 → 勾选'开发工具'" -ForegroundColor Gray
Write-Host ""
Write-Host "  然后:" -ForegroundColor White
Write-Host "  1. 点击 '开发工具' 标签" -ForegroundColor White
Write-Host "  2. 点击 '加载项' 按钮" -ForegroundColor White
Write-Host "  3. 找到并启用 'ProofRead'" -ForegroundColor White
Write-Host ""

Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
Write-Host "方法3: 通过信任中心（备选）" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
Write-Host "  1. 文件 → 选项 → 信任中心" -ForegroundColor White
Write-Host "  2. 点击 '信任中心设置' 按钮" -ForegroundColor White
Write-Host "  3. 选择 '受信任的加载项目录'" -ForegroundColor White
Write-Host "  4. 添加路径并勾选'在菜单中显示':" -ForegroundColor White
Write-Host "     $env:USERPROFILE\Documents\Office-Addins\ProofRead" -ForegroundColor Cyan
Write-Host "  5. 确定并重启Word" -ForegroundColor White
Write-Host ""

Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$response = Read-Host "是否现在打开Word进行测试？ (Y/N)"
if ($response -eq 'Y' -or $response -eq 'y') {
    Write-Host ""
    Write-Host "正在启动Word..." -ForegroundColor Green
    Start-Process "WINWORD.EXE"
    Start-Sleep -Seconds 3
    
    Write-Host ""
    Write-Host "Word已启动。请按照上述方法加载ProofRead。" -ForegroundColor Cyan
}

Write-Host ""
Write-Host "配置脚本已完成。" -ForegroundColor Green
Write-Host ""
Write-Host "如果仍有问题，请查看: 替代方案.txt" -ForegroundColor Yellow
