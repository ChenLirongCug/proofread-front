# Inno Setup 安装程序使用指南

## 📦 准备工作

### 1. 安装 Inno Setup

下载并安装 Inno Setup 6.0+:
https://jrsoftware.org/isdl.php

**推荐版本**: Inno Setup 6.2.2 (包含中文语言包)

### 2. 项目结构检查

确保你的项目结构如下:
```
ProofRead - 副本\
├── ProofRead-Setup.iss      (Inno Setup 脚本)
├── manifest.xml              (或 manifest-production.xml)
├── package.json
├── src\
├── assets\
│   └── icon-80.ico          (安装程序图标)
└── ...
```

## 🔨 编译安装程序

### 方法1: 使用 Inno Setup Compiler GUI

1. 打开 Inno Setup Compiler
2. 文件 → 打开 → 选择 `ProofRead-Setup.iss`
3. 构建 → 编译 (或按 Ctrl+F9)
4. 等待编译完成
5. 在 `installer-output` 文件夹找到 `ProofRead-Setup.exe`

### 方法2: 使用命令行

```bash
# PowerShell
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" "ProofRead-Setup.iss"

# CMD
"C:\Program Files (x86)\Inno Setup 6\ISCC.exe" "ProofRead-Setup.iss"
```

### 方法3: 创建编译脚本

创建 `build-installer.bat`:
```batch
@echo off
echo 正在编译 ProofRead 安装程序...
"C:\Program Files (x86)\Inno Setup 6\ISCC.exe" "ProofRead-Setup.iss"
pause
```

## 🚀 安装程序功能

### 自动化流程

安装程序会自动执行以下步骤:

#### [1/5] Node.js 检测和安装
- ✅ 检测是否已安装 Node.js
- ✅ 如未安装，自动下载并静默安装
- ✅ 自动选择 x64 或 x86 版本
- ✅ 刷新环境变量

#### [2/5] 安装项目依赖
- ✅ 自动运行 `npm install`
- ✅ 安装所有必需的 npm 包
- ✅ 显示安装进度

#### [3/5] Office 版本检测
- ✅ 自动检测已安装的 Office 版本
- ✅ 验证 Office 版本兼容性（需 2013+）
- ✅ 获取 Office 版本号（16.0, 15.0 等）

#### [4/5] 注册 manifest 到注册表
- ✅ 写入 `HKCU\Software\Microsoft\Office\{版本}\WEF\Developer\{GUID}`
- ✅ 设置 manifest 路径
- ✅ 配置调试模式
- ✅ 设置运行时日志路径

#### [5/5] 创建启动脚本
- ✅ 生成 `启动ProofRead.bat`
- ✅ 创建桌面快捷方式
- ✅ 添加到开始菜单

## 📋 用户使用流程

### 安装

1. **运行安装程序**: 双击 `ProofRead-Setup.exe`

2. **选择安装位置**: 
   - 默认: `C:\Program Files\ProofRead - 芝麻放大镜`
   - 可自定义路径

3. **自动配置**:
   - 安装程序会自动检测和安装 Node.js
   - 自动检测 Office 版本
   - 自动安装依赖
   - 自动注册插件

4. **完成**: 勾选"立即启动 ProofRead"

### 启动插件

**方法1**: 双击桌面快捷方式 `ProofRead`

**方法2**: 开始菜单 → ProofRead → 启动 ProofRead

**方法3**: 运行 `启动ProofRead.bat`

### 卸载

1. 控制面板 → 程序和功能 → ProofRead → 卸载
2. 或: 开始菜单 → ProofRead → 卸载 ProofRead

## ⚙️ 高级配置

### 修改安装程序设置

编辑 `ProofRead-Setup.iss`:

#### 修改应用信息
```pascal
#define MyAppName "你的应用名称"
#define MyAppVersion "2.0.0"
#define MyAppPublisher "你的公司名称"
```

#### 修改 Node.js 版本
```pascal
function GetNodeJsInstallerUrl(): String;
begin
  // 修改为你需要的 Node.js 版本
  Result := 'https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi'
end;
```

#### 修改默认安装路径
```pascal
DefaultDirName={autopf}\你的应用名称
```

#### 添加自定义文件
```pascal
[Files]
Source: "你的文件路径\*"; DestDir: "{app}\目标文件夹"; Flags: recursesubdirs
```

## 🔍 故障排除

### 编译失败

**问题**: 找不到 Inno Setup Compiler

**解决**:
1. 确认已安装 Inno Setup
2. 检查安装路径是否正确
3. 更新脚本中的 ISCC.exe 路径

**问题**: 缺少文件

**解决**:
1. 确保 `assets\icon-80.ico` 存在
2. 确保 `manifest.xml` 或 `manifest-production.xml` 存在

### 安装失败

**问题**: Node.js 安装失败

**解决**:
1. 检查网络连接
2. 手动下载并安装 Node.js
3. 重新运行安装程序

**问题**: Office 未检测到

**解决**:
1. 确认已安装 Office 2013 或更高版本
2. 确认 Office 已正确激活
3. 检查 PowerShell 是否可用

**问题**: npm install 失败

**解决**:
1. 检查网络连接
2. 尝试手动运行: `cd 安装路径 && npm install`
3. 清理 npm 缓存: `npm cache clean --force`

### 运行问题

**问题**: Word 启动后看不到插件

**解决**:
1. 检查注册表: `regedit` → `HKCU\Software\Microsoft\Office\16.0\WEF\Developer`
2. 确认 manifest 路径正确
3. 重新运行安装程序

**问题**: 开发服务器启动失败

**解决**:
1. 检查端口 3000 是否被占用
2. 手动运行: `npm start`
3. 查看错误日志

## 📊 安装程序特性对比

| 特性 | 当前 EXE | Inno Setup |
|------|---------|-----------|
| 检查 Node.js | ✅ | ✅ |
| 安装 Node.js | ✅ | ✅ |
| 环境变量刷新 | ⚠️ 不完整 | ✅ 完整 |
| 安装依赖 | ❌ | ✅ |
| Office 检测 | ❌ | ✅ |
| 注册表配置 | ⚠️ 部分 | ✅ 完整 |
| 创建快捷方式 | ❌ | ✅ |
| 卸载程序 | ❌ | ✅ |
| 安装向导 | ❌ | ✅ |
| 自定义安装路径 | ❌ | ✅ |
| 安装进度显示 | ⚠️ 简单 | ✅ 详细 |

## 🎯 推荐使用场景

### 使用 Inno Setup (推荐)
- ✅ 需要专业的安装体验
- ✅ 需要完整的卸载功能
- ✅ 需要创建快捷方式
- ✅ 需要自定义安装路径
- ✅ 面向普通用户分发

### 使用 PowerShell EXE
- ✅ 快速测试
- ✅ 开发人员使用
- ✅ 简单场景

## 🔗 相关资源

- [Inno Setup 官网](https://jrsoftware.org/isinfo.php)
- [Inno Setup 文档](https://jrsoftware.org/ishelp/)
- [Inno Setup 中文文档](https://github.com/jrsoftware/issrc/tree/main/Files/Languages/Unofficial)
- [示例脚本](https://jrsoftware.org/ishelp/index.php?topic=samples)

## 📝 下一步

1. **编译安装程序**: 运行 Inno Setup Compiler
2. **测试安装**: 在干净的环境中测试
3. **分发**: 将 `ProofRead-Setup.exe` 发送给用户
4. **收集反馈**: 根据用户反馈优化

---

**注意**: 首次编译可能需要调整一些路径和配置，请根据实际情况修改 .iss 脚本。
