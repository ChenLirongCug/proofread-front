# Dify 工作流集成完整指南

## 概述

ProofRead Word 插件集成了 Dify AI 工作流进行文档校对。本文档详细说明了整个请求链路、配置方式和故障排查。

---

## 请求链路图

```
┌─────────────────┐
│  Word 文档      │
└────────┬────────┘
         │ 提取全文
         ↓
┌────────────────────────────┐
│  前端 (taskpane.ts)        │
│  API_BASE_URL = ''         │ ← webpack proxy 转发
│  DIFY_API_URL =            │
│  /api/dify/chat-messages   │
└────────┬───────────────────┘
         │ fetch(POST)
         ↓
┌──────────────────────────────┐
│  Webpack DevServer (3000)    │
│  Proxy Config:               │
│  context: /api/dify/*        │ ← 拦截请求
│  target: www.md-yk.com:4443  │ ← 转发到后端
└────────┬─────────────────────┘
         │ HTTP CONNECT
         ↓
┌─────────────────────────────────┐
│  后端 (app-pg.ts:3001)          │
│  POST /api/dify/chat-messages   │ ← 接收请求
│  CORS 中间件验证                │ ← 检查来源
│  DIFY_WORKFLOW_URL =            │ ← 读取环境变量
│  http://123.56.67.218:9090/... │
└────────┬────────────────────────┘
         │ fetch(POST) with Bearer token
         ↓
┌────────────────────────────────┐
│  Dify 工作流 API                │
│  (123.56.67.218:9090)          │
│  POST /v1/chat-messages        │ ← 真实 API
│  Headers:                       │
│  - Authorization: Bearer ...   │
│  Body:                         │
│  - inputs: {}                  │
│  - query: "审校文本"           │
│  - user: "word-addin-user"     │
└────────┬─────────────────────────┘
         │ 处理模型推理
         │ 生成校对建议
         ↓
┌────────────────────────────────┐
│  Dify 返回响应                  │
│  {                             │
│    answer: "校对建议...",       │
│    conversation_id: "...",     │
│    message_id: "..."           │
│  }                             │
└────────┬─────────────────────────┘
         │
         ↓ 返回链路反向
┌────────────────────────────┐
│  后端转发响应              │
│  res.json(data)            │ ← 代理返回
└────────┬───────────────────┘
         │
         ↓
┌──────────────────────────────┐
│  Webpack DevServer 返回      │
│  解除 CORS 限制              │
└────────┬─────────────────────┘
         │
         ↓
┌────────────────────────────┐
│  前端接收结果              │
│  更新 UI 显示校对建议      │
└────────────────────────────┘
```

---

## 完整配置清单

### 1. 前端配置

#### 文件: `src/taskpane/taskpane.ts`

```typescript
// 第 7 行：API 基础 URL
const API_BASE_URL = '';  // 空字符串，使用相对路径

// 第 1688-1690 行：Dify API URL
const DIFY_API_URL = `${API_BASE_URL}/api/dify/chat-messages`;

// 第 1690+ 行：调用 Dify 工作流
async function callDifyWorkflow(inputs: Record<string, any>): Promise<any> {
  console.log("调用Dify工作流（通过后端代理）:", DIFY_API_URL);
  
  const payload = {
    inputs: inputs.inputs || {},                          // Dify 工作流输入
    query: inputs.text || inputs.query || "请帮我审校这段文本",
    user: inputs.user || "word-addin-user"
  };
  
  console.log("发送到 Dify 的请求载荷:", JSON.stringify(payload, null, 2));
  
  const headers: Record<string, string> = { 
    "Content-Type": "application/json"
  };
  
  // 如果有 token 则附带认证头
  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  
  try {
    const resp = await fetch(DIFY_API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    
    console.log("Dify API 响应状态:", resp.status);
    
    if (!resp.ok) {
      const text = await resp.text();
      console.error("Dify API 错误响应:", text);
      throw new Error(`Dify API error: ${resp.status} ${text}`);
    }
    
    const data = await resp.json();
    console.log("Dify API 返回的完整数据:", data);
    return data;
  } catch (error: any) {
    console.error("Fetch 错误详情:", error);
    throw error;
  }
}
```

### 2. Webpack 代理配置

#### 文件: `webpack.config.js` 第 100-130 行

