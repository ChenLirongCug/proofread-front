# ProofRead 前后端联调 - 快速启动指南

## 🎯 快速开始（3 步完成）

### 第 1 步：启动后端服务器

打开**新的 PowerShell 终端**（不要关闭），运行：

```powershell
cd "c:\Users\chenl\OfficeAddinApps\ProofRead - 副本\ProofRead-Backend"
npm run dev
```

看到以下信息表示成功：
```
╔════════════════════════════════════════════════════════════╗
║  ProofRead 后端模拟服务已启动                               ║
║  API 地址: http://localhost:3001                             ║
╚════════════════════════════════════════════════════════════╝
```

**⚠️ 保持这个终端窗口打开！**

---

### 第 2 步：测试后端 API（可选）

在浏览器中打开：
```
c:\Users\chenl\OfficeAddinApps\ProofRead - 副本\ProofRead-Backend\test.html
```

或者使用 curl 测试：
```powershell
# 测试健康检查
Invoke-WebRequest -Uri "http://localhost:3001/health" -Method GET

# 测试注册
Invoke-RestMethod -Uri "http://localhost:3001/api/auth/register" -Method POST -Body '{"account":"test@example.com","password":"password123"}' -ContentType "application/json"
```

---

### 第 3 步：修改前端调用后端 API

#### 方法 A：修改 taskpane.ts（推荐）

在 `src/taskpane/taskpane.ts` 文件顶部添加：

```typescript
// ========== 后端 API 配置 ==========
const API_BASE_URL = 'http://localhost:3001';

// Token 管理
function saveAuthToken(token: string) {
  localStorage.setItem('proofread_token', token);
}

function getAuthToken(): string | null {
  return localStorage.getItem('proofread_token');
}

function clearAuthToken() {
  localStorage.removeItem('proofread_token');
}

// ========== 认证 API ==========

// 注册
async function registerUser(account: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account, password }),
  });

  const data = await response.json();

  if (data.code === 0) {
    saveAuthToken(data.data.token);
    return data.data; // { userId, token, tokenBalance }
  } else {
    throw new Error(data.message);
  }
}

// 登录
async function loginUser(account: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account, password }),
  });

  const data = await response.json();

  if (data.code === 0) {
    saveAuthToken(data.data.token);
    return data.data; // { userId, token, tokenBalance }
  } else {
    throw new Error(data.message);
  }
}

// ========== Token API ==========

// 查询 Token 余额
async function getTokenBalance() {
  const token = getAuthToken();
  if (!token) throw new Error('未登录');

  const response = await fetch(`${API_BASE_URL}/api/token/balance`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });

  const data = await response.json();

  if (data.code === 0) {
    return data.data.availableBalance;
  } else {
    if (data.code === 2004) clearAuthToken(); // Token 无效，清除
    throw new Error(data.message);
  }
}

// 扣减 Token（审校时调用）
async function deductTokens(amount: number) {
  const token = getAuthToken();
  if (!token) throw new Error('未登录');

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
    if (data.code === 2004) clearAuthToken();
    throw new Error(data.message);
  }
}

// ========== 支付 API ==========

// 创建充值订单
async function createRechargeOrder(amount: number) {
  const token = getAuthToken();
  if (!token) throw new Error('未登录');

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
    return data.data; // { orderNumber, amount, tokenAmount, testUrl }
  } else {
    if (data.code === 2004) clearAuthToken();
    throw new Error(data.message);
  }
}
```

#### 方法 B：在现有的审校函数中集成

找到你的审校函数（例如 `proofreadText()`），在调用 Dify API 之前添加余额检查和扣减：

```typescript
async function proofreadText() {
  try {
    // 1. 检查是否登录
    if (!getAuthToken()) {
      // 显示登录界面
      showLoginDialog();
      return;
    }

    // 2. 查询 Token 余额
    const balance = await getTokenBalance();
    
    // 假设审校 1000 字需要 1000 Token
    const requiredTokens = 1000;
    
    if (balance < requiredTokens) {
      alert(`Token 余额不足！当前余额：${balance}，需要：${requiredTokens}`);
      // 显示充值界面
      showRechargeDialog();
      return;
    }

    // 3. 调用 Dify API 进行审校
    const result = await callDifyAPI(/* ... */);

    // 4. 审校成功后扣减 Token
    const remainingBalance = await deductTokens(requiredTokens);
    
    console.log(`审校完成！剩余 Token: ${remainingBalance}`);

  } catch (error) {
    console.error('审校失败:', error);
    alert('审校失败: ' + error.message);
  }
}
```

---

## 📋 完整的前端集成示例

### 1. 修改 taskpane.html

添加登录界面和余额显示：

```html
<!-- 登录界面 -->
<div id="login-container">
  <h2>ProofRead 登录</h2>
  <input type="text" id="account" placeholder="账号" />
  <input type="password" id="password" placeholder="密码" />
  <button id="login-btn">登录</button>
  <button id="register-btn">注册</button>
</div>

<!-- 主界面 -->
<div id="main-container" style="display:none;">
  <!-- Token 余额显示 -->
  <div id="balance-display">
    <span>Token 余额: </span>
    <strong id="balance">0</strong>
    <button id="refresh-balance-btn">🔄</button>
  </div>

  <!-- 操作按钮 -->
  <div id="actions">
    <button id="proofread-btn">开始审校</button>
    <button id="recharge-btn" style="color: red; text-decoration: underline; border: none;">充值</button>
    <button id="logout-btn" style="color: red; text-decoration: underline; border: none;">退出</button>
  </div>

  <!-- 审校区域 -->
  <div id="proofread-area">
    <!-- 你的现有审校界面 -->
  </div>
</div>
```

### 2. 修改 taskpane.ts

添加事件监听器：

