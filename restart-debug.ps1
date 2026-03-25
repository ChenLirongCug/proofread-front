# 完全重启Word插件调试
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "完全重启Word插件调试会话" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# 1. 关闭所有Word进程
Write-Host "1. 正在关闭Word进程..." -ForegroundColor Yellow
Get-Process WINWORD -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
Write-Host "   ✅ Word已关闭`n" -ForegroundColor Green

# 2. 关闭可能存在的dev server进程（端口3000）
Write-Host "2. 正在关闭旧的dev server..." -ForegroundColor Yellow
$port3000 = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
if ($port3000) {
    $port3000 | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
    Write-Host "   ✅ Dev server已关闭`n" -ForegroundColor Green
} else {
    Write-Host "   ℹ️  没有运行的dev server`n" -ForegroundColor Gray
}

# 3. 清除Office WebView缓存
Write-Host "3. 正在清除Office WebView缓存..." -ForegroundColor Yellow
$cachePath = "$env:LOCALAPPDATA\Microsoft\Office\16.0\Wef"
if (Test-Path $cachePath) {
    Remove-Item "$cachePath\*" -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "   ✅ 缓存已清除`n" -ForegroundColor Green
} else {
    Write-Host "   ℹ️  缓存目录不存在`n" -ForegroundColor Gray
}

# 4. 检查后端状态
Write-Host "4. 检查后端状态..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3001/health" -UseBasicParsing -TimeoutSec 3
    Write-Host "   ✅ 后端运行正常 (端口3001)`n" -ForegroundColor Green
} catch {
    Write-Host "   ❌ 后端未运行！" -ForegroundColor Red
    Write-Host "   请先启动后端: npm run dev`n" -ForegroundColor Yellow
    pause
    exit 1
}

# 5. 验证loopback exemption
Write-Host "5. 验证loopback exemption..." -ForegroundColor Yellow
$loopback = CheckNetIsolation LoopbackExempt -s | Select-String -Pattern "Microsoft.Win32WebViewHost"
if ($loopback) {
    Write-Host "   ✅ Loopback exemption已启用`n" -ForegroundColor Green
} else {
    Write-Host "   ⚠️  Loopback exemption未启用" -ForegroundColor Yellow
    Write-Host "   正在添加..." -ForegroundColor Yellow
    CheckNetIsolation LoopbackExempt -a -n=Microsoft.Win32WebViewHost_cw5n1h2txyewy
    Write-Host "   ✅ 已添加`n" -ForegroundColor Green
}

Write-Host "========================================" -ForegroundColor Green
Write-Host "准备工作完成！" -ForegroundColor Green
Write-Host "========================================`n" -ForegroundColor Green

Write-Host "现在请在VS Code中按 F5 启动调试`n" -ForegroundColor Cyan
Write-Host "启动后测试登录：" -ForegroundColor White
Write-Host "  账号: testuser" -ForegroundColor White
Write-Host "  密码: 123456`n" -ForegroundColor White

pause