```javascript
devServer: {
  // CORS 头配置
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  },
  
  // HTTPS 服务器
  server: {
    type: "https",
    options: await getHttpsOptions(),
  },
  
  port: 3000,
  
  // API 代理配置
  proxy: [
    {
      // 匹配这些路径的请求
      context: ['/api/auth', '/api/token', '/api/payment', '/api/wxpay', '/api/dify'],
      
      // 转发到后端
      target: 'https://www.md-yk.com:4443',
      
      // 改变 Origin 头
      changeOrigin: true,
      
      // 不验证 HTTPS 证书
      secure: false,
      
      logLevel: 'debug',
      
      // 请求拦截
      onProxyReq: (proxyReq, req, res) => {
        console.log('[Proxy] 后端API请求:', req.method, req.url, 
                    '-> https://www.md-yk.com:4443' + req.url);
        
        // 转发 Authorization 头
        if (req.headers.authorization) {
          proxyReq.setHeader('Authorization', req.headers.authorization);
          console.log('[Proxy] 转发Authorization头');
        }
      },
      
      // 错误处理
      onError: (err, req, res) => {
        console.error('[Proxy] 后端API代理错误:', err.message);
      }
    }
  ],
}
```

### 3. 后端路由实现

#### 文件: `ProofRead-Backend/src/app-pg.ts` 第 992+ 行

```typescript
// CORS 中间件
const cors = require('cors');
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') || [
    'http://localhost:3000',
    'https://www.md-yk.com'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200
}));

// Dify 代理路由
app.post('/api/dify/chat-messages', async (req: Request, res: Response) => {
  try {
    // 从环境变量读取 Dify 配置
    const difyUrl = process.env.DIFY_WORKFLOW_URL 
      || 'http://123.56.67.218:9090/v1/chat-messages';
    const difyApiKey = process.env.DIFY_API_KEY 
      || 'app-9oMwJp1oTOqUJujRn7HhHQRX';
    
    console.log('📡 Dify代理请求:', { 
      url: difyUrl, 
      hasApiKey: !!difyApiKey, 
      body: req.body 
    });
    
    // 调用真实 Dify API
    const response = await fetch(difyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${difyApiKey}`
      },
      body: JSON.stringify(req.body)
    });
    
    const data = await response.json();
    console.log('✅ Dify响应:', { 
      status: response.status, 
      data 
    });
    
    // 返回 Dify 的原始响应
    res.status(response.status).json(data);
    
  } catch (error: any) {
    console.error('❌ Dify代理错误:', error);
    res.status(500).json({ 
      error: 'Dify API调用失败', 
      message: error.message 
    });
  }
});
```

### 4. 环境变量配置

#### 文件: `ProofRead-Backend/.env`

```env
# Dify API 配置
DIFY_WORKFLOW_URL=http://123.56.67.218:9090/v1/chat-messages
DIFY_API_KEY=app-9oMwJp1oTOqUJujRn7HhHQRX

# CORS 允许源
CORS_ORIGIN=http://localhost:3000,https://www.md-yk.com

# 其他配置...
NODE_ENV=development
PORT=3001
```

---

## Dify API 数据格式

### 请求格式

```typescript
// 前端发送的 Payload
{
  "inputs": {},                          // ← Dify 工作流输入参数（必须）
  "query": "请帮我审校这段文本",         // ← 用户查询或指令（可选）
  "user": "word-addin-user"              // ← 用户标识（可选）
}
```

### 响应格式

```json
{
  "answer": "您的文档存在以下问题：\n1. 第二段第三句有语法错误...",
  "conversation_id": "conv-123abc",
  "message_id": "msg-456def",
  "mode": "chat",
  "created_at": 1672531200
}
```

### 完整请求示例

```bash
# 直接调用后端 Dify 代理
curl -X POST http://localhost:3001/api/dify/chat-messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer app-key-or-user-token" \
  -d '{
    "inputs": {},
    "query": "请帮我审校这段文本：天气很晴朗，阳光洒在绿色的树木上。",
    "user": "word-addin-user"
  }'

# 生产环境（通过 Nginx HTTPS）
curl -X POST https://www.md-yk.com/api/dify/chat-messages \
  -H "Content-Type: application/json" \
  -d '{
    "inputs": {},
    "query": "请审校文本...",
    "user": "word-addin-user"
  }'
