# 芝麻放大镜 - 安装程序生成指南

## 概述

本文档说明如何使用 Inno Setup 生成专业的 Windows 安装程序（EXE），用于自动部署和注册 Office Web Add-in。

## 前置要求

### 1. 安装 Inno Setup

下载并安装 Inno Setup（免费开源）：
- 官网：https://jrsoftware.org/isinfo.php
- 中文版：https://jrsoftware.org/isdl.php#stable
- 推荐版本：6.2.2 或更高

### 2. 确认项目文件

确保以下文件已准备好：
```
ProofRead - 副本/
├── installer/
│   ├── setup.iss                    # Inno Setup 配置脚本
│   └── readme-before-install.txt    # 安装前说明
├── 芝麻放大镜安装包/
│   └── manifest-production.xml      # 生产环境 manifest
├── assets/
│   └── icon-80.png                  # 安装程序图标
└── LICENSE.txt                       # 许可协议
```

## 生成安装程序

### 方法一：使用 Inno Setup Compiler（推荐）

1. 打开 Inno Setup Compiler
2. 点击 File → Open
3. 选择 `installer\setup.iss` 文件
4. 点击 Build → Compile（或按 F9）
5. 编译完成后，生成的 EXE 文件在 `dist` 文件夹中

### 方法二：使用命令行

在项目根目录运行 PowerShell：

```powershell
# 编译安装程序
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" "installer\setup.iss"
```

或者使用提供的构建脚本：

```powershell
.\build-installer.ps1
```

## 输出文件

生成的安装程序：
- **文件名**：`芝麻放大镜安装程序_v1.0.0.exe`
- **位置**：`dist\` 文件夹
- **大小**：约 1-2 MB（取决于包含的资源）

## 安装程序功能

安装程序会自动完成以下操作：

### 1. 环境检查
- ✅ 检测 Microsoft Office 版本（支持 2013/2016/2019/365）
- ✅ 检查 Word 是否正在运行，提示用户关闭
- ✅ 最低 Windows 版本检查（Windows 7 SP1+）

### 2. 文件部署
- 复制 `manifest-production.xml` 到：
  ```
  %USERPROFILE%\Documents\Office-Addins\ProofRead\manifest.xml
  ```

### 3. 注册表注册
为 Office 16.0（2016/2019/365）和 15.0（2013）注册共享文件夹：
```
HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}
├── Id = "{11111111-1111-1111-1111-111111111111}"
├── Url = "C:\Users\<用户名>\Documents\Office-Addins\ProofRead"
└── Flags = 1
```

### 4. 用户引导
安装完成后显示详细的使用说明，教用户如何在 Word 中启用插件。

## 安装程序配置说明

### setup.iss 关键配置

```ini
[Setup]
AppName=芝麻放大镜
AppVersion=1.0.0
AppPublisher=北京木铎书态信息服务有限责任公司
DefaultDirName={autopf}\芝麻放大镜
PrivilegesRequired=lowest           ; 不需要管理员权限
```

### 文件部署

```ini
[Files]
Source: "..\芝麻放大镜安装包\manifest-production.xml"; 
DestDir: "{userdocs}\Office-Addins\ProofRead"; 
DestName: "manifest.xml"
```

### 注册表项

```ini
[Registry]
Root: HKCU; 
Subkey: "Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{...}"; 
ValueName: "Url"; 
ValueData: "{userdocs}\Office-Addins\ProofRead"
```

## 自定义配置

### 修改版本号

编辑 `setup.iss` 第 5 行：
```pascal
#define MyAppVersion "1.0.0"  ; 改为新版本号
```

### 修改服务器 URL

如果您的服务器地址变更，需要修改：
1. `芝麻放大镜安装包\manifest-production.xml` 中的所有 URL
2. `setup.iss` 中的 `AppURL` 定义

### 添加本地资源文件

如果希望将前端文件也打包到本地（而不是从服务器加载），可以：

1. 在 `[Files]` 部分添加：
```ini
Source: "..\dist\*"; 
DestDir: "{userdocs}\Office-Addins\ProofRead\dist"; 
Flags: ignoreversion recursesubdirs createallsubdirs
```

2. 修改 manifest.xml 中的 URL 为本地路径：
```xml
<SourceLocation DefaultValue="file:///{userdocs}/Office-Addins/ProofRead/dist/taskpane.html"/>
```

## 测试安装程序

### 测试步骤

1. **构建安装程序**
   ```powershell
   .\build-installer.ps1
   ```

2. **运行安装程序**
   ```powershell
   .\dist\芝麻放大镜安装程序_v1.0.0.exe
   ```

3. **验证安装**
   - 检查文件是否在：`%USERPROFILE%\Documents\Office-Addins\ProofRead\`
   - 打开注册表编辑器（Win+R → regedit）
   - 导航到：`HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs`
   - 确认 `{11111111-1111-1111-1111-111111111111}` 项存在

4. **在 Word 中测试**
   - 打开 Word
   - 插入 → 我的加载项 → 共享文件夹
   - 查看是否显示"芝麻放大镜"
   - 点击"添加"并测试功能

5. **测试卸载**
   - 控制面板 → 程序和功能
   - 找到"芝麻放大镜"并卸载
   - 确认文件和注册表项已清除

## 分发安装程序

### 分发方式

1. **直接分发 EXE**
   - 将 `dist\芝麻放大镜安装程序_v1.0.0.exe` 发送给用户
   - 用户双击运行即可安装

2. **下载链接**
   - 上传到您的服务器：
   ```powershell
   scp dist\芝麻放大镜安装程序_v1.0.0.exe root@123.56.67.218:/var/www/html/downloads/
   ```
   - 提供下载链接：`https://www.md-yk.com:4443/downloads/芝麻放大镜安装程序_v1.0.0.exe`

