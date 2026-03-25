@echo off
REM 网络请求失败诊断脚本
REM 自动测试所有可能的问题

setlocal enabledelayedexpansion

echo.
echo ==========================================
echo   Dify API 网络请求诊断工具
echo ==========================================
echo.

REM 诊断 1：测试网络连接
echo [诊断 1] 测试与 123.56.67.218 的网络连接
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ping -n 1 123.56.67.218 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo ✓ 网络连接正常
) else (
    echo ✗ 网络连接失败
    echo   原因：可能无法访问 123.56.67.218
    echo   检查：防火墙、路由、DNS 设置
)
echo.

REM 诊断 2：测试 HTTPS 连接
echo [诊断 2] 测试 HTTPS 连接
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
curl -s -k https://www.md-yk.com:4443 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo ✓ HTTPS 连接成功
) else (
    echo ✗ HTTPS 连接失败
    echo   原因：可能无法连接到 https://www.md-yk.com:4443
    echo   检查：防火墙、URL 正确性、服务是否启动
)
echo.

REM 诊断 3：检查本地开发服务
echo [诊断 3] 尝试连接本地开发服务
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
curl -s -k https://localhost:3000 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo ✓ 本地 Webpack 开发服务正在运行
) else (
    echo ✗ 本地开发服务未运行
    echo   解决：运行 npm run start 或 npm run dev-server
)
echo.

REM 诊断 4：测试 API 端点
echo [诊断 4] 测试 /api/dify/chat-messages 端点
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

echo 尝试连接 localhost:3000 的 API...
curl -s -X POST https://localhost:3000/api/dify/chat-messages ^
  -H "Content-Type: application/json" ^
  -d "{\"query\":\"test\",\"user\":\"test\"}" ^
  -k 2>nul >temp_response.txt

if %ERRORLEVEL% EQU 0 (
    echo ✓ API 响应成功
    echo 响应内容预览：
    type temp_response.txt
    del temp_response.txt
) else (
    echo ✗ API 请求失败
    echo   检查：
    echo   1. 后端服务是否启动
    echo   2. /api/dify/chat-messages 路由是否存在
    echo   3. CORS 是否正确配置
    del temp_response.txt 2>nul
)
echo.

REM 诊断 5：检查听端口
echo [诊断 5] 检查本地监听端口
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
echo 检查端口 3000 (Webpack 开发服务)：
netstat -ano | findstr :3000 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo ✓ 端口 3000 正在监听
) else (
    echo ✗ 端口 3000 未监听
)

echo 检查端口 4443 (后端 API)：
netstat -ano | findstr :4443 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo ✓ 端口 4443 正在监听  
) else (
    echo ✗ 端口 4443 未监听
)
echo.

REM 诊断总结
echo ==========================================
echo 诊断总结
echo ==========================================
echo.
echo 根据上面的诊断结果：
echo.
echo 如果全部失败：
echo   1. 网络连接失败
echo   2. 防火墙可能阻止了连接
echo   3. 检查网络配置和 DNS
echo.
echo 如果 3000 正常但 API 失败：
echo   1. 后端服务未正确启动
echo   2. 代理配置有问题  
echo   3. CORS 未正确配置
echo.
echo 如果 4443 未监听：
echo   1. 后端服务未启动
echo   2. 启动后端：npm run dev 或 npm run start
echo.
echo 推荐操作：
echo   1. 运行：npm run stop
echo   2. 运行：npm run start -- desktop --app word
echo   3. 等待服务完全启动
echo   4. 在 Word 中重新尝试
echo.
pause