```

---

## 启动和测试步骤

### 第 1 步：启动后端

```bash
cd ProofRead-Backend

# 选项 A: 开发模式
npm run dev

# 选项 B: 使用 Docker Compose
docker-compose up -d

# 验证后端运行
curl http://localhost:3001/health
# 返回: {"status": "healthy", ...}
```

### 第 2 步：启动前端开发服务器

```bash
# 在项目根目录
npm run dev-server
# 或 Webpack watch 模式
npm run watch
```

### 第 3 步：启动 Word 调试

```bash
# 在 VS Code 中按 F5
# 或运行命令
npm run start -- desktop --app word
```

### 第 4 步：测试 Dify 调用

1. 打开 Word 中的任务窗格
2. 输入账号密码登录
3. 在 Word 文档中选择文本
4. 点击"选区审校"按钮

### 第 5 步：查看日志

**后端终端**:
```
📡 Dify代理请求: { url: 'http://123.56.67.218:9090/v1/chat-messages', hasApiKey: true, body: {...} }
✅ Dify响应: { status: 200, data: {...} }
```

**前端浏览器 DevTools (Console)**:
```
调用Dify工作流（通过后端代理）: /api/dify/chat-messages
发送到 Dify 的请求载荷: { inputs: {}, query: '...', user: 'word-addin-user' }
Dify API 响应状态: 200
Dify API 返回的完整数据: { answer: '...', conversation_id: '...', ... }
```

---

## 常见问题和故障排查

### 问题 1: 前端显示 "网络请求失败" 错误

**症状**: 点击"选区审校"按钮后显示网络错误

**可能原因**:
1. ❌ 后端未启动
2. ❌ Webpack proxy 配置错误
3. ❌ CORS 配置缺失
4. ❌ HTTPS 证书问题

**解决方案**:

```bash
# 1. 检查后端是否运行
curl http://localhost:3001/health

# 2. 检查 webpack.config.js 中的 proxy 配置
# context 应该包含 '/api/dify'
# target 应该是正确的后端地址

# 3. 查看浏览器 Network 标签
# 检查请求是否被转发到正确的地址

# 4. 查看浏览器 Console 标签
# 查看详细的错误信息
```

### 问题 2: 后端返回 "Dify 代理错误"

**症状**: 后端日志显示 "❌ Dify代理错误"

**可能原因**:
1. ❌ DIFY_WORKFLOW_URL 或 DIFY_API_KEY 未配置
2. ❌ Dify 服务器无法连接（网络问题）
3. ❌ Dify API Key 过期或无效
4. ❌ Dify 服务器响应超时

**解决方案**:

```bash
# 1. 检查环境变量
env | grep DIFY

# 2. 验证 Dify API 是否可访问
curl -X POST http://123.56.67.218:9090/v1/chat-messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer app-9oMwJp1oTOqUJujRn7HhHQRX" \
  -d '{"inputs": {}, "query": "test", "user": "test"}'

# 3. 查看后端日志
# 在后端终端查看详细的错误消息
```

### 问题 3: Dify 返回 "inputs Field required"

**症状**: Dify API 返回验证错误

**原因**: 请求 payload 缺少 `inputs` 字段

**解决方案**: 确保 payload 始终包含 `inputs` 字段（可为空）:

```typescript
// ✅ 正确
const payload = {
  inputs: {},                    // 必须包含此字段
  query: "审校文本",
  user: "word-addin-user"
};

// ❌ 错误
const payload = {
  query: "审校文本",              // 缺少 inputs 字段
  user: "word-addin-user"
};
```

### 问题 4: CORS 错误 "No Access-Control-Allow-Origin header"

**症状**: 浏览器 Console 显示：
```
Access to XMLHttpRequest at 'https://www.md-yk.com:4443/api/dify/chat-messages' 
from origin 'https://localhost:3000' has been blocked by CORS policy
```

**原因**: 后端 CORS 配置不正确或前端地址不在允许列表中

**解决方案**:

```typescript
// 后端 .env 中配置
CORS_ORIGIN=http://localhost:3000,https://www.md-yk.com,https://localhost:3000

