# 生成 EXE 安装程序指南

## 📦 方法一：使用 ps2exe（推荐）

### 步骤 1: 运行生成脚本

```bash
# 方式一：双击运行
生成EXE.bat

# 方式二：PowerShell 运行
.\build-exe.ps1
```

### 步骤 2: 等待转换完成

脚本会自动：
1. 检查并安装 `ps2exe` 模块
2. 将 `setup-dev-environment.ps1` 转换为 `ProofRead开发环境安装.exe`
3. 生成约 1-2 MB 的 EXE 文件

### 步骤 3: 测试 EXE

双击运行生成的 `ProofRead开发环境安装.exe`

## 📋 生成的 EXE 功能

✅ **完整功能**（与批处理文件相同）：
1. 检查 Node.js 环境
2. 自动安装 npm 依赖
3. 检测 Office 版本
4. 查找并验证 Manifest 文件
5. 注册到开发者模式
6. 自动关闭 Word 进程

✅ **额外特性**：
- 图形化消息框提示
- 更友好的错误处理
- 详细的安装日志
- 无需暴露 PowerShell 脚本源码

## 🔧 高级选项

### 自定义 EXE 属性

编辑 `build-exe.ps1` 中的参数：

```powershell
$params = @{
    InputFile = $scriptPath
    OutputFile = $exePath
    NoConsole = $false        # true=无控制台窗口
    Title = "自定义标题"
    Description = "自定义描述"
    Company = "公司名称"
    Product = "产品名称"
    Version = "1.0.0.0"
    RequireAdmin = $false     # true=强制管理员权限
    IconFile = "icon.ico"     # 自定义图标
}
```

### 添加图标

1. 准备一个 `.ico` 文件
2. 放在项目根目录
3. 修改 `build-exe.ps1` 中的 `$iconPath`

### 无控制台窗口版本

如果希望完全静默安装（无控制台窗口）：

```powershell
# 在 build-exe.ps1 中设置
NoConsole = $true

# 在 setup-dev-environment.ps1 中添加参数
-Silent
```

## 📦 方法二：手动使用 ps2exe

### 安装 ps2exe

```powershell
Install-Module -Name ps2exe -Scope CurrentUser
```

### 转换脚本

```powershell
Import-Module ps2exe

Invoke-ps2exe `
    -InputFile "setup-dev-environment.ps1" `
    -OutputFile "ProofRead安装.exe" `
    -Title "ProofRead 开发环境安装" `
    -NoConsole:$false `
    -Verbose
```

## 🎯 方法三：使用 C# 编译（高级）

如果需要更小的文件体积和更快的启动速度，可以考虑：

1. 将 PowerShell 逻辑改写为 C# 代码
2. 使用 Visual Studio 或 `csc.exe` 编译
3. 生成纯原生 EXE（体积约 50-100 KB）

示例 C# 项目结构：
```
ProofReadSetup/
├── Program.cs          # 主程序
├── OfficeDetector.cs   # Office 版本检测
├── NodeDetector.cs     # Node.js 检测
├── RegistryHelper.cs   # 注册表操作
└── ProofReadSetup.csproj
```

## 📊 对比

| 特性 | 批处理 + PS | ps2exe EXE | C# EXE |
|------|-------------|------------|---------|
| 文件大小 | < 1 KB | 1-2 MB | 50-100 KB |
| 启动速度 | 快 | 中等 | 很快 |
| 开发难度 | 简单 | 简单 | 中等 |
| 代码保护 | 无 | 中等 | 高 |
| 依赖 | PowerShell | .NET | .NET |

## ⚠️ 注意事项

### 1. 杀毒软件误报

PowerShell 转换的 EXE 可能被杀毒软件标记为可疑：

**解决方法：**
- 添加代码签名证书
- 提交到杀毒软件厂商白名单
- 在 README 中说明这是正常行为

### 2. .NET Framework 依赖

生成的 EXE 依赖 .NET Framework 4.x 或 PowerShell：

**确保目标系统有：**
- Windows 10/11（内置）
- Windows 7/8 需要安装 .NET 4.5+

### 3. 管理员权限

`enable-loopback` 仍需单独以管理员运行：

**选项 A：** 在 EXE 中检测并提示
**选项 B：** 创建两个 EXE：
- `ProofRead安装.exe`（普通权限）
- `ProofRead-Loopback.exe`（管理员权限）

## 🚀 快速开始

```bash
# 1. 生成 EXE
.\生成EXE.bat

# 2. 分发文件
ProofRead开发环境安装.exe
enable-loopback.ps1  # 或单独生成 enable-loopback.exe

# 3. 用户使用
双击 ProofRead开发环境安装.exe
```

## 🔍 故障排查

### 问题 1: "ps2exe 安装失败"

```powershell
# 手动安装
Set-PSRepository -Name PSGallery -InstallationPolicy Trusted
Install-Module -Name ps2exe -Scope CurrentUser -Force
```

### 问题 2: "转换失败"

检查 PowerShell 版本：
```powershell
$PSVersionTable.PSVersion  # 需要 5.1 或更高
```

### 问题 3: EXE 无法运行

- 检查 .NET Framework 版本
- 以管理员身份运行
- 查看 Windows 事件查看器中的错误日志

## 📚 相关资源

- [ps2exe GitHub](https://github.com/MScholtes/PS2EXE)
- [PowerShell 文档](https://docs.microsoft.com/powershell/)
- [.NET Framework 下载](https://dotnet.microsoft.com/download/dotnet-framework)

---

**建议：** 对于开发团队内部使用，批处理文件已足够。EXE 适合对外分发给不熟悉技术的用户。