```typescript
Office.onReady((info) => {
  if (info.host === Office.HostType.Word) {
    // 初始化界面
    initializeUI();
  }
});

function initializeUI() {
  // 检查是否已登录
  const token = getAuthToken();
  if (token) {
    showMainContainer();
    refreshBalance();
  } else {
    showLoginContainer();
  }

  // 登录按钮
  document.getElementById('login-btn').addEventListener('click', handleLogin);

  // 注册按钮
  document.getElementById('register-btn').addEventListener('click', handleRegister);

  // 退出按钮
  document.getElementById('logout-btn').addEventListener('click', handleLogout);

  // 刷新余额按钮
  document.getElementById('refresh-balance-btn').addEventListener('click', refreshBalance);

  // 充值按钮
  document.getElementById('recharge-btn').addEventListener('click', handleRecharge);

  // 审校按钮
  document.getElementById('proofread-btn').addEventListener('click', handleProofread);
}

// 显示登录界面
function showLoginContainer() {
  document.getElementById('login-container').style.display = 'block';
  document.getElementById('main-container').style.display = 'none';
}

// 显示主界面
function showMainContainer() {
  document.getElementById('login-container').style.display = 'none';
  document.getElementById('main-container').style.display = 'block';
}

// 登录处理
async function handleLogin() {
  const account = (document.getElementById('account') as HTMLInputElement).value;
  const password = (document.getElementById('password') as HTMLInputElement).value;

  if (!account || !password) {
    alert('请输入账号和密码');
    return;
  }

  try {
    const result = await loginUser(account, password);
    alert(`登录成功！Token 余额: ${result.tokenBalance}`);
    showMainContainer();
    refreshBalance();
  } catch (error) {
    alert('登录失败: ' + error.message);
  }
}

// 注册处理
async function handleRegister() {
  const account = (document.getElementById('account') as HTMLInputElement).value;
  const password = (document.getElementById('password') as HTMLInputElement).value;

  if (!account || !password) {
    alert('请输入账号和密码');
    return;
  }

  try {
    const result = await registerUser(account, password);
    alert(`注册成功！赠送 ${result.tokenBalance} Token`);
    showMainContainer();
    refreshBalance();
  } catch (error) {
    alert('注册失败: ' + error.message);
  }
}

// 退出处理
function handleLogout() {
  clearAuthToken();
  showLoginContainer();
  alert('已退出登录');
}

// 刷新余额
async function refreshBalance() {
  try {
    const balance = await getTokenBalance();
    document.getElementById('balance').textContent = balance.toString();
  } catch (error) {
    console.error('刷新余额失败:', error);
    if (error.message.includes('未登录')) {
      showLoginContainer();
    }
  }
}

// 充值处理
async function handleRecharge() {
  const amount = prompt('请输入充值金额（元）:', '50');
  if (!amount || parseInt(amount) <= 0) return;

  try {
    const order = await createRechargeOrder(parseInt(amount));
    alert(`
订单创建成功！

订单号: ${order.orderNumber}
充值金额: ¥${order.amount}
获得 Token: ${order.tokenAmount}

【本地测试】
复制以下 URL 到浏览器地址栏完成模拟支付：
${order.testUrl}
    `);
  } catch (error) {
    alert('创建订单失败: ' + error.message);
  }
}

// 审校处理
async function handleProofread() {
  try {
    // 检查余额
    const balance = await getTokenBalance();
    const requiredTokens = 1000; // 根据实际情况计算

    if (balance < requiredTokens) {
      const doRecharge = confirm(`Token 余额不足！\n当前余额: ${balance}\n需要: ${requiredTokens}\n\n是否立即充值？`);
      if (doRecharge) {
        handleRecharge();
      }
      return;
    }

    // 执行审校（你的现有逻辑）
    await Word.run(async (context) => {
      // ... 你的审校代码 ...
    });

    // 审校成功后扣减 Token
    const remaining = await deductTokens(requiredTokens);
    alert(`审校完成！剩余 Token: ${remaining}`);
    refreshBalance();

  } catch (error) {
    alert('审校失败: ' + error.message);
  }
}
```

---

## ✅ 测试清单

- [ ] 后端服务器正常启动（端口 3001）
- [ ] 浏览器测试页面可以连接后端
- [ ] 前端插件可以注册新用户
- [ ] 前端插件可以登录
- [ ] 前端插件可以查询 Token 余额
- [ ] 审校功能可以正确扣减 Token
- [ ] 充值功能可以创建订单
- [ ] 模拟支付可以增加 Token 余额

---

## 🐛 常见问题

### 1. 后端无法启动

**问题**: 运行 `npm run dev` 后立即退出

**解决方案**:
- 检查 3001 端口是否被占用：`netstat -ano | findstr :3001`
- 如果被占用，修改 `.env` 中的 PORT 为其他端口（如 3002）

### 2. 前端无法连接后端

**问题**: CORS 错误或连接被拒绝

**解决方案**:
- 确认后端服务器正在运行
- 检查 `API_BASE_URL` 是否正确（`http://localhost:3001`）
- 打开浏览器开发者工具查看具体错误

### 3. Token 无效错误

**问题**: 频繁提示 "无效的令牌"

**解决方案**:
- 检查 localStorage 中的 token 是否正确
- 重新登录获取新 token
- 确认 JWT_SECRET 没有改变（后端重启会重置）

---

## 📚 下一步

完成本地联调后：
1. 部署后端到阿里云
2. 配置生产环境数据库
3. 集成真实微信支付
4. 添加更多功能（密码重置、用户中心等）

详细文档：
- [FRONTEND-BACKEND-INTEGRATION.md](FRONTEND-BACKEND-INTEGRATION.md)
- [BACKEND-PROJECT-GUIDE.md](BACKEND-PROJECT-GUIDE.md)
