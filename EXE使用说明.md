# 安装开发环境.exe 使用说明

## ✅ 已生成

文件：**安装开发环境.exe** (约 30 KB)

## 🚀 使用方法

### 直接运行
双击 `安装开发环境.exe` 即可开始安装

### 功能说明
该 EXE 文件包含完整的开发环境安装功能：

1. ✅ 检查 Node.js 环境
2. ✅ 自动安装 npm 依赖
3. ✅ 检测 Office 版本 (2013/2016/2019/365)
4. ✅ 查找并验证 Manifest 文件
5. ✅ 注册到开发者模式
   - 创建注册表项：`HKCU:\Software\Microsoft\Office\16.0\WEF\Developer\[加载项ID]`
   - 设置 Manifest 路径
   - 配置调试选项
   - 启用运行时日志
6. ✅ 自动关闭 Word 进程

## 📋 安装流程

```
运行 安装开发环境.exe
  ↓
[1/5] 检查 Node.js
  ↓
[2/5] 安装 npm 依赖
  ↓
[3/5] 检测 Office 版本
  ↓
[4/5] 查找 Manifest
  ↓
[5/5] 注册开发者模式
  ↓
安装完成！
```

## 🔧 安装后步骤

### 1. 启用 Loopback（必需）

以**管理员身份**运行以下任一工具：

```powershell
# 方式一：PowerShell 脚本
.\enable-loopback.ps1

# 方式二：批处理文件
.\添加Loopback豁免-管理员运行.bat
```

### 2. 开始开发调试

```bash
# 启动开发服务器
npm run start

# 或在 VS Code 中按 F5
```

## ⚠️ 注意事项

### 系统要求
- Windows 7 或更高版本
- .NET Framework 4.5+ 或 PowerShell 5.1+
- Node.js LTS 版本
- Office 2013 或更高版本

### 首次运行
- Windows 可能显示"未知发布者"警告，点击"仍要运行"
- 部分杀毒软件可能误报，需要添加信任

### 权限说明
- 安装程序本身**不需要**管理员权限
- 但 `enable-loopback.ps1` **必须**以管理员运行

## 🔄 重新生成 EXE

如果修改了安装脚本，重新生成 EXE：

```powershell
# 方式一：使用生成脚本
.\build-exe.ps1

# 方式二：手动转换
Import-Module ps2exe
Invoke-ps2exe -InputFile "quick-install.ps1" -OutputFile "安装开发环境.exe"
```

## 📦 分发文件清单

分发给其他开发者时，包含以下文件：

```
ProofRead 开发环境/
├── 安装开发环境.exe          ← 主安装程序
├── enable-loopback.ps1        ← Loopback 配置（管理员运行）
├── package.json               ← npm 依赖配置
└── manifest.xml (或在子目录)  ← Office 加载项配置文件
```

## 🆚 EXE vs 批处理对比

| 特性 | 安装开发环境.bat | 安装开发环境.exe |
|------|------------------|------------------|
| 文件大小 | < 1 KB | ~30 KB |
| 依赖文件 | quick-install.ps1 | 无（独立） |
| 专业度 | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| 源码保护 | ❌ 可见 | ✅ 编译 |
| 运行速度 | 快 | 快 |
| 功能 | 完整 | 完整 |

## ✨ 优势

1. **单文件分发** - 无需附带 .ps1 脚本
2. **更专业** - 标准 Windows 可执行文件
3. **源码保护** - PowerShell 代码已编译
4. **易于使用** - 双击即可运行

## 🔍 故障排查

### 问题 1: "无法运行此应用"
**原因：** 缺少 .NET Framework 或 PowerShell
**解决：** 安装 .NET Framework 4.5 或更高版本

### 问题 2: 杀毒软件拦截
**原因：** PowerShell 编译的 EXE 可能被误报
**解决：** 
- 添加到杀毒软件白名单
- 或继续使用批处理文件

### 问题 3: "未找到 Node.js"
**原因：** 系统未安装 Node.js
**解决：** 从 https://nodejs.org/ 下载安装

## 📞 支持

如遇问题，可以：
1. 运行 `.\diagnose-environment.ps1` 诊断环境
2. 查看日志：`$env:TEMP\OfficeAddins.log.txt`
3. 或继续使用原批处理文件：`安装开发环境.bat`

---

**提示：** EXE 和批处理文件功能完全相同，选择您喜欢的方式即可。
