@echo off
REM 立即尝试修复 Dify API 调用失败
REM 快速步骤：停止 → 清除 → 重启 → 测试

chcp 65001 >nul
echo.
echo ════════════════════════════════════════════
echo 🚀 快速修复 Dify API 网络请求失败
echo ════════════════════════════════════════════
echo.

REM 检查是否在项目根目录
if not exist "package.json" (
    echo ❌ 错误：请在项目根目录运行此脚本
    exit /b 1
)

echo 📋 执行步骤：
echo   1️⃣  停止所有开发服务
echo   2️⃣  清除缓存和临时文件
echo   3️⃣  重新构建项目
echo   4️⃣  启动新的开发环境
echo.

echo ⏳ 第 1 步：停止所有现有服务...
call npm run stop >nul 2>&1
timeout /t 2 /nobreak >nul
echo ✓ 已停止

echo.
echo ⏳ 第 2 步：清除缓存...
REM 清除 npm 缓存
call npm cache clean --force >nul 2>&1
echo ✓ 已清除 npm 缓存

echo.
echo ⏳ 第 3 步：检查依赖...
if not exist "node_modules" (
    echo 缺少 node_modules，正在安装...
    call npm install
) else (
    echo ✓ 依赖已就绪
)

echo.
echo ⏳ 第 4 步：重新构建...
call npm run build:dev
if %ERRORLEVEL% NEQ 0 (
    echo ❌ 构建失败，请检查错误信息
    pause
    exit /b 1
)
echo ✓ 构建成功

echo.
echo ════════════════════════════════════════════
echo ✅ 准备完成！现在执行：
echo.
echo    npm run start -- desktop --app word
echo.
echo 或者点击 VS Code 中的这个任务：
echo    Debug: Word Desktop
echo ════════════════════════════════════════════
echo.

pause
