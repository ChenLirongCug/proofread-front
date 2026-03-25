# ✅ 远程服务器代码部署 - 完整解决方案

## 📋 问题总结

**您的问题**：
> C:\Users\chenl\OfficeAddinApps\ProofRead - 副本\manifest-production.xml 测试启动的是这个文件，这个文件调用的是远程服务器端（123.56.67.218）的代码，导致登陆界面以及后续的界面的样式都变了。请帮我修改远端服务器的代码。

**根本原因**：
- manifest-production.xml 指向远程服务器 `https://www.md-yk.com:4443`
- 远程服务器上的代码是旧的，没有最新的 CSS 样式
- 需要将本地最新的代码上传到远程服务器

---

## ✅ 解决方案已完成

### 第一部分：修复本地构建（已完成）

#### 问题：本地 CSS 样式丢失
- ❌ webpack.config.js 中没有 CSS loader
- ❌ taskpane.ts 中没有导入 CSS 文件
- ❌ CSS 文件未被编译进去

#### 解决方案（已执行）
- ✅ 修改 `webpack.config.js` - 添加 CSS loader 规则
- ✅ 修改 `src/taskpane/taskpane.ts` - 导入 CSS 文件
- ✅ 修改 `package.json` - 添加 style-loader 和 css-loader 依赖
- ✅ 运行 `npm install` - 安装依赖
- ✅ 运行 `npm run build` - 生产构建成功

**结果**：
```
✓ webpack 5.104.1 compiled successfully
✓ dist/ 目录生成
✓ CSS 已包含在 taskpane.js 中
✓ CSS 样式文件已生成
```

---

### 第二部分：部署到远程服务器（待您执行）

现在需要将 `dist/` 目录中的文件上传到远程服务器。

#### 快速部署（3 步）

**第 1 步**：在项目根目录运行上传脚本
```powershell
.\upload.bat
```

**第 2 步**：登录服务器重启 Nginx
```bash
ssh root@123.56.67.218
systemctl restart nginx
```

**第 3 步**：验证
在浏览器打开：`https://www.md-yk.com:4443/taskpane.html`

确认看到有样式的登陆界面 ✅

---

## 📁 为您创建的文件

### 上传工具
- **upload.bat** - Windows 上传脚本（推荐）
- **upload.sh** - Linux/Mac 上传脚本
- **deploy.ps1** - 完整部署脚本（已存在）

### 部署文档
- **部署准备完成.md** - 部署总结（您现在看的）
- **快速部署.md** - 3 步快速部署指南
- **远程部署指南.md** - 详细部署指南（含故障排查）
- **部署清单.md** - 完整验证清单
- **部署流程图.md** - 可视化部署流程

---

## 🎯 下一步操作

### 立即操作（必须）

```powershell
# 1. 进入项目目录
cd "c:\Users\chenl\OfficeAddinApps\ProofRead - 副本"

# 2. 上传文件
.\upload.bat

# 按照脚本提示操作
```

### 服务器操作（必须）

```bash
# SSH 登录
ssh root@123.56.67.218

# 重启 Nginx
systemctl restart nginx

# 验证状态
systemctl status nginx
```

### 验证操作（必须）

1. 打开浏览器
2. 访问 `https://www.md-yk.com:4443/taskpane.html`
3. 确认看到有样式的登陆界面
4. 关闭 Word，重启 Word
5. 点击插件按钮，确认样式正确

---

## 📊 构建输出说明

`dist/` 目录包含以下文件（都需要上传）：

```
dist/
├── taskpane.html              # ⭐ 必需 - 主页面
├── taskpane.js                # ⭐ 必需 - JavaScript + CSS (包含所有样式)
├── f1a6e16b8d4852b443fd.css   # ⭐ 必需 - CSS 文件
├── commands.html              # ⭐ 必需 - 命令页面
├── commands.js                # 命令脚本
├── polyfill.js               # 浏览器兼容性
├── manifest-production.xml     # Office 插件配置
├── taskpane.js.map           # 调试用
├── commands.js.map           # 调试用
└── assets/                     # 资源文件夹
```

**关键点**：
- ✅ CSS 已嵌入在 `taskpane.js` 中（~100KB）
- ✅ 页面加载时会自动应用样式
- ✅ 不需要单独引用 CSS 文件

---

## 🔧 如果遇到问题

### 问题 1：上传脚本报错 - SSH 不可用

**解决方案 A**：使用 Git Bash
```bash
cd /c/Users/chenl/OfficeAddinApps/ProofRead\ -\ 副本
scp -r dist/* root@123.56.67.218:/var/www/proofread-frontend/
```

