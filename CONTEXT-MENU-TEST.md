# 右键菜单功能验证说明

## 已实现功能

在 Word 文档中选中文本 → 右键 → 选择"芝麻放大镜"，将触发与"审校"按钮相同的审校流程：
- 获取所选文本
- 保存到共享存储（OfficeRuntime.storage 或 document.settings）
- 自动打开任务窗格
- 读取所选文本并调用 Dify API 进行审校
- 在任务窗格显示审校结果
- 在文档中高亮/标注错误位置

## 测试步骤

### 方式一：使用 Office Add-ins Development Kit（推荐）

1. 在 VS Code 中打开 Office Add-ins Development Kit 扩展
2. 点击 "Preview Your Office Add-in (F5)"
3. 选择 "Word Desktop (Edge Chromium)"
4. 等待 Word 启动并加载 Add-in

### 方式二：手动启动开发服务器并侧载

```powershell
# 启动开发服务器
npm run dev-server

# 在 Word 中：
# 文件 → 选项 → 信任中心 → 信任中心设置 → 受信任的加载项目录
# 添加: C:\Users\chenl\OfficeAddinApps\ProofRead - 副本
# 重启 Word → 插入 → 我的加载项 → 共享文件夹 → 选择 ProofRead
```

### 测试操作

1. **登录**（如果未登录）：
   - 在任务窗格输入账号密码
   - 点击"登录"

2. **测试右键菜单**：
   - 在 Word 文档中输入一段文本（例如："这是一个测试句子，用于验证芝麻放大镜的右键菜单功能。"）
   - 选中这段文本
   - 右键 → 选择"芝麻放大镜"
   - 观察：
     - 任务窗格是否自动打开/切换到前台
     - 顶部状态显示"正在审校所选内容…"
     - 审校结果显示在任务窗格中
     - 文档中错误位置是否被红色波浪线标注

3. **对比全文审校**：
   - 点击任务窗格中的"审校"按钮
   - 验证行为是否与右键菜单一致

## 预期结果

### 成功标志
- ✅ 右键菜单中显示"芝麻放大镜"选项
- ✅ 点击后任务窗格显示审校状态
- ✅ Dify API 返回审校结果
- ✅ 错误在任务窗格和文档中同步显示

### 可能的问题与解决

1. **右键菜单不显示**
   - 原因：Office 版本过旧，不支持 ContextMenu 扩展点
   - 解决：升级 Office 或使用"审校"按钮

2. **任务窗格未自动打开**
   - 原因：某些 Office 版本不支持 `Office.addin.showAsTaskpane()`
   - 解决：手动打开任务窗格（Home → 芝麻放大镜按钮）

3. **选中文本未被审校**
   - 检查控制台是否有 `proofread_selection` 相关日志
   - 检查 OfficeRuntime.storage 或 document.settings 读写权限

## 控制台日志检查点

在 Word 任务窗格按 `Ctrl+Alt+I` 打开开发者工具，观察：

```
✅ Office is ready, host: Word
✅ 正在审校所选内容…
✅ Dify API URL: /api/dify/chat-messages
✅ 发送到 Dify 的请求载荷: {...}
✅ Dify API 响应状态: 200
✅ 所选内容审校完成
```

## 构建信息

- 构建版本：开发版 (npm run build:dev)
- 构建时间：2026-01-22
- Webpack 编译：成功（3634 ms）
- 生成文件：
  - dist/taskpane.js (127 KiB)
  - dist/commands.js (7.57 KiB)
  - dist/manifest.xml (5.06 KiB)

## 下一步

如需在生产环境部署，请：
1. 构建生产版本：`npm run build`
2. 更新 manifest.xml 中的 URL 为生产地址
3. 部署到 https://www.md-yk.com
4. 提交到 Microsoft AppSource
