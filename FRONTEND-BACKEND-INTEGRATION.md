# 前后端联调指南

## ✅ 后端已配置完成

### 1. 后端服务器配置

- **地址**: `http://localhost:3001`
- **端口**: 3001
- **数据存储**: 内存（开发模式，重启后清空）
- **CORS**: 已启用，允许来自 `http://localhost:3000` 的请求

### 2. 启动后端服务器

打开新的终端（PowerShell）并运行：

```powershell
cd "c:\Users\chenl\OfficeAddinApps\ProofRead - 副本\ProofRead-Backend"
npm run dev
```

看到如下信息表示启动成功：

```
╔════════════════════════════════════════════════════════════╗
║  ProofRead 后端模拟服务已启动                               ║
║  API 地址: http://localhost:3001                             ║
║  环境: 开发模式（本地联调）                                  ║
║  数据: 仅在内存中（重启后清空）                              ║
║  微信支付: 使用 /api/payment/mock-pay 模拟支付              ║
╚════════════════════════════════════════════════════════════╝
```

### 3. API 端点列表

#### 3.1 认证 API

**注册用户**
```
POST http://localhost:3001/api/auth/register
Content-Type: application/json

{
  "account": "用户账号",
  "password": "用户密码"
}

响应:
{
  "code": 0,
  "message": "注册成功",
  "data": {
    "userId": 1,
    "token": "JWT token",
    "tokenBalance": 10000  // 新用户免费额度
  }
}
```

**登录**
```
POST http://localhost:3001/api/auth/login
Content-Type: application/json

{
  "account": "用户账号",
  "password": "用户密码"
}

响应:
{
  "code": 0,
  "message": "登录成功",
  "data": {
    "userId": 1,
    "token": "JWT token",
    "tokenBalance": 10000
  }
}
```

**验证 Token**
```
GET http://localhost:3001/api/auth/verify
Authorization: Bearer <your_token>

响应:
{
  "code": 0,
  "message": "令牌有效",
  "data": {
    "userId": 1,
    "account": "用户账号"
  }
}
```

#### 3.2 Token API

**查询余额**
```
GET http://localhost:3001/api/token/balance
Authorization: Bearer <your_token>

响应:
{
  "code": 0,
  "message": "查询成功",
  "data": {
    "availableBalance": 9000,
    "totalUsed": 0,
    "totalRecharged": 0
  }
}
```

**扣减 Token（审校时调用）**
```
POST http://localhost:3001/api/token/deduct
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "amount": 1000  // 本次审校消耗的 Token 数量
}

响应:
{
  "code": 0,
  "message": "扣减成功",
  "data": {
    "remainingBalance": 8000
  }
}
```

**查询消费记录**
```
GET http://localhost:3001/api/token/logs
Authorization: Bearer <your_token>

响应:
{
  "code": 0,
  "message": "查询成功",
  "data": {
    "logs": [
      {
        "id": 1,
        "userId": 1,
        "amount": 1000,
        "timestamp": "2024-01-18T12:00:00.000Z",
        "type": "proofreading"
      }
    ],
    "total": 1
  }
}
```

#### 3.3 支付 API

**创建充值订单**
```
POST http://localhost:3001/api/payment/create-order
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "amount": 50  // 充值金额（元）
}

响应:
{
  "code": 0,
  "message": "订单创建成功",
  "data": {
    "orderNumber": "RECH1737204321123ABC456",
    "amount": 50,
    "tokenAmount": 500000,  // 50元 = 500,000 Token (1元=10,000Token)
    "testUrl": "http://localhost:3001/api/payment/mock-pay?orderNumber=RECH..."
  }
}
```

**查询订单状态**
```
GET http://localhost:3001/api/payment/order-status?orderNumber=RECH1737204321123ABC456
Authorization: Bearer <your_token>

响应:
{
  "code": 0,
  "message": "查询成功",
  "data": {
    "orderNumber": "RECH1737204321123ABC456",
    "status": "pending",  // pending | success | failed
    "amount": 50,
    "tokenAmount": 500000
  }
}
```