**解决方案 B**：使用图形工具
- 下载 WinSCP (免费)
- 主机：123.56.67.218
- 用户：root
- 密码：输入密码
- 上传 dist/ 中的所有文件到 /var/www/proofread-frontend/

### 问题 2：上传后页面仍显示旧样式

**原因**：缓存未清除

**解决方案**：
```bash
# 服务器上
ssh root@123.56.67.218
systemctl restart nginx
systemctl reload nginx

# 浏览器上
# 按 Ctrl + Shift + Delete 清除缓存
# 或使用无痕模式重新访问
```

### 问题 3：Unable to connect to server

**检查项**：
```bash
# 测试网络连接
ping 123.56.67.218

# 测试 SSH
ssh root@123.56.67.218
```

如果都能连接，检查：
- 密码是否正确
- 用户名是否正确（应该是 root）
- 文件权限是否正确

---

## 🎓 技术原理

### CSS 加载流程

1. **编译阶段**
   - Webpack 发现 `import "./taskpane.css"`
   - CSS Loader 解析 CSS 文件
   - Style Loader 生成 JavaScript 代码
   - CSS 内容嵌入到 taskpane.js 中

2. **运行时**
   - 浏览器加载 taskpane.html
   - 执行 taskpane.js
   - Style Loader 代码执行
   - CSS 自动注入到 <head> 中
   - 样式应用到 DOM 元素

3. **结果**
   - 登陆界面显示正确样式
   - 按钮有颜色
   - 输入框有边框
   - 页面布局正确

### 为什么需要上传到远程服务器

因为 `manifest-production.xml` 指向的是：
```xml
<SourceLocation DefaultValue="https://www.md-yk.com:4443/taskpane.html"/>
```

Word 会从这个地址加载插件，所以远程服务器上的代码直接影响用户看到的样式。

---

## 📈 部署状态

| 项目 | 状态 | 说明 |
|------|------|------|
| 修复本地 CSS | ✅ 完成 | webpack 和 TypeScript 已配置 |
| 本地构建 | ✅ 完成 | npm run build 成功 |
| 生成 dist/ | ✅ 完成 | 所有文件已生成 |
| 验证 CSS | ✅ 完成 | CSS 已包含在 taskpane.js 中 |
| 创建上传脚本 | ✅ 完成 | upload.bat 已创建 |
| 上传到服务器 | ⏳ 待执行 | 需要您运行 upload.bat |
| 服务器配置 | ⏳ 待执行 | 需要您重启 Nginx |
| 验证部署 | ⏳ 待执行 | 需要您浏览器验证 |

---

## 💡 建议

1. **备份**：上传前在服务器上备份旧版本
   ```bash
   cp -r /var/www/proofread-frontend /var/www/proofread-frontend.backup
   ```

2. **测试**：先在测试环境验证，再部署到生产环境

3. **监控**：部署后监控错误日志
   ```bash
   tail -f /var/www/proofread-frontend/*.log
   ```

4. **版本控制**：使用日期标记版本
   ```bash
   cp -r /var/www/proofread-frontend /var/www/proofread-frontend.v20260204
   ```

---

## 📞 相关命令汇总

### 本地命令
```powershell
# 构建（已完成）
npm run build

# 上传（待执行）
.\upload.bat

# 或手动上传
scp -r dist/* root@123.56.67.218:/var/www/proofread-frontend/
```

### 服务器命令
```bash
# 登录
ssh root@123.56.67.218

# 检查文件
ls -la /var/www/proofread-frontend/

# 重启 Nginx
systemctl restart nginx

# 查看日志
tail -f /var/log/nginx/error.log

# 验证 Nginx 配置
nginx -t
```

### 浏览器测试
```
https://www.md-yk.com:4443/taskpane.html
```

---

## ✨ 完成后的效果

上传并部署完成后：

✅ 登陆界面显示正确样式
✅ 按钮显示蓝色（登录）和绿色（注册）
✅ 输入框有灰色边框
✅ 页面布局正确
✅ 所有 UI 元素有样式
✅ Word 插件能正常加载并显示样式

---

## 🚀 开始部署

**您现在可以**：

1. 打开 PowerShell
2. 进入项目目录
3. 运行 `.\upload.bat`
4. 按提示操作
5. 完成！

---

**预计时间**：5-10 分钟

**难度等级**：⚪ 简单（主要是上传文件）

**风险等级**：🟢 低（仅更新前端，不影响后端）

祝您部署顺利！🎉
