# Dify 工作流集成配置说明

## 功能说明

ProofRead 插件集成了 Dify 工作流，可以对 Word 文档进行全文校对。

### 工作流程

1. **登录** - 在任务窗格中输入账号和密码
2. **提取全文** - 自动获取 Word 文档的全部文本内容（最多 4000 字符）
3. **调用 Dify** - 将全文发送到 Dify 工作流进行校对
4. **显示结果** - 在"工作流任务结果"区域显示校对建议

## 配置步骤

### 1. 设置环境变量

复制 `.env.example` 为 `.env` 文件：

```bash
cp .env.example .env
```

### 2. 填写 Dify API 配置

在 `.env` 文件中填写以下信息：

```env
# Dify Chat API 地址
DIFY_WORKFLOW_URL=https://api.dify.ai/v1/chat-messages

# Dify API Key (从 Dify 控制台获取)
DIFY_API_KEY=app-xxxxxxxxxxxxxxxxx

# Dify 工作流 ID (可选)
DIFY_WORKFLOW_ID=your-workflow-id
```

#### 获取 Dify API Key 的步骤：

1. 登录你的 Dify 平台
2. 进入应用设置
3. 在 API 访问部分找到 API Key
4. 复制并粘贴到 `.env` 文件中

### 3. 安装依赖并构建

```bash
npm install
npm run build:dev
```

### 4. 启动调试

在 VS Code 中按 F5，或运行：

```bash
npm run start -- desktop --app word
```

## 使用说明

1. **打开 Word** - 插件会自动加载到 Word 中
2. **打开任务窗格** - 点击"显示任务窗格"按钮
3. **登录** - 输入账号密码并点击"登录/注册"
4. **等待处理** - 插件会自动：
   - 提取 Word 文档全文
   - 调用 Dify 工作流
   - 显示校对结果
5. **重新运行** - 点击"重新运行工作流"按钮可以再次校对

## 技术细节

### API 调用

插件使用 Dify 的 Chat Messages API：

```typescript
POST https://api.dify.ai/v1/chat-messages
Headers:
  Content-Type: application/json
  Authorization: Bearer {API_KEY}
Body:
{
  "query": "请帮我审校这段文本",
  "inputs": {},
  "response_mode": "blocking",
  "user": "word-addin-user"
}
```

### 文本提取

- 提取 Word 文档的所有段落文本
- 默认限制为 4000 字符（可在代码中调整）
- 忽略空段落

### 结果显示

- 显示在"工作流任务结果"区域
- 支持多行文本和格式化输出
- 包含对话 ID 便于追踪

## 故障排除

### 常见问题

**问题**: 显示"未配置 Dify API 地址"
- **解决**: 检查 `.env` 文件是否正确配置
- 重新构建项目：`npm run build:dev`

**问题**: API 调用失败
- **解决**: 
  - 检查 API Key 是否正确
  - 确认 Dify 服务可访问
  - 查看浏览器控制台错误信息

**问题**: 没有提取到文档内容
- **解决**: 
  - 确保 Word 文档中有文本内容
  - 检查文档权限

## 自定义配置

### 调整文本长度限制

在 `taskpane.ts` 中修改：

```typescript
const docText = await getDocumentText(4000); // 修改这里的数字
```

### 自定义 Dify 查询

修改 `callDifyWorkflow` 函数中的 `query` 字段：

```typescript
const payload = {
  query: "你的自定义提示词",
  // ...
};
```

## 开发建议

- 测试前先在 Dify 平台测试工作流
- 使用较小的文档进行初始测试
- 查看浏览器开发者工具的网络标签了解 API 调用详情