// 或在代码中：
app.use(cors({
  origin: ['http://localhost:3000', 'https://www.md-yk.com'],
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

### 问题 5: 请求超时或响应缓慢

**症状**: Dify API 长时间无响应

**原因**:
1. Dify 模型推理耗时长
2. 网络延迟
3. 服务器负载过高

**解决方案**:

```typescript
// 增加 fetch 超时（在后端）
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 120000); // 120 秒

try {
  const response = await fetch(difyUrl, {
    method: 'POST',
    headers: {...},
    body: JSON.stringify(req.body),
    signal: controller.signal  // 超时信号
  });
} finally {
  clearTimeout(timeoutId);
}

// 在前端显示加载进度
const loadingStatus = document.getElementById("loading-status");
if (loadingStatus) {
  loadingStatus.textContent = "处理中... 请稍候";
}
```

### 问题 6: 前端收到响应但 UI 未更新

**症状**: 控制台显示"Dify API 返回的完整数据"，但 UI 未显示校对建议

**原因**: UI 更新逻辑有问题，或 `answer` 字段为空

**解决方案**:

```typescript
// 检查响应中是否有 answer 字段
if (!data.answer) {
  console.error('Dify 响应缺少 answer 字段:', data);
  showError('未获取到校对结果');
  return;
}

// 更新 UI
const resultContainer = document.getElementById("dify-result");
const statusEl = document.getElementById("workflow-result");

if (resultContainer && statusEl) {
  statusEl.textContent = '校对完成';
  resultContainer.textContent = data.answer;
  resultContainer.style.display = 'block';
}
```

---

## 性能优化建议

### 1. 缓存 Dify 响应

```typescript
// 使用 Redis 缓存 Dify 响应（避免重复调用）
const redis = require('redis');
const client = redis.createClient();

app.post('/api/dify/chat-messages', async (req: Request, res: Response) => {
  // 生成缓存 key
  const cacheKey = `dify:${JSON.stringify(req.body)}`;
  
  // 检查缓存
  const cached = await client.get(cacheKey);
  if (cached) {
    console.log('✅ Dify 缓存命中');
    return res.json(JSON.parse(cached));
  }
  
  // 调用 API...并缓存结果
  const data = await response.json();
  await client.setex(cacheKey, 3600, JSON.stringify(data)); // 1 小时过期
  
  res.json(data);
});
```

### 2. 限制请求频率

```typescript
// 使用 express-rate-limit 防止频繁请求
const rateLimit = require('express-rate-limit');

const difyLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,   // 1 分钟
  max: 10,                    // 最多 10 个请求
  message: 'Dify API 调用过于频繁，请稍后再试'
});

app.post('/api/dify/chat-messages', difyLimiter, async (req, res) => {
  // ...
});
```

### 3. 异步处理

```typescript
// 使用消息队列处理长耗时任务
const queue = require('bull');
const difyQueue = new queue('dify-tasks');

app.post('/api/dify/chat-messages', async (req: Request, res: Response) => {
  // 立即返回，后台处理
  const job = await difyQueue.add(req.body);
  res.json({ jobId: job.id, status: 'processing' });
});

// 后台处理队列任务
difyQueue.process(async (job) => {
  const response = await fetch(difyUrl, {
    method: 'POST',
    body: JSON.stringify(job.data)
  });
  return await response.json();
});
```

---

## 生产环境检查清单

部署到生产前，请检查以下项目：

- [ ] DIFY_API_KEY 已正确配置
- [ ] DIFY_WORKFLOW_URL 指向生产 Dify 服务器
- [ ] CORS_ORIGIN 仅包含前端域名（不使用 `*`）
- [ ] HTTPS 诵书已配置并有效
- [ ] 后端已部署到服务器
- [ ] Nginx 反向代理已配置
- [ ] 防火墙已开放 443 和 80 端口
- [ ] 日志监控已配置
- [ ] 错误告警已配置
- [ ] 性能监控已配置
- [ ] 备份策略已制定

---

## 参考文档

- [主配置汇总](后端API配置汇总.md)
- [后端项目指南](BACKEND-PROJECT-GUIDE.md)
- [Dify 官方文档](https://docs.dify.ai)
- [Office Add-in 开发文档](https://learn.microsoft.com/office/dev/add-ins/)

---

**文档版本**: 1.0  
**最后更新**: 2026-03-04
