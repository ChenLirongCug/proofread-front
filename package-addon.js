// Office Web Add-in 打包脚本
const fs = require('fs-extra');
const path = require('path');
const { execSync } = require('child_process');

const packageName = '芝麻放大镜安装包';
const distDir = path.join(__dirname, 'dist');
const packageDir = path.join(__dirname, packageName);

console.log('\n======================================');
console.log('Office Web Add-in 打包工具');
console.log('======================================\n');

// 步骤1：验证 manifest
console.log('[1/5] 验证 manifest.xml...');
try {
    execSync('npm run validate:prod', { stdio: 'inherit' });
    console.log('✓ Manifest 验证通过\n');
} catch (error) {
    console.error('✗ Manifest 验证失败！');
    process.exit(1);
}

// 步骤2：清理旧的安装包
console.log('[2/5] 清理旧的安装包...');
if (fs.existsSync(packageDir)) {
    fs.removeSync(packageDir);
}
fs.ensureDirSync(packageDir);
console.log('✓ 安装包目录已创建\n');

// 步骤3：复制生产文件
console.log('[3/5] 复制生产文件...');
if (!fs.existsSync(distDir)) {
    console.error('✗ dist 目录不存在，请先运行 npm run build');
    process.exit(1);
}

// 复制 dist 所有文件
fs.copySync(distDir, packageDir, {
    filter: (src) => {
        // 排除不需要的文件
        return !src.includes('.map');
    }
});

// 复制生产环境 manifest
fs.copyFileSync(
    path.join(__dirname, 'manifest-production.xml'),
    path.join(packageDir, 'manifest.xml')
);

// 复制 assets
if (fs.existsSync(path.join(__dirname, 'assets'))) {
    fs.copySync(
        path.join(__dirname, 'assets'),
        path.join(packageDir, 'assets')
    );
}

console.log('✓ 文件已复制\n');

// 步骤4：复制安装脚本
console.log('[4/5] 添加安装脚本...');

// 创建安装说明
const installGuide = `芝麻放大镜 - Office Word 审校插件安装说明
=========================================

【超简单安装 - 只需2步】
1. 右键点击"安装插件.bat"，选择"以管理员身份运行"
2. 等待Word自动启动，插件会自动加载到右侧任务窗格！

就这么简单，无需任何手动操作！

【如果插件没有自动出现】
在Word中点击："插入" → "我的加载项" → 找到"芝麻放大镜"并启用

【卸载方法】
右键点击"卸载插件.bat"，选择"以管理员身份运行"

【使用说明】
1. 首次使用需要登录账号
2. 在文档中输入或选择文本
3. 点击"审校选中文本"或"全文审校"按钮
4. 查看审校结果并修改

【注意事项】
- 需要 Windows 10/11 系统
- 需要安装 Microsoft Office Word 2016 或更高版本
- 需要管理员权限运行安装程序
- 需要联网使用（服务器：www.md-yk.com）

【技术支持】
陈丽蓉（网络空间技术学院）
联系方式：微信 15001168567
北京木铎书态信息服务有限责任公司
`;

fs.writeFileSync(path.join(packageDir, '安装说明.txt'), installGuide, 'utf8');

