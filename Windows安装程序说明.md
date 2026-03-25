# 🎉 Windows 安装程序 (EXE) 已就绪！

## ✅ 已完成

我已经为您的"芝麻放大镜"Office Add-in 创建了完整的 **Windows 安装程序生成方案**！

用户现在可以通过**双击运行 EXE 文件**，自动完成插件的部署和注册。

---

## 🚀 立即开始（3 步完成）

### 步骤 1：安装 Inno Setup

下载并安装免费的 Inno Setup 编译器：
- **官方下载**：https://jrsoftware.org/isdl.php#stable
- 选择最新的 `.exe` 文件下载并安装

### 步骤 2：生成安装程序

在项目根目录打开 PowerShell，运行：

```powershell
npm run build:installer
```

或者直接运行：

```powershell
.\build-installer.ps1
```

### 步骤 3：获取安装程序

编译完成后，安装程序位于：

```
dist\芝麻放大镜安装程序_v1.0.0.exe
```

**文件大小**：约 1-2 MB  
**立即可用**：可以分发给用户使用！

---

## 📁 生成的文件

安装程序方案包含以下文件：

```
installer/
├── setup.iss                      # Inno Setup 配置（核心）
├── README.md                      # 完整开发者指南
├── 快速开始.md                    # 3分钟上手
├── 用户安装指南.md                # 提供给用户的使用手册
├── 安装程序生成方案总结.md        # 完整方案总结
├── 项目结构说明.md                # 文件结构说明
├── 快速参考.txt                   # 快速参考卡片
└── readme-before-install.txt      # 安装前说明

build-installer.ps1                # 一键生成脚本
LICENSE.txt                        # 许可协议
```

---

## 🎯 安装程序功能

生成的 EXE 安装程序会：

1. ✅ **检测环境**
   - 自动检测 Office 版本（2013/2016/2019/365）
   - 检查 Word 是否在运行，提示关闭
   - 验证 Windows 版本要求

2. ✅ **部署文件**
   - 将 manifest.xml 复制到：  
     `%USERPROFILE%\Documents\Office-Addins\ProofRead`

3. ✅ **注册到 Office**
   - 自动在注册表中注册为受信任的共享文件夹
   - 支持 Office 16.0 (2016/2019/365) 和 15.0 (2013)

4. ✅ **用户友好**
   - 专业的安装向导界面（中文）
   - 详细的使用说明
   - 包含卸载程序（自动清理注册表）

5. ✅ **安全便捷**
   - **无需管理员权限**
   - 仅操作用户目录和 HKCU 注册表
   - 符合 Windows 安装规范

---

## 📤 如何分发

### 方法 1：直接分发
- 将 EXE 文件通过邮件、USB 或内部服务器发送给用户

### 方法 2：上传到您的服务器

```powershell
scp "dist\芝麻放大镜安装程序_v1.0.0.exe" root@123.56.67.218:/var/www/html/downloads/
```

用户可以访问：
```
https://www.md-yk.com:4443/downloads/芝麻放大镜安装程序_v1.0.0.exe
```

### 方法 3：云存储
- 上传到百度网盘、OneDrive、阿里云 OSS 等
- 分享下载链接给用户

---

## 👥 用户使用流程

### 对用户来说非常简单：

1. **下载并运行** `芝麻放大镜安装程序_v1.0.0.exe`
2. **按照安装向导**完成安装（约 10-20 秒）
3. **打开 Word**：
   - 点击"插入" → "我的加载项"
   - 选择"共享文件夹"标签
   - 找到"芝麻放大镜"，点击"添加"
4. **开始使用**：插件按钮会出现在"开始"选项卡

详细的用户指南：[installer/用户安装指南.md](installer/用户安装指南.md)

---

## 🔧 自定义配置

### 修改版本号

编辑 [installer/setup.iss](installer/setup.iss) 第 5 行：
```pascal
#define MyAppVersion "1.0.0"  // 改为 "1.1.0" 等
```

### 修改公司信息

编辑 [installer/setup.iss](installer/setup.iss) 第 6-7 行：
```pascal
#define MyAppPublisher "您的公司名称"
#define MyAppURL "https://您的网站.com"
```

### 更改服务器地址

1. 修改 `芝麻放大镜安装包\manifest-production.xml` 中的所有 URL
2. 修改 [installer/setup.iss](installer/setup.iss) 中的 `MyAppURL`

---

## 📚 文档索引