**模拟支付（仅用于开发测试）**
```
POST http://localhost:3001/api/payment/mock-pay?orderNumber=RECH1737204321123ABC456

响应:
{
  "code": 0,
  "message": "模拟支付成功（仅用于测试）",
  "data": {
    "orderNumber": "RECH1737204321123ABC456",
    "status": "success",
    "tokenAmount": 500000
  }
}
```

### 4. 错误码说明

| 错误码 | 说明 |
|--------|------|
| 0      | 成功 |
| 1001   | 账号和密码不能为空 |
| 1002   | 扣减金额必须大于 0 |
| 1003   | 充值金额必须大于 0 |
| 2001   | 用户不存在 |
| 2002   | 账号或密码错误 |
| 2004   | 无效的令牌 |
| 2005   | 账号已存在 |
| 3001   | Token 余额不足 |
| 4001   | 订单不存在 |
| 4002   | 订单不是待支付状态 |
| 5000   | 服务器错误 |

### 5. 前端集成步骤

#### 5.1 修改前端 taskpane.ts

找到 [src/taskpane/taskpane.ts](../src/taskpane/taskpane.ts) 文件，添加以下代码：

```typescript
// API 配置
const API_BASE_URL = 'http://localhost:3001';

// 本地存储 token
function saveToken(token: string) {
  localStorage.setItem('authToken', token);
}

function getToken(): string | null {
  return localStorage.setItem('authToken');
}

function clearToken() {
  localStorage.removeItem('authToken');
}

// 登录函数
async function login(account: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ account, password }),
  });

  const data = await response.json();

  if (data.code === 0) {
    saveToken(data.data.token);
    // 显示 Token 余额
    console.log('Token 余额:', data.data.tokenBalance);
    return data.data;
  } else {
    throw new Error(data.message);
  }
}

// 注册函数
async function register(account: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ account, password }),
  });

  const data = await response.json();

  if (data.code === 0) {
    saveToken(data.data.token);
    return data.data;
  } else {
    throw new Error(data.message);
  }
}

// 查询 Token 余额
async function getBalance() {
  const token = getToken();
  if (!token) {
    throw new Error('未登录');
  }

  const response = await fetch(`${API_BASE_URL}/api/token/balance`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (data.code === 0) {
    return data.data.availableBalance;
  } else {
    throw new Error(data.message);
  }
}

// 扣减 Token（审校时调用）
async function deductToken(amount: number) {
  const token = getToken();
  if (!token) {
    throw new Error('未登录');
  }

  const response = await fetch(`${API_BASE_URL}/api/token/deduct`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount }),
  });

  const data = await response.json();

  if (data.code === 0) {
    return data.data.remainingBalance;
  } else {
    throw new Error(data.message);
  }
}

// 创建充值订单
async function createRechargeOrder(amount: number) {
  const token = getToken();
  if (!token) {
    throw new Error('未登录');
  }

  const response = await fetch(`${API_BASE_URL}/api/payment/create-order`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount }),
  });

  const data = await response.json();

  if (data.code === 0) {
    return data.data;
  } else {
    throw new Error(data.message);
  }
}
```

#### 5.2 修改登录界面

在 [src/taskpane/taskpane.html](../src/taskpane/taskpane.html) 中修改登录表单：

```html
<!-- 登录表单 -->
<div id="login-container">
  <input type="text" id="account-input" placeholder="请输入账号" />
  <input type="password" id="password-input" placeholder="请输入密码" />
  <button id="login-btn">登录</button>
  <button id="register-btn">注册</button>
</div>

<!-- 登录后显示 -->
<div id="main-container" style="display:none;">
  <div id="balance-display">Token 余额: <span id="balance">0</span></div>
  <button id="recharge-btn">充值</button>
  <button id="logout-btn">退出</button>
</div>
```

