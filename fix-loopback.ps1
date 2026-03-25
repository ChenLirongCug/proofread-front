# Fix Loopback Exemption for Office Add-ins
# This script must be run as Administrator

Write-Host "正在为 Microsoft Edge WebView 添加 localhost loopback 豁免..." -ForegroundColor Cyan

try {
    # Add loopback exemption for Edge WebView
    CheckNetIsolation LoopbackExempt -a -n="Microsoft.Win32WebViewHost_cw5n1h2txyewy"
    
    Write-Host ""
    Write-Host " Loopback 豁免添加成功！" -ForegroundColor Green
    Write-Host ""
    Write-Host "现在请关闭 Word 并重新运行调试任务。" -ForegroundColor Yellow
} catch {
    Write-Host ""
    Write-Host " 失败: $_" -ForegroundColor Red
    Write-Host ""
    Write-Host "请确保以管理员身份运行此脚本。" -ForegroundColor Yellow
}

Write-Host ""
Read-Host "按 Enter 键关闭"
