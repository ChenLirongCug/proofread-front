# ProofRead 后端 API 服务配置完整汇总

## 目录
1. [后端项目位置和启动](#后端项目位置和启动)
2. [CORS 配置](#cors-配置)
3. [Dify Chat-Messages 路由实现](#dify-chat-messages-路由实现)
4. [环境变量配置](#环境变量配置)
5. [代理和转发配置](#代理和转发配置)
6. [HTTPS/SSL 配置](#httpssl-配置)
7. [前端 API 调用实现](#前端-api-调用实现)
8. [API 端点汇总](#api-端点汇总)

---

## 后端项目位置和启动

### 项目位置

后端项目文件位置（已完成框架）：

```
c:\Users\chenl\OfficeAddinApps\ProofRead - 副本\ProofRead-Backend\
```

### 项目结构

```
ProofRead-Backend/
├── src/
│   ├── app.ts                    # Express 应用入口
│   ├── app-pg.ts                 # PostgreSQL 版本入口（生产环境）
│   ├── config/
│   │   └── redis.ts              # Redis 客户端配置
│   ├── controllers/
│   │   ├── auth.controller.ts    # 认证接口（注册、登录）
│   │   ├── token.controller.ts   # Token 接口（余额、消费历史）
│   │   └── payment.controller.ts # 支付接口（充值、订单、回调）
│   ├── database/
│   │   ├── connection.ts         # PostgreSQL 连接池、事务管理
│   │   └── migrations.ts         # 数据库初始化脚本（6 张表）
│   ├── middleware/
│   │   └── auth.middleware.ts    # JWT 认证、错误处理、日志
│   ├── services/
│   │   ├── auth.service.ts       # 认证业务逻辑（密码哈希、JWT）
│   │   ├── token.service.ts      # Token 管理（扣减、充值、查询）
│   │   └── payment.service.ts    # 支付业务（微信 API、回调）
│   ├── utils/
│   │   ├── encryption.ts         # 密码哈希、签名、AES 加密
│   │   ├── validators.ts         # 输入验证（账号、密码、金额）
│   │   ├── constants.ts          # 响应码、消息、辅助函数
│   │   └── logger.ts             # Winston 日志（可选）
│   └── jobs/
│       └── order-expiry.job.ts   # 定时任务：清理过期订单
├── package.json                  # npm 依赖配置
├── tsconfig.json                 # TypeScript 编译器配置
├── .env.example                  # 环境变量模板
├── .env                          # 环境变量
├── Dockerfile                    # Docker 镜像构建
├── docker-compose.yml            # Docker 编排
└── README.md                     # 项目文档
```

### 启动命令

#### 方式 1: 本地开发（自动重启）
```bash
cd ProofRead-Backend
npm install
npm run dev
```

#### 方式 2: 使用 Docker Compose
```bash
cd ProofRead-Backend
docker-compose up -d
```

#### 方式 3: 生产模式
```bash
npm run build
npm start
```

#### 方式 4: VS Code 任务
```
"Backend: Install & Start" 任务：
cd ProofRead-Backend && npm install && npm run dev
```

### npm 脚本命令

| 命令 | 说明 |
|------|------|
| `npm install` | 安装依赖 |
| `npm run dev` | 开发模式（ts-node，自动重启） |
| `npm run build` | 编译 TypeScript 到 dist/ |
| `npm start` | 生产模式（node dist/app.js） |
| `npm run watch` | 监视模式（自动重新编译） |
| `npm run migrate` | 初始化数据库 |
| `npm run lint` | 检查代码风格 |
| `npm run lint:fix` | 自动修复代码风格 |
| `npm test` | 运行测试 |

---

## CORS 配置

### 1. 后端 CORS 中间件配置

**位置**: `src/app.ts` 或 `src/app-pg.ts`

```typescript
// Express CORS 中间件配置
const cors = require('cors');

app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') || [
    'http://localhost:3000',      // 本地开发
    'http://localhost:8000',      // 备用
    'https://www.md-yk.com'       // 生产环境
  ],
  credentials: true,              // 允许跨域请求携带 cookie
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200
}));

// Helmet 安全头
app.use(require('helmet')());
```

### 2. 前端 Webpack DevServer CORS 配置

**位置**: `webpack.config.js` 第 100+ 行

```javascript
devServer: {
  headers: {
    "Access-Control-Allow-Origin": "*",  // 允许所有来源
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  },
  server: {
    type: "https",
    options: await getHttpsOptions(),    // HTTPS 选项
  },
  port: process.env.npm_package_config_dev_server_port || 3000,
  
  // API 代理配置
  proxy: [
    {
      context: ['/api/auth', '/api/token', '/api/payment', '/api/wxpay', '/api/dify'],
      target: 'https://www.md-yk.com:4443',  // 生产后端
      changeOrigin: true,
      secure: false,                         // 忽略 HTTPS 证书验证
      logLevel: 'debug',
      onProxyReq: (proxyReq, req, res) => {
        console.log('[Proxy] 后端API请求:', req.method, req.url, '-> https://www.md-yk.com:4443' + req.url);
        // 转发 Authorization 头
        if (req.headers.authorization) {
          proxyReq.setHeader('Authorization', req.headers.authorization);
          console.log('[Proxy] 转发Authorization头');
        }
      },
      onError: (err, req, res) => {
        console.error('[Proxy] 后端API代理错误:', err.message);
      }
    }
  ],
}
```

### 3. 独立代理服务器配置

**位置**: `proxy-server.js` (可选，用于本地开发)

```javascript
// 简单的 Node.js 代理服务器
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIFY_API_BASE = 'http://123.56.67.218:9090';
const PORT = 3001;

const requestHandler = (req, res) => {
  // 设置 CORS 头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // 处理 OPTIONS 预检请求
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // 只代理 /v1/ 开头的路径
  if (!req.url.startsWith('/v1/')) {
    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  console.log(`[代理] ${req.method} ${req.url}`);
  
  // 转发请求到真实 API...
};

// 创建 HTTPS 服务器
const httpsOptions = {
  key: fs.readFileSync(path.join(require('os').homedir(), '.office-addin-dev-certs/localhost.key')),
  cert: fs.readFileSync(path.join(require('os').homedir(), '.office-addin-dev-certs/localhost.crt'))
};

const server = https.createServer(httpsOptions, requestHandler);
server.listen(PORT, () => {
  console.log(`✅ HTTPS 代理服务器运行在 https://localhost:${PORT}`);
});
```

#### 启动独立代理
```bash
node proxy-server.js
# 输出: ✅ HTTPS 代理服务器启动在 https://localhost:3001
#       使用方式: https://localhost:3001/v1/chat-messages
```

---

## Dify Chat-Messages 路由实现

### 完整路由实现

**位置**: `src/app-pg.ts` 第 992+ 行

```typescript
app.post('/api/dify/chat-messages', async (req: Request, res: Response) => {
  try {
    // 从环境变量读取 Dify 配置
    const difyUrl = process.env.DIFY_WORKFLOW_URL || 'http://123.56.67.218:9090/v1/chat-messages';
    const difyApiKey = process.env.DIFY_API_KEY || 'app-9oMwJp1oTOqUJujRn7HhHQRX';
    
    console.log('📡 Dify代理请求:', { url: difyUrl, hasApiKey: !!difyApiKey, body: req.body });
    
    // 调用 Dify API
    const response = await fetch(difyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${difyApiKey}`
      },
      body: JSON.stringify(req.body)
    });
    
    const data = await response.json();
    console.log('✅ Dify响应:', { status: response.status, data });
    
    // 返回响应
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

### Dify API Payload 格式

前端发送到后端的完整格式：

```typescript
// src/taskpane/taskpane.ts 第 1690+ 行
const payload = {
  inputs: {},                      // Dify 工作流输入参数
  query: "请帮我审校这段文本",     // 用户查询或工作流指令
  user: "word-addin-user"          // 用户标识
};
```

调用方法：

```typescript
// 调用 Dify 工作流（通过后端代理）
const DIFY_API_URL = `${API_BASE_URL}/api/dify/chat-messages`;

async function callDifyWorkflow(inputs: Record<string, any>): Promise<any> {
  const payload = {
    inputs: inputs.inputs || {},
    query: inputs.text || inputs.query || "请帮我审校这段文本",
    user: inputs.user || "word-addin-user"
  };

  const headers = { 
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
    
    if (!resp.ok) {
      const text = await resp.text();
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

### Dify API 响应结构

```json
{
  "answer": "审校建议内容...",
  "conversation_id": "conv-xxx",
  "message_id": "msg-xxx",
  "mode": "chat",
  "created_at": 1672531200
}
```

---

## 环境变量配置

### 工作区根目录 .env 文件

**位置**: `c:\Users\chenl\OfficeAddinApps\ProofRead - 副本\.env`

```env
# ========== 邮箱配置 ==========
SMTP_HOST=smtp.qq.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=1171159477@qq.com
SMTP_PASSWORD=yqugugooohsyiidd

# ========== 微信支付回调 ==========
WECHAT_NOTIFY_URL=https://www.md-yk.com/api/wxpay/callback
```

### 后端项目 .env 文件

**位置**: `ProofRead-Backend/.env`

复制 `.env.example` 之后填写：

```env
# ========== 服务器配置 ==========
NODE_ENV=development          # development/production
PORT=3001                     # 后端端口

# ========== PostgreSQL 数据库 ==========
DB_HOST=localhost
DB_PORT=5432
DB_NAME=proofread_db
DB_USER=proofread_user
DB_PASSWORD=your_secure_password

# ========== Redis 缓存 ==========
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password

# ========== JWT 认证 ==========
JWT_SECRET=your_super_secret_key_change_this_in_production
JWT_EXPIRY=7d

# ========== WeChat 支付 (从微信商户平台获取) ==========
WECHAT_MCHID=your_merchant_id
WECHAT_APPID=your_app_id
WECHAT_API_KEY=your_api_key
WECHAT_NOTIFY_URL=https://your-domain.com/api/payment/wechat-notify

# ========== CORS 跨域配置 ==========
CORS_ORIGIN=http://localhost:3000,http://localhost:8000,https://www.md-yk.com

# ========== Dify AI 配置 ==========
DIFY_WORKFLOW_URL=http://123.56.67.218:9090/v1/chat-messages
DIFY_API_KEY=app-9oMwJp1oTOqUJujRn7HhHQRX
DIFY_WORKFLOW_ID=your-workflow-id

# ========== Token 配置 ==========
TOKEN_CONVERSION_RATE=10000  # 1 元 = 10,000 Token
```

---

## 代理和转发配置

### 1. Webpack DevServer 代理

**作用**: 在开发环境中，前端通过 webpack-dev-server 代理后端 API 请求，解决 CORS 和混合内容问题。

**配置文件**: `webpack.config.js` 第 100-130 行

```javascript
proxy: [
  {
    // 代理所有 API 路由
    context: ['/api/auth', '/api/token', '/api/payment', '/api/wxpay', '/api/dify'],
    
    // 目标后端地址
    target: 'https://www.md-yk.com:4443',
    
    // 改变 Origin 头，使后端认为请求来自同源
    changeOrigin: true,
    
    // 忽略 HTTPS 证书验证（开发环境）
    secure: false,
    
    // 日志级别
    logLevel: 'debug',
    
    // 请求前处理
    onProxyReq: (proxyReq, req, res) => {
      console.log('[Proxy] 后端API请求:', req.method, req.url, '-> https://www.md-yk.com:4443' + req.url);
      
      // 转发 Authorization 头
      if (req.headers.authorization) {
        proxyReq.setHeader('Authorization', req.headers.authorization);
      }
    },
    
    // 错误处理
    onError: (err, req, res) => {
      console.error('[Proxy] 后端API代理错误:', err.message);
    }
  }
]
```

### 2. 请求流程

```
前端（HTTPS:3000）
    ↓ /api/dify/chat-messages
Webpack DevServer（:3000）
    ↓ 代理到 https://www.md-yk.com:4443
后端 API
    ↓ 代理到 Dify API（http://123.56.67.218:9090）
Dify AI 服务
```

### 3. 后端 Dify 调用链

```typescript
// 前端调用后端
POST /api/dify/chat-messages
  ↓
// 后端代理到 Dify
POST http://123.56.67.218:9090/v1/chat-messages
Headers: {
  'Content-Type': 'application/json',
  'Authorization': 'Bearer app-9oMwJp1oTOqUJujRn7HhHQRX'
}
Body: {
  "inputs": {},
  "query": "请帮我审校这段文本",
  "user": "word-addin-user"
}
  ↓
// Dify 返回响应
{
  "answer": "校对建议...",
  "conversation_id": "...",
  "message_id": "..."
}
```

---

## HTTPS/SSL 配置

### 1. 前端 HTTPS 配置

**位置**: `webpack.config.js` 第 108-113 行

前端开发服务器使用 HTTPS：

```javascript
devServer: {
  server: {
    type: "https",
    options: await getHttpsOptions(),  // 使用 Office Add-in 证书
  },
  port: 3000,
  ...
}
```

HTTPS 证书位置：
```
~/.office-addin-dev-certs/
├── localhost.crt      # 证书文件
└── localhost.key      # 私钥文件
```

### 2. 后端 HTTPS 配置（生产）

**位置**: 服务器上的 Nginx 反向代理

```nginx
# /etc/nginx/sites-available/proofread
server {
    listen 443 ssl;
    server_name www.md-yk.com;

    # SSL 证书配置
    ssl_certificate /etc/letsencrypt/live/www.md-yk.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/www.md-yk.com/privkey.pem;

    # Let's Encrypt 证书
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # 反向代理配置
    location / {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# HTTP 重定向到 HTTPS
server {
    listen 80;
    server_name www.md-yk.com;
    return 301 https://$server_name$request_uri;
}
```

### 3. SSL 证书获取与续期

```bash
# 安装 Certbot
sudo apt install certbot python3-certbot-nginx -y

# 申请 Let's Encrypt 免费证书
sudo certbot --nginx -d www.md-yk.com -d md-yk.com

# 测试证书续期
sudo certbot renew --dry-run

# 手动续期
sudo certbot renew
```

**证书自动续期**：Certbot 默认通过 systemd timer 每天检查，90 天到期前自动续期

### 4. 混合内容问题解决

**问题**: HTTPS 前端调用 HTTP API 被浏览器阻止

**解决方案**:
- ✅ 使用 Webpack proxy 在开发环境转发请求
- ✅ 生产环境通过 Nginx 反向代理提供 HTTPS
- ✅ 后端 API 必须可通过 HTTPS 访问

---

## 前端 API 调用实现

### 1. API 基础 URL 配置

**位置**: `src/taskpane/taskpane.ts` 第 7 行

```typescript
// API 基础 URL
// 开发环境：相对 URL（Webpack proxy 转发）
// 生产环境：完整域名
const API_BASE_URL = '';  // 空字符串使用相对路径
// 或生产环境：
// const API_BASE_URL = 'https://www.md-yk.com';
```

### 2. 通用 API 请求函数

```typescript
async function apiRequest(
  endpoint: string, 
  method: string = 'GET',
  body?: any,
  headers?: Record<string, string>
): Promise<any> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const options: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  };
  
  // 添加授权令牌
  const token = getAuthToken();
  if (token) {
    options.headers!['Authorization'] = `Bearer ${token}`;
  }
  
  if (body && (method === 'POST' || method === 'PUT')) {
    options.body = JSON.stringify(body);
  }
  
  try {
    const response = await fetch(url, options);
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || `HTTP ${response.status}`);
    }
    
    return await response.json();
  } catch (error: any) {
    console.error(`API 请求失败 ${method} ${url}:`, error.message);
    throw error;
  }
}
```

### 3. 具体 API 调用实现

#### 用户登录
```typescript
async function handleLogin(account: string, password: string) {
  const response = await apiRequest('/api/auth/login', 'POST', {
    account,
    password
  });
  
  // response: { userId, token, tokenBalance }
  return response.data;
}
```

#### 查询 Token 余额
```typescript
async function queryTokenBalance(): Promise<number> {
  const response = await apiRequest('/api/token/balance', 'GET');
  return response.data.availableBalance;
}
```

#### 调用 Dify 工作流
```typescript
async function callDifyWorkflow(inputs: Record<string, any>): Promise<any> {
  const DIFY_API_URL = `${API_BASE_URL}/api/dify/chat-messages`;
  
  const payload = {
    inputs: inputs.inputs || {},
    query: inputs.text || "请帮我审校这段文本",
    user: "word-addin-user"
  };
  
  const response = await fetch(DIFY_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${getAuthToken()}`
    },
    body: JSON.stringify(payload)
  });
  
  if (!response.ok) {
    throw new Error(`Dify API error: ${response.status}`);
  }
  
  return await response.json();
}
```

### 4. Token 存储和检索

```typescript
function getAuthToken(): string | null {
  return sessionStorage.getItem('authToken');
}

function setAuthToken(token: string) {
  sessionStorage.setItem('authToken', token);
}

function clearAuthToken() {
  sessionStorage.removeItem('authToken');
}
```

---

## API 端点汇总

### 认证相关 API

| 方法 | 路由 | 说明 | 请求体 | 响应 |
|------|------|------|--------|------|
| POST | `/api/auth/register` | 用户注册 | `{account, password}` | `{userId, token, tokenBalance}` |
| POST | `/api/auth/login` | 用户登录 | `{account, password}` | `{userId, token, tokenBalance}` |
| POST | `/api/auth/refresh` | 刷新 Token | - | `{token}` |
| GET | `/api/auth/verify` | 验证 Token | - | `{valid: boolean}` |
| POST | `/api/auth/change-password` | 修改密码 | `{oldPassword, newPassword}` | `{success: boolean}` |

### Token 管理 API

| 方法 | 路由 | 说明 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | `/api/token/balance` | 查询 Token 余额 | - | `{availableBalance, totalUsed, totalRecharged}` |
| GET | `/api/token/logs` | Token 消费历史 | - | `{logs: Array}` |

### 支付相关 API

| 方法 | 路由 | 说明 | 请求体 | 响应 |
|------|------|------|--------|------|
| POST | `/api/payment/create-order` | 创建充值订单 | `{amount}` | `{orderNumber, codeUrl}` |
| GET | `/api/payment/order-status` | 查询订单状态 | Query: `orderNumber` | `{status, amount}` |
| POST | `/api/payment/cancel-order` | 取消订单 | `{orderNumber}` | `{success: boolean}` |
| GET | `/api/payment/recharge-history` | 充值历史 | - | `{orders: Array}` |
| POST | `/api/payment/wechat-notify` | 微信回调 | WeChat签名 | `{success: boolean}` |

### Dify AI API

| 方法 | 路由 | 说明 | 请求体 | 响应 |
|------|------|------|--------|------|
| POST | `/api/dify/chat-messages` | 调用 AI 工作流 | `{inputs, query, user}` | `{answer, conversation_id, message_id}` |

---

## 调试和验证

### 1. 后端健康检查

```bash
# 检查后端是否运行
curl http://localhost:3001/health

# 返回:
# {"status": "healthy", "timestamp": "2026-03-04T..."}
```

### 2. API 测试（使用 curl）

```bash
# 用户注册
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "account": "13800138000",
    "password": "Password123"
  }'

# 用户登录
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "account": "13800138000",
    "password": "Password123"
  }'

# 查询 Token 余额（需要带 Token）
curl http://localhost:3001/api/token/balance \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# 调用 Dify API
curl -X POST http://localhost:3001/api/dify/chat-messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "inputs": {},
    "query": "请帮我审校这段文本",
    "user": "word-addin-user"
  }'
```

### 3. 浏览器开发者工具

前端调用 API 时，可在浏览器 DevTools 中查看：
- **Network 标签**: 查看 HTTP 请求和响应
- **Console 标签**: 查看调试日志
- **Application 标签**: 查看 sessionStorage 中的 Token

---

## 常见问题

### Q: 前端无法连接后端，显示 CORS 错误？
**A**: 
- 检查后端是否运行：`curl http://localhost:3001/health`
- 检查 webpack.config.js 中的代理配置是否正确
- 确保后端 .env 中 CORS_ORIGIN 包含前端地址

### Q: Dify API 返回 "inputs Field required" 错误？
**A**: 
- 检查 payload 中是否包含 `inputs` 字段（可为空 `{}`)
- 检查 DIFY_API_KEY 是否正确
- 检查 DIFY_WORKFLOW_URL 是否指向正确的端点

### Q: HTTPS 混合内容错误？
**A**: 
- 在开发环境使用 Webpack proxy 转发 HTTP 请求
- 在生产环境配置 Nginx 反向代理提供 HTTPS

### Q: Token 认证失败？
**A**: 
- 检查 JWT_SECRET 在前后端是否一致
- 检查 sessionStorage 中是否存储了有效的 Token
- 检查 Authorization 头的格式：`Bearer <token>`

---

## 参考文档

- [项目实现报告](PROJECT_IMPLEMENTATION_REPORT.md)
- [后端设置指南](ProofRead-Backend-SETUP.md)
- [Dify 配置说明](DIFY_CONFIG.md)
- [HTTPS 部署指南](HTTPS_SETUP.md)
- [后端项目创建指南](BACKEND-PROJECT-GUIDE.md)

---

**文档最后更新**: 2026-03-04