在 taskpane.ts 中添加事件监听：

```typescript
document.getElementById('login-btn').addEventListener('click', async () => {
  const account = (document.getElementById('account-input') as HTMLInputElement).value;
  const password = (document.getElementById('password-input') as HTMLInputElement).value;

  try {
    const result = await login(account, password);
    alert('登录成功！Token 余额: ' + result.tokenBalance);
    
    // 切换界面
    document.getElementById('login-container').style.display = 'none';
    document.getElementById('main-container').style.display = 'block';
    
    // 显示余额
    document.getElementById('balance').textContent = result.tokenBalance.toString();
  } catch (error) {
    alert('登录失败: ' + error.message);
  }
});

document.getElementById('register-btn').addEventListener('click', async () => {
  const account = (document.getElementById('account-input') as HTMLInputElement).value;
  const password = (document.getElementById('password-input') as HTMLInputElement).value;

  try {
    const result = await register(account, password);
    alert('注册成功！Token 余额: ' + result.tokenBalance);
    
    // 切换界面
    document.getElementById('login-container').style.display = 'none';
    document.getElementById('main-container').style.display = 'block';
    
    // 显示余额
    document.getElementById('balance').textContent = result.tokenBalance.toString();
  } catch (error) {
    alert('注册失败: ' + error.message);
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  clearToken();
  document.getElementById('login-container').style.display = 'block';
  document.getElementById('main-container').style.display = 'none';
});

document.getElementById('recharge-btn').addEventListener('click', async () => {
  const amount = prompt('请输入充值金额（元）:');
  if (!amount) return;

  try {
    const order = await createRechargeOrder(parseInt(amount));
    alert(`订单创建成功！订单号: ${order.orderNumber}\n\n测试支付 URL:\n${order.testUrl}`);
    // 在生产环境中，这里应该打开微信支付二维码
  } catch (error) {
    alert('创建订单失败: ' + error.message);
  }
});
```

### 6. 测试流程

1. **启动后端服务器**
   ```powershell
   cd "c:\Users\chenl\OfficeAddinApps\ProofRead - 副本\ProofRead-Backend"
   npm run dev
   ```

2. **启动前端 Word 插件**
   - 使用 VS Code 的 Office Add-ins Development Kit
   - 点击 "Preview Your Office Add-in (F5)"
   - 选择 "Word Desktop (Edge Chromium)"

3. **测试注册和登录**
   - 在 Word 插件中输入账号密码
   - 点击"注册"按钮创建新账号
   - 验证是否收到 10,000 Token 免费额度

4. **测试审校功能**
   - 在文档中审校一段文字
   - 检查后端是否正确扣减 Token
   - 查看余额更新

5. **测试充值功能**
   - 点击"充值"按钮
   - 输入充值金额
   - 使用测试 URL 模拟支付
   - 验证 Token 余额增加

### 7. 注意事项

⚠️ **重要提示**

- 这是开发环境的模拟后端，数据存储在内存中
- 重启后端后所有数据会丢失
- 微信支付使用 `/api/payment/mock-pay` 模拟，不会真实扣款
- 在生产环境中需要：
  - 连接真实的 PostgreSQL 数据库
  - 连接 Redis 缓存
  - 集成真实的微信支付 API
  - 使用 HTTPS 加密通信
  - 部署到云服务器（阿里云）

### 8. 下一步

完成本地联调后，你可以：

1. 部署到阿里云服务器
2. 配置真实的 PostgreSQL 数据库
3. 集成真实的微信支付 API
4. 添加更多功能（密码重置、用户中心等）

如需帮助，请参考：
- [BACKEND-PROJECT-GUIDE.md](../BACKEND-PROJECT-GUIDE.md)
- [ProofRead-Backend-SETUP.md](../ProofRead-Backend-SETUP.md)
