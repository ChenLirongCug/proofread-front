@echo off
chcp 65001 >nul
echo.
echo ========================================
echo 添加 Loopback 豁免（需要管理员权限）
echo ========================================
echo.

REM 检查管理员权限
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [✓] 检测到管理员权限
    echo.
) else (
    echo [✗] 错误：需要管理员权限！
    echo.
    echo 请按以下步骤操作：
    echo 1. 右键点击此批处理文件
    echo 2. 选择"以管理员身份运行"
    echo.
    pause
    exit /b 1
)

echo [进行中] 正在添加 Loopback 豁免...
echo.

CheckNetIsolation LoopbackExempt -a -n="Microsoft.Win32WebViewHost_cw5n1h2txyewy"

if %errorLevel% == 0 (
    echo.
    echo [✓] Loopback 豁免添加成功！
    echo.
    echo 现在请：
    echo 1. 关闭此窗口
    echo 2. 在 VS Code 中运行"Stop Debug"任务
    echo 3. 重新运行"Debug: Word Desktop"任务
    echo 4. 测试右键菜单"芝麻放大镜"功能
    echo.
) else (
    echo.
    echo [✗] 添加失败！
    echo.
    echo 请检查：
    echo 1. 是否以管理员身份运行
    echo 2. 网络隔离服务是否正常
    echo.
)

pause
