# 以管理员权限启用Office Add-in的localhost访问
# 必须以管理员身份运行PowerShell

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "启用Office Add-in Localhost访问权限" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# 检查管理员权限
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "❌ 错误: 需要管理员权限" -ForegroundColor Red
    Write-Host "请右键点击PowerShell，选择'以管理员身份运行'，然后再执行此脚本`n" -ForegroundColor Yellow
    pause
    exit 1
}

Write-Host "✅ 已获得管理员权限`n" -ForegroundColor Green

# 启用loopback exemption
Write-Host "正在为Microsoft Edge WebView启用loopback..." -ForegroundColor Yellow
& CheckNetIsolation LoopbackExempt -a -n=Microsoft.Win32WebViewHost_cw5n1h2txyewy

Write-Host "`n正在为Microsoft Edge添加loopback..." -ForegroundColor Yellow
& CheckNetIsolation LoopbackExempt -a -n=Microsoft.MicrosoftEdge_8wekyb3d8bbwe

Write-Host "`n正在为Office添加loopback..." -ForegroundColor Yellow
& CheckNetIsolation LoopbackExempt -a -n=Microsoft.Office.Desktop_8wekyb3d8bbwe

Write-Host "`n当前loopback豁免列表：" -ForegroundColor Cyan
& CheckNetIsolation LoopbackExempt -s | Select-String -Pattern "Microsoft\.(Win32WebViewHost|MicrosoftEdge|Office)"

Write-Host "`n========================================" -ForegroundColor Green
Write-Host "✅ 完成！现在可以重新启动Word插件调试" -ForegroundColor Green
Write-Host "========================================`n" -ForegroundColor Green

pause
