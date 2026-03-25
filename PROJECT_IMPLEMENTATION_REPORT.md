# ProofRead Office 插件项目实施报告

**项目名称**: ProofRead - Word文档智能审校系统  
**实施时间**: 2026年1月24日 - 2026年1月25日  
**文档版本**: v1.0  
**服务器**: 阿里云 ECS (123.56.67.218 / www.md-yk.com)

---

## 📋 目录

1. [项目概述](#项目概述)
2. [系统架构](#系统架构)
3. [实施阶段](#实施阶段)
4. [技术配置详情](#技术配置详情)
5. [问题与解决方案](#问题与解决方案)
6. [待完成事项](#待完成事项)
7. [附录](#附录)

---

## 项目概述

### 业务目标
开发一款集成在 Microsoft Word 中的智能文档审校插件，提供：
- 全文语法检查和错误修正
- AI 驱动的内容审校（基于 Dify）
- Token 余额管理系统
- 微信支付充值功能

### 技术栈
- **前端**: Office Add-in (TypeScript + Webpack)
- **后端**: Node.js + Express + TypeScript
- **数据库**: PostgreSQL 14
- **缓存**: Redis
- **Web服务器**: Nginx (端口 4443)
- **进程管理**: PM2
- **AI服务**: Dify Workflow (端口 9090)
- **支付**: 微信支付 v3 Native API

---

## 系统架构

### 网络拓扑

```
┌─────────────────────────────────────────────────────────────┐
│                        客户端环境                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Microsoft Word (Desktop)                            │   │
│  │  └─ Office Add-in Task Pane                          │   │
│  │     └─ https://localhost:3000 (Webpack Dev Server)   │   │
│  └──────────────────────────────────────────────────────┘   │
│                           ↓ HTTPS                            │
└─────────────────────────────────────────────────────────────┘
                            ↓
                    Webpack Proxy
                            ↓
┌─────────────────────────────────────────────────────────────┐
│              阿里云 ECS (123.56.67.218)                       │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Nginx (Port 4443)                                   │   │
│  │  └─ Reverse Proxy → localhost:3001                   │   │
│  └──────────────────────────────────────────────────────┘   │
│                           ↓                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Node.js Backend (Port 3001)                         │   │
│  │  - Express API Server                                │   │
│  │  - PM2 Process Manager                               │   │
│  │  - File: dist/app-pg.js                              │   │
│  └──────────────────────────────────────────────────────┘   │
│         ↓                    ↓                               │
│  ┌─────────────┐      ┌─────────────┐                       │
│  │ PostgreSQL  │      │   Redis     │                       │
│  │ (port 5432) │      │ (port 6379) │                       │
│  └─────────────┘      └─────────────┘                       │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Dify AI Service (Port 9090)                         │   │
│  │  - Endpoint: /v1/chat-messages                       │   │
│  │  - API Key: app-9oMwJp1oTOqUJujRn7HhHQRX             │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓
                   微信支付 API
              (api.mch.weixin.qq.com)
```

### 数据库架构

**数据库名**: proofread_db  
**用户**: proofread_user  
**密码**: proofread123

**表结构** (7张表):
1. `users` - 用户账户信息
2. `token_accounts` - Token账户余额
3. `token_logs` - Token使用记录
4. `payment_orders` - 支付订单
5. `recharge_logs` - 充值记录
6. `login_logs` - 登录日志
7. `active_sessions` - 活动会话

---

## 实施阶段

### 阶段一：微信支付 v2 → v3 迁移 ✅

**时间**: 2026-01-24  
**目标**: 升级微信支付接口以符合最新API规范

#### 实施内容
1. **修改 payment.service.ts**
   - 移除 v2 XML 格式代码
   - 实现 v3 JSON + 数字签名
   - 加密/解密回调数据

2. **关键代码变更**
   ```typescript
   // v2 (旧)
   const xml = buildXml({ appid, mch_id, ... });
   const sign = MD5(sortedParams + apiKey);
   
   // v3 (新)
   const authorization = generateWechatV3Authorization(
     'POST', urlPath, timestamp, nonceStr, body,
     mchId, serialNo, privateKeyPath
   );
   // 使用 RSA-SHA256 签名
   ```

3. **证书配置**
   - 上传商户私钥: `certs/apiclient_key.pem`
   - 配置证书序列号: `1CDBE5BCEF3D4828326D25EF90D6EE95BF78FB44`
   - 设置 API v3 密钥: `wanghonghuaatMUDUOSHUTAIAT202601`

#### 遇到的问题
- ❌ Git 合并冲突 (payment.service.ts)
  - **解决**: 手动合并，保留 v3 实现
  
- ❌ TypeScript 编译错误
  - **解决**: 修复类型定义和导入语句

**提交记录**: Git commit `6d506fd`

---

### 阶段二：生产环境部署 ✅

**时间**: 2026-01-24  
**目标**: 将后端部署到阿里云服务器并配置反向代理

#### 2.1 Nginx 配置

**端口选择**: 4443 (避免与现有 80/443 冲突)

```nginx
# /etc/nginx/sites-available/proofread
server {
    listen 4443;
    server_name www.md-yk.com 123.56.67.218;

    access_log /var/log/nginx/proofread_access.log;
    error_log /var/log/nginx/proofread_error.log;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}
```

**启用配置**:
```bash
sudo ln -s /etc/nginx/sites-available/proofread /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### 2.2 防火墙配置

**服务器端 (ufw)**:
```bash
sudo ufw allow 4443/tcp
sudo ufw status
```

**阿里云安全组**:
- 规则类型: 入方向
- 协议: TCP
- 端口: 4443
- 授权对象: 0.0.0.0/0

#### 2.3 前端代理配置

**webpack.config.js**:
```javascript
devServer: {
  proxy: [
    {
      context: ['/api/auth', '/api/token', '/api/payment', '/api/wxpay', '/api/dify'],
      target: 'http://www.md-yk.com:4443',
      changeOrigin: true,
      secure: false,
      logLevel: 'debug'
    }
  ]
}
```

**taskpane.ts**:
```typescript
const API_BASE_URL = ''; // 空字符串，使用相对路径
```

#### 遇到的问题
- ❌ **503 Service Unavailable**
  - 原因: 阿里云安全组未开放 4443 端口
  - 解决: 在控制台添加入方向规则

- ❌ **Mixed Content 错误**
  - 原因: HTTPS 前端调用 HTTP API
  - 解决: 使用 Webpack proxy 中转请求

**验证**:
```bash
curl http://www.md-yk.com:4443/api/auth/login \
  -X POST -H "Content-Type: application/json" \
  -d '{"account":"admin","password":"admin123"}'
# 返回: {"code":0,"data":{"userId":1,"token":"..."}}
```

---

### 阶段三：数据库部署 ✅

**时间**: 2026-01-24  
**目标**: 在服务器创建 PostgreSQL 数据库及表结构

#### 3.1 数据库创建

```sql
-- 创建数据库
CREATE DATABASE proofread_db ENCODING 'UTF8';

-- 创建专用用户
CREATE USER proofread_user WITH PASSWORD 'proofread123';

-- 授权
GRANT ALL PRIVILEGES ON DATABASE proofread_db TO proofread_user;
\c proofread_db
GRANT ALL PRIVILEGES ON SCHEMA public TO proofread_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO proofread_user;
```

#### 3.2 表结构部署

执行 `src/database/migrations.ts` 中的建表语句：

**关键修改**:
```sql
-- users 表增加字段
ALTER TABLE users ADD COLUMN salt VARCHAR(64);
ALTER TABLE users ADD COLUMN registration_ip VARCHAR(45);

-- login_logs 表重构
ALTER TABLE login_logs ADD COLUMN account VARCHAR(100);
ALTER TABLE login_logs DROP COLUMN action;
```

**表所有权转移**:
```sql
ALTER TABLE users OWNER TO proofread_user;
ALTER TABLE token_accounts OWNER TO proofread_user;
ALTER TABLE token_logs OWNER TO proofread_user;
ALTER TABLE payment_orders OWNER TO proofread_user;
ALTER TABLE recharge_logs OWNER TO proofread_user;
ALTER TABLE login_logs OWNER TO proofread_user;
ALTER TABLE active_sessions OWNER TO proofread_user;
```

#### 3.3 后端切换到 PostgreSQL 模式

**PM2 配置变更**:
```bash
# 停止旧进程
pm2 delete proofread-backend

# 启动新进程 (使用 app-pg.js)
pm2 start dist/app-pg.js --name proofread-backend
pm2 save
```

#### 验证数据库连接

```bash
# 测试注册
curl http://127.0.0.1:4443/api/auth/register \
  -X POST -H "Content-Type: application/json" \
  -d '{"account":"admin","password":"admin123"}'

# 测试登录
curl http://127.0.0.1:4443/api/auth/login \
  -X POST -H "Content-Type: application/json" \
  -d '{"account":"admin","password":"admin123"}'

# 查询数据库
psql -U proofread_user -d proofread_db -c "SELECT * FROM users;"
```

---

### 阶段四：Dify AI 集成 ✅

**时间**: 2026-01-25  
**目标**: 集成 Dify 工作流实现 AI 审校功能

#### 4.1 后端代理端点

**位置**: `src/app-pg.ts` 第 992+ 行

```typescript
app.post('/api/dify/chat-messages', async (req: Request, res: Response) => {
  try {
    const difyUrl = process.env.DIFY_WORKFLOW_URL || 'http://123.56.67.218:9090/v1/chat-messages';
    const difyApiKey = process.env.DIFY_API_KEY || 'app-9oMwJp1oTOqUJujRn7HhHQRX';
    
    console.log('📡 Dify代理请求:', { url: difyUrl, hasApiKey: !!difyApiKey, body: req.body });
    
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
    
    res.status(response.status).json(data);
  } catch (error: any) {
    console.error('❌ Dify代理错误:', error);
    res.status(500).json({ error: 'Dify API调用失败', message: error.message });
  }
});
```

#### 4.2 前端调用修复

**问题**: "全文审校" 按钮点击无响应

**根因分析**:
1. 按钮绑定只在 `Office.onReady()` 且 `loggedIn === true` 时执行
2. 用户登录后才设置 `loggedIn`，但此时按钮已加载
3. 登录成功后未重新绑定按钮事件

**解决方案**: 在 `handleLoginSuccess()` 中绑定按钮

```typescript
// src/taskpane/taskpane.ts (第 656-666 行)
async function handleLoginSuccess(userId: string, tokenBalance: number) {
  // ... 现有代码 ...
  
  // 绑定任务窗格交互
  setupErrorClickHandlers();
  setupSuggestionClickHandlers();
  
  // 绑定全文审校按钮事件
  const proofreadeBtn = document.getElementById("proofread-btn") as HTMLButtonElement | null;
  if (proofreadeBtn) {
    proofreadeBtn.onclick = async () => {
      console.log("全文审校按钮已点击，开始调用Dify工作流");
      startFullScan().catch(e => console.error('审校失败:', e));
    };
    console.log('✅ 全文审校按钮事件已绑定');
  } else {
    console.warn('⚠️ 未找到全文审校按钮元素 #proofread-btn');
  }
}
```

#### 4.3 Payload 格式修复

**问题**: Dify API 返回验证错误 `"inputs Field required"`

**修复**: 所有 `callDifyWorkflow()` 调用添加 `inputs` 字段

```typescript
// 修改前
callDifyWorkflow({ text: s, user: "word-addin-user" })

// 修改后
callDifyWorkflow({ inputs: {}, text: s, user: "word-addin-user" })
```

**修改位置**:
- taskpane.ts 第 1328 行 (startFullScan)
- taskpane.ts 第 1500 行 (另一处调用)
- taskpane.ts 第 1805 行 (选区审校)

#### 测试验证

```bash
# 后端代理测试
curl http://127.0.0.1:4443/api/dify/chat-messages \
  -X POST -H "Content-Type: application/json" \
  -d '{"inputs":{},"query":"测试","user":"test"}'

# 期望: Dify 正常响应或业务错误（非404）
```

---

### 阶段五：微信支付真实二维码 ✅

**时间**: 2026-01-25  
**目标**: 启用真实微信支付 API（替换测试链接）

#### 5.1 代码修改

**原实现** (app-pg.ts):
```typescript
// 返回测试链接
res.json({
  code: 0,
  data: {
    orderNumber,
    testUrl: `http://localhost:${PORT}/api/payment/mock-pay?orderNumber=${orderNumber}`
  }
});
```

**新实现** (使用 PaymentService):
```typescript
// 调用真实微信支付
const { PaymentService } = await import('./services/payment.service');
const paymentResult = await PaymentService.createRechargeOrder(req.userId, amount);

res.json({
  code: 0,
  data: {
    orderNumber: paymentResult.orderNumber,
    amount: paymentResult.totalFee,
    tokenAmount: paymentResult.tokenAmount,
    codeUrl: paymentResult.codeUrl,  // 微信支付二维码链接
    expiresIn: paymentResult.expiresIn
  }
});
```

#### 5.2 测试结果

```bash
curl http://127.0.0.1:4443/api/payment/create-order \
  -X POST -H "Authorization: Bearer $TOKEN" \
  -d '{"amount":1}'
```

**响应**:
```json
{
  "code": "NO_AUTH",
  "message": "商户号该产品权限未开通，请前往商户平台>产品中心检查后重试"
}
```

**结论**: 
- ✅ 代码集成成功
- ✅ API 通信正常
- ⚠️ 需要在微信商户平台开通 **Native支付** 权限

---

## 技术配置详情

### 环境变量配置

#### 服务器 (.env)
```bash
# 数据库
DB_HOST=localhost
DB_NAME=proofread_db
DB_USER=proofread_user
DB_PASSWORD=proofread123
DB_PORT=5432

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# 服务端口
PORT=3001

# JWT
JWT_SECRET=proofread_secret_key_2024

# Dify AI
DIFY_API_KEY=app-9oMwJp1oTOqUJujRn7HhHQRX
DIFY_WORKFLOW_URL=http://123.56.67.218:9090/v1/chat-messages

# 微信支付
WECHAT_APPID=wxd304144de2c6ca43
WECHAT_MCH_ID=1629950103
WECHAT_MCHID=1629950103
WECHAT_API_KEY=MvMs4drtzvvISSjhD5uKAbdlNb18QxDw
WECHAT_API_V3_KEY=wanghonghuaatMUDUOSHUTAIAT202601
WECHAT_NOTIFY_URL=https://www.md-yk.com/api/wxpay/callback
WECHAT_PRIVATE_KEY_PATH=./certs/apiclient_key.pem
WECHAT_CERT_SERIAL=1CDBE5BCEF3D4828326D25EF90D6EE95BF78FB44
WECHAT_PLATFORM_CERT_PATH=./certs/wechatpay_platform.pem

# 邮箱
SMTP_HOST=smtp.qq.com
SMTP_PORT=587
SMTP_USER=1171159477@qq.com
SMTP_PASSWORD=yqugugooohsyiidd
```

#### 客户端 (.env)
```bash
DIFY_API_KEY=app-9oMwJp1oTOqUJujRn7HhHQRX
DIFY_WORKFLOW_URL=http://123.56.67.218:9090/v1/chat-messages
```

### PM2 配置

```bash
# 查看状态
pm2 status

# 输出示例
┌────┬────────────────────┬──────┬───────────┬──────────┐
│ id │ name               │ ↺    │ status    │ memory   │
├────┼────────────────────┼──────┼───────────┼──────────┤
│ 0  │ proofread-backend  │ 6    │ online    │ 19.6mb   │
└────┴────────────────────┴──────┴───────────┴──────────┘

# 重启
pm2 restart proofread-backend

# 查看日志
pm2 logs proofread-backend --lines 100
```

### Webpack 代理配置

**devServer.proxy** (webpack.config.js):
```javascript
proxy: [
  {
    context: ['/api/auth', '/api/token', '/api/payment', '/api/wxpay', '/api/dify'],
    target: 'http://www.md-yk.com:4443',
    changeOrigin: true,
    secure: false,
    logLevel: 'debug'
  }
]
```

---

## 问题与解决方案

### 1. 503 服务不可用

**现象**: 前端调用 API 返回 503  
**原因**: 阿里云安全组未开放端口  
**解决**: 
```
阿里云控制台 → ECS实例 → 安全组 → 配置规则 → 添加入方向规则
- 端口: 4443/4443
- 授权对象: 0.0.0.0/0
```

### 2. Mixed Content 错误

**现象**: HTTPS 页面无法调用 HTTP API  
**原因**: 浏览器安全策略  
**解决**: 使用 Webpack DevServer Proxy 中转

### 3. Git 合并冲突

**现象**: `payment.service.ts` 冲突  
**原因**: v2/v3 两版本代码并存  
**解决**: 手动合并，保留 v3 实现

### 4. PostgreSQL 表所有权问题

**现象**: Node.js 无法访问表  
**原因**: 表属于 `postgres` 用户  
**解决**: 
```sql
ALTER TABLE users OWNER TO proofread_user;
```

### 5. "全文审校" 按钮无响应

**现象**: 点击按钮无任何反应  
**原因**: 按钮事件未绑定（登录时机问题）  
**解决**: 在 `handleLoginSuccess()` 中绑定事件

### 6. Dify API 验证错误

**现象**: `"inputs Field required"`  
**原因**: Payload 缺少 `inputs` 字段  
**解决**: 修改所有调用添加 `inputs: {}`

### 7. 微信支付 403 错误

**现象**: `"商户号该产品权限未开通"`  
**原因**: 未开通 Native 支付产品  
**解决**: 需在微信商户平台申请开通（1-2工作日）

---

## 待完成事项

### 高优先级 🔴

1. **微信商户平台配置**
   - [ ] 登录 https://pay.weixin.qq.com/
   - [ ] 产品中心 → Native支付 → 申请开通
   - [ ] 填写业务场景说明
   - [ ] 等待审核（1-2工作日）

2. **Dify 审校功能测试**
   - [ ] 重启 Word 调试会话（Shift+F5 停止，F5 重新启动）
   - [ ] 登录账号
   - [ ] 验证控制台日志：`✅ 全文审校按钮事件已绑定`
   - [ ] 点击 "全文审校" 按钮
   - [ ] 检查 Dify API 调用和响应

3. **前端构建验证**
   - [ ] 运行 `npm run build:dev`
   - [ ] 检查编译输出无错误
   - [ ] 测试热更新功能

### 中优先级 🟡

4. **安全加固**
   - [ ] 配置 HTTPS (Let's Encrypt)
   - [ ] 更改默认数据库密码
   - [ ] 限制 Nginx 访问日志大小
   - [ ] 配置 fail2ban 防止暴力破解

5. **监控告警**
   - [ ] 配置 PM2 Keymetrics
   - [ ] 设置数据库备份计划
   - [ ] 添加日志轮转 (logrotate)

6. **性能优化**
   - [ ] 启用 Redis 持久化
   - [ ] 配置 PostgreSQL 连接池
   - [ ] Nginx 启用 gzip 压缩

### 低优先级 🟢

7. **文档完善**
   - [ ] 用户使用手册
   - [ ] API 文档 (Swagger)
   - [ ] 部署 SOP

8. **测试覆盖**
   - [ ] 单元测试
   - [ ] 集成测试
   - [ ] 压力测试

---

## 附录

### A. 服务器信息

| 项目 | 值 |
|------|------|
| IP地址 | 123.56.67.218 |
| 域名 | www.md-yk.com |
| 操作系统 | Ubuntu (推测) |
| Node.js | v18+ |
| PostgreSQL | 14+ |
| Redis | 6+ |
| Nginx | 1.18+ |

### B. 端口映射

| 服务 | 端口 | 访问方式 |
|------|------|----------|
| Nginx | 4443 | 公网 |
| Node.js Backend | 3001 | 本地 |
| PostgreSQL | 5432 | 本地 |
| Redis | 6379 | 本地 |
| Dify | 9090 | 本地 |
| Webpack Dev Server | 3000 | 本地 (HTTPS) |

### C. 关键文件路径

#### 服务器端
```
/root/proofread-backen/
├── src/
│   ├── app-pg.ts (主应用)
│   ├── services/
│   │   ├── payment.service.ts (微信支付)
│   │   └── ...
│   └── database/
│       └── migrations.ts (表结构)
├── dist/ (编译输出)
├── certs/ (证书)
├── .env (环境变量)
└── package.json
```

#### 客户端
```
C:\Users\chenl\OfficeAddinApps\ProofRead - 副本\
├── src/
│   └── taskpane/
│       └── taskpane.ts (主逻辑)
├── manifest.xml (插件配置)
├── webpack.config.js (构建配置)
├── .env (环境变量)
└── package.json
```

### D. 常用命令速查

#### 服务器管理
```bash
# SSH 登录
ssh root@123.56.67.218

# 重启后端
pm2 restart proofread-backend

# 查看日志
pm2 logs proofread-backend --lines 50

# 重载 Nginx
sudo nginx -t && sudo systemctl reload nginx

# 查看数据库
psql -U proofread_user -d proofread_db
```

#### 本地开发
```bash
# 构建
npm run build:dev

# 调试
按 F5 启动 Word 调试

# 停止
按 Shift+F5
```

#### 测试 API
```bash
# 登录
curl http://www.md-yk.com:4443/api/auth/login \
  -X POST -H "Content-Type: application/json" \
  -d '{"account":"admin","password":"admin123"}'

# 获取余额
curl http://www.md-yk.com:4443/api/token/balance \
  -H "Authorization: Bearer YOUR_TOKEN"

# 创建订单
curl http://www.md-yk.com:4443/api/payment/create-order \
  -X POST -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"amount":0.01}'
```

### E. Git 提交历史

| 日期 | Commit ID | 说明 |
|------|-----------|------|
| 2026-01-24 | 6d506fd | 微信支付 v3 迁移完成 |

---

## 总结

### 已完成 ✅
- ✅ 微信支付 v2 → v3 迁移
- ✅ 生产环境部署 (Nginx + PM2)
- ✅ PostgreSQL 数据库部署
- ✅ Dify AI 代理端点
- ✅ 前端按钮事件修复
- ✅ 真实微信支付集成

### 进行中 🔄
- 🔄 微信 Native 支付权限申请
- 🔄 Dify 审校功能测试

### 下一步 📋
1. 申请微信 Native 支付权限
2. 完整测试全文审校流程
3. 安全加固和性能优化
4. 用户验收测试

---

**报告生成时间**: 2026年1月25日  
**技术支持**: GitHub Copilot (Claude Sonnet 4.5)
