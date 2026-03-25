# 右键菜单"芝麻放大镜"功能测试指南

## 功能说明

已成功实现右键菜单功能：在Word文档中选中文本后，右键菜单会出现"芝麻放大镜"选项，点击后实现与"审校"按钮相同的审校功能。

## 已实现的功能

### 1. Manifest配置 (manifest.xml)
- ✅ 添加了 `ContextMenu` ExtensionPoint
- ✅ 配置了 `ContextMenuText` 菜单项
- ✅ 设置了图标和提示文本
- ✅ 绑定了 `onContextMenuProof` 函数

### 2. Commands处理 (src/commands/commands.ts)
- ✅ 实现了 `onContextMenuProof` 函数
- ✅ 获取选中的文本
- ✅ 将文本存储到 `OfficeRuntime.storage` 或 `document.settings`
- ✅ 自动打开任务窗格

### 3. 任务窗格处理 (src/taskpane/taskpane.ts)
- ✅ 在启动时检查 `proofread_selection` 存储
- ✅ 实现了 `startSelectionScan` 函数
- ✅ 调用 Dify 工作流进行审校
- ✅ 在文档中高亮显示错误
- ✅ 不扣除token（通过 user: 'word-addin-selection' 标识）

## 测试步骤

### 前提条件
1. 后端服务器运行在 http://localhost:3001
2. 前端dev server运行在 http://localhost:3000
3. 已登录test账号（token余额: 10000）

### 测试流程

#### 步骤1：启动服务
```powershell
# 启动后端
cd C:\Users\chenl\OfficeAddinApps\ProofRead-Backend
.\启动后端服务器.bat

# 启动Word调试
# 在VSCode中按 F5 或选择 "Debug: Word Desktop"
```

#### 步骤2：在Word中测试
1. **打开Word文档**
   - Word会自动加载芝麻放大镜插件
   - 任务窗格会显示在右侧

2. **输入测试文本**
   - 在Word文档中输入一些测试文本
   - 例如："这是一个测试文档，里面可能包含一些错误。"

3. **使用右键菜单**
   - 用鼠标选中文档中的文本
   - 右键点击选中的文本
   - 在弹出的右键菜单中找到"芝麻放大镜"选项
   - 点击"芝麻放大镜"

4. **观察结果**
   - 任务窗格会自动打开（如果之前关闭了）
   - 状态显示："正在审校所选内容…"
   - Dify API返回审校结果
   - 结果显示在任务窗格中
   - 错误文本会在文档中高亮显示
   - 完成后状态显示："所选内容审校完成"

#### 步骤3：验证功能
- [ ] 右键菜单中出现"芝麻放大镜"选项
- [ ] 点击后任务窗格自动打开
- [ ] 任务窗格显示审校状态
- [ ] 调用Dify API成功
- [ ] 审校结果正确显示
- [ ] 错误在文档中高亮
- [ ] token余额不变（选中文本审校不扣费）

## 功能对比：右键菜单 vs 审校按钮

| 特性 | 右键菜单 | 审校按钮 |
|------|---------|---------|
| 触发方式 | 选中文本 → 右键 → 点击"芝麻放大镜" | 点击"审校"按钮 |
| 审校范围 | 仅选中的文本 | 整个文档 |
| token扣费 | 不扣费 | 按字数扣费 |
| 打开方式 | 自动打开任务窗格 | 任务窗格需已打开 |
| 适用场景 | 快速审校段落/句子 | 全文档审校 |

## 技术实现细节

### 数据流程
```
1. 用户选中文本 → 右键 → 点击"芝麻放大镜"
2. onContextMenuProof() 捕获选中文本
3. 文本存储到 OfficeRuntime.storage['proofread_selection']
4. Office.addin.showAsTaskpane() 打开任务窗格
5. 任务窗格启动时检测到 proofread_selection
6. 调用 startSelectionScan(selectedText)
7. callDifyWorkflow({ text, user: 'word-addin-selection' })
8. 解析返回的审校结果
9. highlightErrorInWord() 高亮错误
10. 显示结果，不扣除token
```

### 关键代码位置

**manifest.xml (第61-76行)**
```xml
<ExtensionPoint xsi:type="ContextMenu">
  <OfficeMenu id="ContextMenuText">
    <Control xsi:type="Button" id="ContextMenuProofButton">
      ...
      <Action xsi:type="ExecuteFunction">
        <FunctionName>onContextMenuProof</FunctionName>
      </Action>
    </Control>
  </OfficeMenu>
</ExtensionPoint>
```

**src/commands/commands.ts (第14-45行)**
```typescript
async function onContextMenuProof(event: Office.AddinCommands.Event) {
  Office.context.document.getSelectedDataAsync(...);
  await OfficeRuntime.storage.setItem('proofread_selection', selectedText);
  Office.addin.showAsTaskpane();
  event.completed();
}
```

**src/taskpane/taskpane.ts (第171-185行)**
```typescript
// 启动时检查
const sel = await OfficeRuntime.storage.getItem('proofread_selection');
if (sel) {
  await OfficeRuntime.storage.removeItem('proofread_selection');
  startSelectionScan(String(sel));
}
```

**src/taskpane/taskpane.ts (第1501-1536行)**
```typescript
async function startSelectionScan(selectedText: string) {
  // 显示状态
  // 调用Dify API
  // 解析结果
  // 高亮错误
}
```

## 常见问题

### Q1: 右键菜单中没有显示"芝麻放大镜"
**解决方案：**
- 确保已选中文本（必须有选中内容）
- 重新加载插件：关闭Word，重新启动调试
- 检查manifest.xml是否正确加载

### Q2: 点击后没有反应
**解决方案：**
- 检查浏览器控制台（F12）查看错误
- 确认后端API运行正常（http://localhost:3001/health）
- 检查前端dev server运行正常（http://localhost:3000）

### Q3: 审校结果不显示
**解决方案：**
- 检查Dify API配置
- 查看浏览器控制台的网络请求
- 确认登录状态有效

### Q4: token余额减少了
**解决方案：**
- 确认使用的是右键菜单功能（user: 'word-addin-selection'）
- 检查后端日志确认请求参数

## 构建状态

- ✅ webpack编译成功 (1570ms)
- ✅ dist/commands.js 包含 onContextMenuProof
- ✅ dist/taskpane.js 包含 startSelectionScan
- ✅ manifest.xml 配置完整

## 下一步

1. **测试功能**：按照上述步骤在Word中测试
2. **收集反馈**：记录使用体验和问题
3. **优化体验**：根据反馈改进功能
4. **生产部署**：测试通过后部署到生产环境

---

**更新时间**: 2026年1月22日
**状态**: ✅ 功能已实现并编译完成，等待测试