| 文档 | 用途 | 目标读者 |
|------|------|---------|
| [installer/快速开始.md](installer/快速开始.md) | 3 步快速生成安装程序 | 开发者 |
| [installer/README.md](installer/README.md) | 完整技术文档和配置指南 | 开发者 |
| [installer/用户安装指南.md](installer/用户安装指南.md) | 详细安装使用手册 | 最终用户 |
| [installer/安装程序生成方案总结.md](installer/安装程序生成方案总结.md) | 完整方案说明和对比 | 项目管理者 |
| [installer/项目结构说明.md](installer/项目结构说明.md) | 文件结构和依赖关系 | 开发者 |
| [installer/快速参考.txt](installer/快速参考.txt) | 快速参考卡片 | 所有人 |

---

## ✅ 测试清单

生成安装程序后，建议完整测试：

- [ ] 在干净的 Windows 环境中运行安装程序
- [ ] 验证安装向导界面正常显示
- [ ] 确认文件被复制到 `%USERPROFILE%\Documents\Office-Addins\ProofRead`
- [ ] 检查注册表项是否正确创建（Win+R → regedit）
- [ ] 在 Word 中验证插件出现在"共享文件夹"标签
- [ ] 测试插件功能正常运行
- [ ] 测试卸载程序，确认文件和注册表被清除
- [ ] 在不同 Office 版本上测试（2013/2016/2019/365）

---

## 💡 与批处理方案的对比

### 之前的 .bat 批处理方案
- ✅ 简单快速
- ❌ 需要管理员权限
- ❌ 界面简陋
- ❌ 无卸载程序
- ❌ 不专业

### 现在的 Inno Setup EXE 方案
- ✅ 专业的安装向导界面
- ✅ **不需要管理员权限**
- ✅ 完整的错误检测和处理
- ✅ 自动包含卸载程序
- ✅ 符合 Windows 软件安装规范
- ✅ 可在"控制面板 → 程序和功能"中管理
- ✅ 支持静默安装（`/SILENT` 参数）
- ✅ 可添加数字签名（增加可信度）
- ✅ 用户体验专业

---

## 🎯 下一步建议

### 1. 立即测试
```powershell
# 生成安装程序
npm run build:installer

# 测试运行
.\dist\芝麻放大镜安装程序_v1.0.0.exe
```

### 2. 内部试用
- 让 2-3 个同事测试安装
- 收集反馈和问题
- 优化安装体验

### 3. 准备分发
- 上传到服务器或云存储
- 准备用户通知
- 提供安装指南链接

### 4. 正式发布
- 向所有用户发送安装程序
- 提供技术支持
- 收集用户反馈

### 5. AppSource 并行推进
- 继续准备 AppSource 提交材料
- AppSource 发布后，用户可直接从 Office 商店安装
- EXE 安装程序可作为备用方案或内部版本

---

## ❓ 常见问题

### Q: 需要购买 Inno Setup 吗？
**A:** 不需要！Inno Setup 是完全免费的开源软件。

### Q: 安装程序需要管理员权限吗？
**A:** 不需要！当前配置为普通用户权限即可安装。

### Q: 生成的 EXE 需要数字签名吗？
**A:** 不是必须的，但建议签名以增加可信度。购买代码签名证书后可使用 SignTool 签名。

### Q: 能否支持其他 Office 应用？
**A:** 可以！修改 manifest.xml 中的 `<Hosts>` 部分即可支持 Excel、PowerPoint 等。

### Q: 安装后按钮会保留吗？
**A:** 用户需要在 Word 中手动添加一次插件。按钮在重启后可能消失（Office Web Add-ins 特性），用户需要重新添加（10 秒完成）。AppSource 版本会改善这个问题。

### Q: 如何更新已安装的版本？
**A:** 修改版本号，生成新的安装程序。用户运行新版本会自动覆盖旧版本。

---

## 🆘 技术支持

如需帮助：
- 📧 **邮箱**：support@md-yk.com
- 🌐 **网站**：https://www.md-yk.com/support.html
- 📄 **文档**：查看 `installer/` 目录中的详细文档

---

## 🎉 总结

您现在拥有：
- ✅ 专业的 Windows 安装程序生成方案
- ✅ 完整的 Inno Setup 配置
- ✅ 一键生成工具和脚本
- ✅ 详细的开发者和用户文档
- ✅ 完善的测试和分发流程

**随时可以开始生成和分发安装程序！**

运行以下命令立即开始：
```powershell
npm run build:installer
```

祝您分发顺利！🚀