// 创建安装脚本
const installScript = `@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
echo ========================================
echo 芝麻放大镜 Office 插件一键安装程序
echo ========================================
echo.

:: 检查管理员权限
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [错误] 需要管理员权限！
    echo 请右键点击此文件，选择"以管理员身份运行"
    echo.
    pause
    exit /b 1
)

echo [1/7] 正在检测 Word 版本...
:: 检测Office版本
set "OFFICE_VERSION="
for %%V in (16.0 15.0 14.0) do (
    reg query "HKCU\\Software\\Microsoft\\Office\\%%V\\Word" >nul 2>&1
    if !errorLevel! equ 0 (
        set "OFFICE_VERSION=%%V"
        goto :version_found
    )
)

:version_found
if "%OFFICE_VERSION%"=="" (
    echo [错误] 未检测到 Microsoft Word！
    echo.
    echo 请确保已安装以下版本之一：
    echo - Office 2016 或更高版本
    echo - Office 365
    echo.
    pause
    exit /b 1
)

if "%OFFICE_VERSION%"=="14.0" (
    echo [警告] 检测到 Office 2010，此版本不支持！
    echo 请升级到 Office 2016 或更高版本
    pause
    exit /b 1
)

if "%OFFICE_VERSION%"=="15.0" (
    echo [警告] 检测到 Office 2013，支持有限
    set /p "continue=是否继续安装？(Y/N): "
    if /i not "!continue!"=="Y" exit /b 1
)

echo ✓ 检测到 Office 版本: %OFFICE_VERSION%

set "SHARED_FOLDER=%USERPROFILE%\\Documents\\Office插件\\芝麻放大镜"
set "SOURCE_DIR=%~dp0"

echo [2/7] 正在创建安装目录...
if not exist "%SHARED_FOLDER%" mkdir "%SHARED_FOLDER%"
echo ✓ 目录已创建

echo [3/7] 正在复制插件文件...
xcopy /E /I /Y "%SOURCE_DIR%*" "%SHARED_FOLDER%\\" >nul
echo ✓ 文件已复制

echo [4/7] 正在注册插件...
reg add "HKCU\\Software\\Microsoft\\Office\\%OFFICE_VERSION%\\WEF\\Developer" /v "芝麻放大镜" /t REG_SZ /d "%SHARED_FOLDER%\\manifest.xml" /f >nul 2>&1
echo ✓ 插件已注册

echo [5/7] 正在添加受信任目录...
reg add "HKCU\\Software\\Microsoft\\Office\\%OFFICE_VERSION%\\Word\\Security\\Trusted Locations" /f >nul 2>&1
echo Y | reg add "HKCU\\Software\\Microsoft\\Office\\%OFFICE_VERSION%\\Word\\Security\\Trusted Locations\\Location100" /v "Path" /t REG_SZ /d "%SHARED_FOLDER%\\" 2>nul
echo Y | reg add "HKCU\\Software\\Microsoft\\Office\\%OFFICE_VERSION%\\Word\\Security\\Trusted Locations\\Location100" /v "AllowSubFolders" /t REG_DWORD /d 1 2>nul
echo Y | reg add "HKCU\\Software\\Microsoft\\Office\\%OFFICE_VERSION%\\Word\\Security\\Trusted Locations\\Location100" /v "Description" /t REG_SZ /d "芝麻放大镜插件目录" 2>nul
echo ✓ 受信任目录已配置

echo [6/7] 正在关闭并重启Word...
taskkill /F /IM WINWORD.EXE >nul 2>&1
timeout /t 2 /nobreak >nul

set "WORD_FOUND="
for %%P in (
    "C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE"
    "C:\\Program Files (x86)\\Microsoft Office\\root\\Office16\\WINWORD.EXE"
) do (
    if exist %%P (
        start "" %%P
        set "WORD_FOUND=1"
        goto :word_started
    )
)

:word_started
echo [7/7] 完成！

echo.
echo ========================================
echo ✓ 安装完成！
echo ========================================
echo.
echo 【重要】如何启用插件：
echo 1. Word已自动启动
echo 2. 点击："插入" -^> "我的加载项"
echo 3. 找到"芝麻放大镜"点击"添加"
echo.
pause
`;

fs.writeFileSync(path.join(packageDir, '安装插件.bat'), installScript, 'utf8');

// 创建卸载脚本
const uninstallScript = `@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
echo ========================================
echo 芝麻放大镜 卸载程序
echo ========================================
echo.

taskkill /F /IM WINWORD.EXE >nul 2>&1

set "SHARED_FOLDER=%USERPROFILE%\\Documents\\Office插件\\芝麻放大镜"

if exist "%SHARED_FOLDER%" (
    rd /s /q "%SHARED_FOLDER%"
    echo ✓ 已删除插件目录
)

for %%V in (16.0 15.0) do (
    reg delete "HKCU\\Software\\Microsoft\\Office\\%%V\\WEF\\Developer" /v "芝麻放大镜" /f >nul 2>&1
    reg delete "HKCU\\Software\\Microsoft\\Office\\%%V\\Word\\Security\\Trusted Locations\\Location100" /f >nul 2>&1
)

echo.
echo ✓ 卸载完成！
pause
`;

fs.writeFileSync(path.join(packageDir, '卸载插件.bat'), uninstallScript, 'utf8');

console.log('✓ 安装脚本已创建\n');

// 步骤5：生成 package.json 信息文件
console.log('[5/5] 生成包信息...');
const packageInfo = {
    name: '芝麻放大镜',
    version: '1.0.0',
    type: 'Office Web Add-in',
    platform: 'Word 2016+',
    buildDate: new Date().toISOString(),
    server: 'https://www.md-yk.com:4443',
    description: '智能审校助手'
};

fs.writeFileSync(
    path.join(packageDir, 'package-info.json'),
    JSON.stringify(packageInfo, null, 2),
    'utf8'
);
console.log('✓ 包信息已生成\n');

// 统计文件
const stats = {
    files: 0,
    size: 0
};

function calculateSize(dir) {
    const files = fs.readdirSync(dir);
    files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            calculateSize(filePath);
        } else {
            stats.files++;
            stats.size += stat.size;
        }
    });
}

calculateSize(packageDir);

console.log('======================================');
console.log('✓ 打包完成！');
console.log('======================================');
console.log(`包名称: ${packageName}`);
console.log(`文件数: ${stats.files}`);
console.log(`大小: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
console.log(`位置: ${packageDir}`);
console.log('');
console.log('【分发方式】');
console.log('1. 旁加载 (Sideloading) - 当前方式');
console.log('   - 用户运行"安装插件.bat"即可');
console.log('   - 适合小范围分发');
console.log('');
console.log('2. AppSource 发布 (推荐大规模分发)');
console.log('   - 提交到 Microsoft AppSource');
console.log('   - 用户可在 Word 内直接搜索安装');
console.log('   - 需要通过微软审核');
console.log('');
console.log('3. SharePoint 目录部署 (企业内部)');
console.log('   - 上传到 SharePoint 应用程序目录');
console.log('   - 仅限组织内部用户');
console.log('');
console.log('【下一步】');
console.log(`将 "${packageName}" 文件夹压缩为 ZIP 后分发给用户`);
console.log('');