3. **云存储**
   - 上传到百度网盘、OneDrive 等
   - 分享下载链接给用户

### 安装指南（提供给用户）

```markdown
## 芝麻放大镜 安装指南

### 系统要求
- Windows 7 SP1 或更高版本
- Microsoft Office 2013 或更高版本（推荐 Office 2016/2019/365）
- 网络连接

### 安装步骤

1. **下载安装程序**
   下载 `芝麻放大镜安装程序_v1.0.0.exe`

2. **运行安装程序**
   - 双击运行下载的 EXE 文件
   - 按照安装向导的提示操作
   - 无需管理员权限

3. **启用插件**
   安装完成后，打开 Word：
   - 点击"插入"选项卡
   - 点击"我的加载项"
   - 选择"共享文件夹"标签
   - 找到"芝麻放大镜"，点击"添加"

4. **开始使用**
   插件按钮会出现在 Word 的"开始"选项卡中。

### 常见问题

**Q: 找不到"共享文件夹"选项卡？**
A: 确保使用的是 Office 2013 或更高版本。

**Q: 插件加载失败？**
A: 检查网络连接，确保可以访问 https://www.md-yk.com:4443

**Q: 如何卸载？**
A: 控制面板 → 程序和功能 → 找到"芝麻放大镜" → 卸载
```

## 高级配置

### 代码签名（推荐用于正式发布）

为了增加安装程序的可信度，建议购买代码签名证书并签名：

```powershell
# 使用 SignTool 签名
signtool sign /f "证书.pfx" /p "密码" /t http://timestamp.digicert.com "dist\芝麻放大镜安装程序_v1.0.0.exe"
```

### 自动更新

可以在安装程序中添加更新检查功能：

1. 在服务器上放置版本信息文件 `version.json`
2. 在 Inno Setup 中添加更新检查代码
3. 定期提示用户下载新版本

## 故障排查

### 编译错误

**错误：找不到源文件**
- 确保 `manifest-production.xml` 存在于 `芝麻放大镜安装包` 文件夹
- 检查 `assets\icon-80.png` 是否存在

**错误：无法创建输出目录**
- 手动创建 `dist` 文件夹
- 确保有写入权限

### 安装错误

**安装后在 Word 中找不到插件**
- 检查注册表项是否正确创建
- 确认 manifest.xml 文件在正确位置
- 重启 Word

**插件无法加载**
- 检查网络连接
- 确认服务器 https://www.md-yk.com:4443 可访问
- 查看 Office 的信任中心设置

## 相关文档

- [Inno Setup 官方文档](https://jrsoftware.org/ishelp/)
- [Office Add-ins 部署指南](https://learn.microsoft.com/en-us/office/dev/add-ins/publish/publish)
- [Windows Installer 最佳实践](https://docs.microsoft.com/en-us/windows/win32/msi/windows-installer-best-practices)

## 技术支持

如有问题，请联系：
- 邮箱：support@md-yk.com
- 网站：https://www.md-yk.com/support.html
