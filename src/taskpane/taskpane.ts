/*
 * Copyright (c) Microsoft Corporation. All rights reserved. Licensed under the MIT license.
 * See LICENSE in the project root for license information.
 */

// CSS is now inlined in taskpane.html for remote loading support

/* global document, Office, Word */
// ========== 后端 API 配置 ==========
// 开发环境使用相对路径（通过webpack代理），生产环境使用绝对URL
const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? 'https://www.md-yk.com' 
  : ''; // 开发模式下使用相对路径，webpack会代理到后端

function resolveApiUrl(path: string): string {
  if (API_BASE_URL) {
    return `${API_BASE_URL}${path}`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return new URL(path, window.location.origin).toString();
  }
  return path;
}

// 全局审校状态标志
let isProofreadingInProgress = false;
// 私有库上传互斥标志：上传进行中时禁止重复触发
let isPrivateUploadInProgress = false;

// Token 管理
function saveAuthToken(token: string) {
  localStorage.setItem('proofread_token', token);
}

function getAuthToken(): string | null {
  return localStorage.getItem('proofread_token');
}

function clearAuthToken() {
  localStorage.removeItem('proofread_token');
  localStorage.removeItem('proofread_logged_in');
  localStorage.removeItem('proofread_token_balance');
}

const FREE_TRIAL_CHARS = 300;
const RECHARGE_CHARS_PER_YUAN = 1000;

function getBillableCharCount(text: string): number {
  return String(text || '').replace(/\s+/g, '').length;
}

function getInsufficientBalanceMessage(requiredChars: number, currentBalance: number): string {
  return `余额不足，请充值：本次审校需要 ${requiredChars.toLocaleString()} 字，当前仅剩 ${currentBalance.toLocaleString()} 字。<span style="color:#666; margin-left:8px;">1元可审核${RECHARGE_CHARS_PER_YUAN.toLocaleString()}字</span>`;
}

async function refreshQuotaDisplays() {
  initMainPageHeader();
  await updateRechargePageQuota().catch(() => undefined);
}

function showQuotaInsufficient(requiredChars: number, currentBalance: number) {
  const statusEl = document.getElementById("workflow-result");
  if (statusEl) {
    statusEl.innerHTML = `<span style="color:#ff4d4f;">${getInsufficientBalanceMessage(requiredChars, currentBalance)}</span>`;
  }
}

async function ensureQuotaForProofread(text: string): Promise<{ requiredChars: number; remainingBalance: number }> {
  const requiredChars = getBillableCharCount(text);
  if (requiredChars <= 0) {
    throw new Error('未识别到可审校字数');
  }

  const account = (await getUserMac()).trim();
  if (!account) {
    throw new Error('未获取到账号');
  }

  try {
    // 审校链路统一按"账号"查询与扣减，避免依赖登录态
    const currentBalance = await getTokenBalanceByAccount(account);
    if (currentBalance < requiredChars) {
      showQuotaInsufficient(requiredChars, currentBalance);
      throw new Error(`QUOTA_INSUFFICIENT:${requiredChars}:${currentBalance}`);
    }

    const remainingBalance = await deductTokensByAccount(requiredChars, account);
    await refreshQuotaDisplays();
    return { requiredChars, remainingBalance };
  } catch (e: any) {
    const msg = String(e?.message || '');
    if (msg.startsWith('QUOTA_INSUFFICIENT:')) throw e;
    // 仅在网络完全不可达时跳过（开发调试用）；正常业务错误一律上抛
    const isNetworkError = msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('ECONNREFUSED');
    if (isNetworkError && process.env.NODE_ENV !== 'production') {
      console.warn('[DEV] 后端网络不可达，跳过额度检查继续审校:', msg);
      return { requiredChars, remainingBalance: Infinity };
    }
    throw e;
  }
}

// ========== 认证 API ==========

// MAC 自动登录（免密码），在初始化时自动调用
async function autoLoginWithMac(): Promise<void> {
  // 如果已有有效 token，先验证它
  const existingToken = getAuthToken();
  if (existingToken) {
    try {
      const verifyRes = await fetch(`${API_BASE_URL}/api/auth/verify`, {
        headers: { 'Authorization': `Bearer ${existingToken}` },
      });
      if (verifyRes.ok) {
        console.log('[AutoLogin] 已有有效 token，跳过自动登录');
        return;
      }
    } catch (_) { /* token 无效，继续自动登录 */ }
    clearAuthToken();
  }

  const mac = await getUserMac();
  if (!mac || mac === 'default') {
    console.warn('[AutoLogin] 无法获取 MAC 地址，跳过自动登录');
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/auto-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: mac }),
    });
    const data = await response.json();
    if (data.code === 0 && data.data?.token) {
      saveAuthToken(data.data.token);
      console.log('[AutoLogin] MAC 自动登录成功，account:', mac);
    } else {
      console.warn('[AutoLogin] 自动登录失败:', data.message);
    }
  } catch (e) {
    console.warn('[AutoLogin] 自动登录请求失败（后端可能不可用）:', e);
  }
}

// 注册
async function registerUser(account: string) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account }),
    });

    const data = await response.json();

    if (data.code === 0) {
      saveAuthToken(data.data.token);
      return data.data; // { userId, token, tokenBalance }
    } else {
      // 抛出后端返回的错误信息，如"账号已存在"
      throw new Error(data.message || '注册失败');
    }
  } catch (error: any) {
    console.error('注册错误详情:', error);
    // 如果是 Error 对象，直接抛出；否则包装成 Error
    if (error instanceof Error) {
      throw error;
    } else {
      throw new Error(String(error) || '未知错误');
    }
  }
}

// 登录
async function loginUser(account: string) {
  try {
    console.log('开始登录，账户:', account);
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account }),
    });

    console.log('登录响应状态:', response.status);
    
    // 总是先解析 JSON，以获取后端返回的错误信息
    const data = await response.json();
    console.log('登录响应数据:', data);

    if (data.code === 0) {
      saveAuthToken(data.data.token);
      return data.data; // { userId, token, tokenBalance }
    } else {
      // 抛出后端返回的错误信息，如"账号或密码错误"
      throw new Error(data.message || '登录失败');
    }
  } catch (error: any) {
    console.error('登录错误详情:', error);
    // 如果是 Error 对象，直接抛出；否则包装成 Error
    if (error instanceof Error) {
      throw error;
    } else {
      throw new Error(String(error) || '未知错误');
    }
  }
}

// ========== Token API ==========

// 查询 Token 余额（使用无鉴权的账号端点）
async function getTokenBalanceByAccount(account: string) {
  const response = await fetch(`${API_BASE_URL}/api/token/account-balance?account=${encodeURIComponent(account)}`);
  const data = await response.json();
  if (data.code === 0) {
    return Number(data.data.availableBalance || 0);
  }
  throw new Error(data.message || '查询余额失败');
}

async function getTokenBalance(account?: string) {
  const accountForQuery = (account || await getUserMac()).trim();
  if (!accountForQuery) throw new Error('未获取到账号');
  return getTokenBalanceByAccount(accountForQuery);
}

// 扣减 Token（审校时调用，使用无鉴权的账号端点）
async function deductTokensByAccount(amount: number, account: string) {
  const response = await fetch(`${API_BASE_URL}/api/token/account-deduct`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account, amount, businessType: 'proofreading' }),
  });

  const data = await response.json();
  if (data.code === 0) {
    window.localStorage.setItem("proofread_token_balance", data.data.remainingBalance.toString());
    return Number(data.data.remainingBalance || 0);
  }

  // 余额不足
  if (data.code === 3001 || (data.message && data.message.includes('不足'))) {
    const available = Number(data?.data?.availableBalance || data?.data?.remainingBalance || 0);
    const required = Number(data?.data?.required || amount);
    showQuotaInsufficient(required, available);
    throw new Error(`QUOTA_INSUFFICIENT:${required}:${available}`);
  }
  throw new Error(data.message || '扣减失败');
}

async function deductTokens(amount: number, account?: string) {
  const token = getAuthToken();
  if (!token) {
    const accountForDeduct = (account || await getUserMac()).trim();
    if (!accountForDeduct) throw new Error('未获取到账号');
    return deductTokensByAccount(amount, accountForDeduct);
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
    // 更新 localStorage 中的余额
    window.localStorage.setItem("proofread_token_balance", data.data.remainingBalance.toString());
    return data.data.remainingBalance;
  } else {
    if (data.code === 2004) clearAuthToken();
    throw new Error(data.message);
  }
}

// ========== 支付 API ==========

// 创建充值订单
async function createRechargeOrder(amount: number) {
  const account = (await getUserMac()).trim();
  if (!account) throw new Error('未获取到账号');

  console.log('创建充值订单，金额:', amount);
  console.log('使用账号创建充值订单:', account);

  try {
    const response = await fetch(`${API_BASE_URL}/api/payment/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount, account }),
    });

    console.log('响应状态:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('响应错误:', errorText);
      throw new Error(`HTTP ${response.status}: ${errorText || response.statusText}`);
    }

    const data = await response.json();
    console.log('订单创建成功:', data);

    if (data.code === 0) {
      return data.data; // { orderNumber, codeUrl, expiresIn, totalFee, tokenAmount }
    } else {
      throw new Error(data.message);
    }
  } catch (error: any) {
    console.error('createRechargeOrder 错误:', error);
    if (error.message === 'Failed to fetch') {
      throw new Error('网络请求失败，请检查后端服务是否正常运行');
    }
    throw error;
  }
}

/**
 * Check if there's a stored selection from context menu and trigger scan
 */
function checkStoredSelection() {
  console.log('=== checkStoredSelection 开始执行 ===');
  console.log('当前时间:', new Date().toISOString());
  
  try {
    // 优先检查 document.settings（commands.ts 使用这个）
    if (Office && Office.context && Office.context.document && Office.context.document.settings) {
      console.log('✓ document.settings 可用，开始读取...');
      const s = Office.context.document.settings.get('proofread_selection');
      console.log('从 document.settings 读取结果:', s ? `文本长度 ${String(s).length}` : 'null/undefined');
      
      if (s) {
        console.log('✓ 发现保存的文本，准备清除并开始审校');
        Office.context.document.settings.remove('proofread_selection');
        Office.context.document.settings.saveAsync(() => {
          console.log('✓ document.settings 已清除');
        });
        console.log('✓ 调用 startSelectionScan...');
        startSelectionScan(String(s)).catch(e => console.error('✗ startSelectionScan 失败:', e));
        return; // 找到并处理了，直接返回
      } else {
        console.log('ℹ document.settings 中没有 proofread_selection');
      }
    } else {
      console.log('✗ document.settings 不可用');
    }
    
    // 备用：检查 OfficeRuntime.storage
    if (typeof (globalThis as any).OfficeRuntime !== 'undefined' && (OfficeRuntime as any).storage) {
      console.log('✓ OfficeRuntime.storage 可用，尝试读取...');
      (async () => {
        try {
          const sel = await (OfficeRuntime as any).storage.getItem('proofread_selection');
          console.log('从 OfficeRuntime.storage 读取结果:', sel ? `文本长度 ${String(sel).length}` : 'null/undefined');
          
          if (sel) {
            console.log('✓ 发现保存的文本，准备清除并开始审校');
            await (OfficeRuntime as any).storage.removeItem('proofread_selection');
            console.log('✓ OfficeRuntime.storage 已清除');
            console.log('✓ 调用 startSelectionScan...');
            startSelectionScan(String(sel)).catch(e => console.error('✗ startSelectionScan 失败:', e));
          } else {
            console.log('ℹ OfficeRuntime.storage 中没有 proofread_selection');
          }
        } catch (e) { 
          console.error('✗ 从 OfficeRuntime.storage 读取失败:', e);
        }
      })();
    } else {
      console.log('ℹ OfficeRuntime.storage 不可用');
    }
  } catch (e) { 
    console.error('✗ checkStoredSelection 出错:', e); 
  }
  
  console.log('=== checkStoredSelection 执行完毕 ===');
}

/* global document, Office, Word */

// 记录上次检查的时间戳，避免重复处理
let lastTriggerTime = 0;

Office.onReady((info) => {
  if (info.host === Office.HostType.Word) {
    console.log("Office is ready, host:", info.host);

    // 检测 DSL 版本变化，自动清除旧知识库缓存（强制用新 DSL 重建）
    const storedDslVersion = localStorage.getItem(PIPELINE_DSL_VERSION_KEY);
    if (storedDslVersion !== PIPELINE_DSL_VERSION) {
      console.log(`[DSL版本] 检测到 DSL 更新（${storedDslVersion} → ${PIPELINE_DSL_VERSION}），清除旧知识库缓存…`);
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(DIFY_DATASET_CACHE_PREFIX) || key.startsWith(PIPELINE_KB_FLAG_PREFIX)) {
          localStorage.removeItem(key);
          console.log('[DSL版本] 已清除缓存:', key);
        }
      }
      localStorage.setItem(PIPELINE_DSL_VERSION_KEY, PIPELINE_DSL_VERSION);
      localStorage.setItem(PIPELINE_DSL_NEEDS_UPGRADE_KEY, "1");
      console.log('[DSL版本] 缓存清除完毕，下次上传将强制用新 DSL 重建知识库（含已有 pipeline 库）');
    }

    // Initialize UI after Office is ready
    initializeUI();
    
    // Check for stored selection (from ExecuteFunction command)
    checkStoredSelection();
    
    // 定期检查settings变化（监听右键菜单触发）
    setInterval(() => {
      const triggerTime = Office.context.document.settings.get('proofread_trigger_time');
      if (triggerTime && triggerTime > lastTriggerTime) {
        console.log('[settings监听] 检测到右键菜单触发，开始审校');
        lastTriggerTime = triggerTime;
        checkStoredSelection();
      }
    }, 100); // 每100ms检查一次，快速响应
  }
});

// 新增：检测当前选中的文本
async function checkCurrentSelection() {
  try {
    console.log('=== checkCurrentSelection 开始 ===');
    await Word.run(async (context) => {
      const selection = context.document.getSelection();
      selection.load('text');
      await context.sync();
      
      const selectedText = selection.text?.trim();
      console.log('选中文本:', selectedText ? `"${selectedText.substring(0, 50)}..."` : '(无)');
      console.log('选中文本长度:', selectedText?.length || 0);
      
      if (selectedText && selectedText.length > 0) {
        console.log('✓ 检测到选中文本，自动开始审校');
        // 自动开始审校
        await startSelectionScan(selectedText);
      } else {
        console.log('✗ 没有检测到选中文本');
        // 向用户展示友好提示（避免用户点击无反应）
        try {
          const statusEl = document.getElementById('workflow-result');
          if (statusEl) {
            statusEl.innerHTML = `<span style="color:#ff4d4f;">❌ 未检测到选中文本，请先在文档中选择要审校的内容后再点击此按钮。</span>`;
            statusEl.style.color = '#ff4d4f';
          }
        } catch (e) {
          console.warn('显示未选中文本提示失败:', e);
        }
      }
    });
  } catch (error) {
    console.error('检测选中文本失败:', error);
  }
  console.log('=== checkCurrentSelection 完成 ===');
}

// 更新"审校选中文本"按钮状态
function updateCheckSelectionButtonState() {
  const btn = document.getElementById('check-selection-btn') as HTMLButtonElement | null;
  if (btn) {
    if (isProofreadingInProgress) {
      btn.disabled = true;
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
      btn.textContent = '审校中...';
    } else {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      btn.textContent = '审校选中文本';
    }
  }
}

// 更新"全文审校"按钮状态
function updateFullScanButtonState() {
  const btn = document.getElementById('proofread-btn') as HTMLButtonElement | null;
  if (btn) {
    if (isProofreadingInProgress) {
      btn.disabled = true;
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
      btn.textContent = '审校中...';
    } else {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      btn.textContent = '全文审校';
    }
  }
}

async function triggerFullScanFromUi() {
  if (isProofreadingInProgress) {
    console.log('审校正在进行中，忽略全文审校点击');
    return;
  }

  const statusEl = document.getElementById("workflow-result");
  if (statusEl) {
    statusEl.textContent = '正在启动全文审校…';
    statusEl.style.color = '#444';
  }

  console.log("全文审校按钮已点击，开始调用Dify工作流");
  startFullScan().catch((e) => {
    console.error('审校失败:', e);
    if (statusEl) {
      statusEl.textContent = `审校失败: ${e?.message || e}`;
      statusEl.style.color = '#c00';
    }
  });
}

// 更新“上传私有库”按钮状态
function updateUploadButtonState() {
  const btn = document.getElementById('upload-btn') as HTMLButtonElement | null;
  const fileInput = document.getElementById('file-input') as HTMLInputElement | null;
  if (btn) {
    if (isPrivateUploadInProgress) {
      btn.disabled = true;
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
      btn.textContent = '上传中...';
    } else {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      btn.textContent = '上传私有库';
    }
  }
  if (fileInput) {
    fileInput.disabled = isPrivateUploadInProgress;
  }
}

// Global error handlers to surface uncaught errors for debugging
window.addEventListener("error", (ev) => {
  try {
    // ev may be ErrorEvent
    // show detailed info in console and alert
    // @ts-ignore
    const msg = ev.message || "Script error";
    // @ts-ignore
    const src = ev.filename || ev.filename || "";
    // @ts-ignore
    const lineno = ev.lineno || ev.lineno || 0;
    // @ts-ignore
    const colno = ev.colno || ev.colno || 0;
    console.error("Global error caught:", msg, src, lineno, colno, ev.error);
    try {
      alert(`运行时错误: ${msg}\n文件: ${src}\n行: ${lineno} 列: ${colno}\n请查看控制台以获取更多信息`);
    } catch (e) {
      // ignore alert failures
    }
  } catch (e) {
    console.error("Error in global error handler:", e);
  }
});

window.addEventListener("unhandledrejection", (ev) => {
  try {
    console.error("Unhandled promise rejection:", ev.reason);
    try { alert(`未处理的 Promise 拒绝: ${ev.reason}`); } catch (e) {}
  } catch (e) {
    console.error(e);
  }
});

// 绑定登录相关按钮事件（可重复调用）
function bindLoginFormEvents() {
  console.log('=== 开始绑定登录表单事件 ===');
  
  // 登录按钮 - 使用直接绑定而不是cloneNode
  const btn = document.getElementById("login-submit") as HTMLButtonElement | null;
  if (btn) {
    console.log('✅ 找到登录按钮元素');
    
    // 直接设置onclick，会自动覆盖旧的处理器
    btn.onclick = async (event: Event) => {
      event.preventDefault();
      console.log('🔑 登录按钮被点击');
      
      // 禁用按钮防止重复点击
      btn.disabled = true;
      btn.textContent = '登录中...';
      
      try {
        const phoneInput = document.getElementById("login-phone") as HTMLInputElement | null;
        const err = document.getElementById("login-error") as HTMLElement | null;
        
        const phone = phoneInput?.value?.trim() || "";
        
        console.log('📝 输入值 - 账户:', phone);
        
        if (!phone) {
          console.warn('⚠️ 账户为空');
          if (err) { 
            err.textContent = "请输入账号"; 
            err.style.display = "block"; 
          }
          return;
        }
        
        // 隐藏之前的错误
        if (err) err.style.display = "none";
        
        console.log('📡 开始调用登录API');
        // 调用后端登录 API
        const result = await loginUser(phone);
        console.log('✅ 登录成功', result);
        
        // 登录成功后获取余额
        try {
          const balance = await getTokenBalance();
          await handleLoginSuccess(phone, balance);
        } catch (balanceErr) {
          console.warn('⚠️ 获取余额失败，使用默认值', balanceErr);
          await handleLoginSuccess(phone, result?.tokenBalance ?? 0);
        }
      } catch (e: any) {
        console.error('❌ 登录失败:', e);
        const err = document.getElementById("login-error") as HTMLElement | null;
        if (err) { 
          // 优先显示错误消息
          const errorMsg = e?.message || "登录失败，请检查账号或稍后重试";
          err.textContent = errorMsg;
          err.style.color = "#ff4d4f";
          err.style.display = "block";
          console.log('📢 错误提示已显示:', errorMsg);
        }
      } finally {
        // 恢复按钮状态
        btn.disabled = false;
        btn.textContent = '登录';
      }
    };
    console.log('✅ 登录按钮事件绑定完成');
  } else {
    console.error('❌ 未找到登录按钮元素 #login-submit');
  }
  
  // 注册按钮事件处理
  const registerBtn = document.getElementById("register-submit") as HTMLButtonElement | null;
  if (registerBtn) {
    console.log('✅ 找到注册按钮元素');
    
    registerBtn.onclick = async (event: Event) => {
      event.preventDefault();
      console.log('📝 注册按钮被点击');
      
      registerBtn.disabled = true;
      registerBtn.textContent = '注册中...';
      
      try {
        const phoneInput = document.getElementById("login-phone") as HTMLInputElement | null;
        const err = document.getElementById("login-error") as HTMLElement | null;
        
        const phone = phoneInput?.value?.trim() || "";
        
        if (!phone) {
          if (err) { err.textContent = "请输入账号"; err.style.display = "block"; }
          return;
        }
        
        if (err) err.style.display = "none";
        
        // 调用后端注册 API
        const result = await registerUser(phone);
        console.log('注册成功', result);
        // 显示成功提示
        if (err) { 
          err.style.color = "#52c41a";
          err.textContent = `注册成功！已赠送${(result?.tokenBalance ?? FREE_TRIAL_CHARS).toLocaleString()}字审核额度`; 
          err.style.display = "block"; 
        }
        // 延迟后进入主界面并获取余额
        setTimeout(async () => {
          try {
            const balance = await getTokenBalance();
            await handleLoginSuccess(phone, balance);
          } catch (balanceErr) {
            console.warn('获取余额失败，使用默认值', balanceErr);
            await handleLoginSuccess(phone, result?.tokenBalance ?? FREE_TRIAL_CHARS);
          }
        }, 1500);
      } catch (e: any) {
        console.error('注册失败:', e);
        const err = document.getElementById("login-error") as HTMLElement | null;
        if (err) { 
          err.style.color = "#f5222d";
          err.textContent = e?.message || "注册失败，请稍后重试"; 
          err.style.display = "block"; 
        }
      } finally {
        registerBtn.disabled = false;
        registerBtn.textContent = '注册';
      }
    };
    console.log('✅ 注册按钮事件绑定完成');
  } else {
    console.error('❌ 未找到注册按钮元素');
  }
  
  // 修改密码按钮事件处理
  const resetPwdBtn = document.getElementById("reset-password-btn") as HTMLButtonElement | null;
  if (resetPwdBtn) {
    resetPwdBtn.onclick = () => {
      const err = document.getElementById("login-error") as HTMLElement | null;
      if (err) { 
        err.textContent = "当前版本仅使用账号登录，无需密码重置。";
        err.style.display = "block"; 
      }
    };
  }
}

// Initialize UI and event listeners
function initializeUI() {
  const accountForm = document.getElementById("account-form") as HTMLElement | null;
  const mainPage = document.getElementById("main-page") as HTMLElement | null;
  const loadingView = document.getElementById("loading-view") as HTMLElement | null;

  // 使用事件委托处理充值和退出按钮点击（确保在审校过程中也能响应）
  document.body.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    
    // 处理充值按钮
    if (target.id === 'recharge-link-btn' || target.closest('#recharge-link-btn')) {
      e.preventDefault();
      console.log('充值按钮被点击（事件委托）');
      handleRecharge();
      return;
    }
    
    // 处理退出按钮
    if (target.id === 'logout-btn' || target.closest('#logout-btn')) {
      e.preventDefault();
      console.log('退出按钮被点击（事件委托）');
      handleLogout();
      return;
    }
    
    // 处理审校选中文本按钮
    if (target.id === 'check-selection-btn' || target.closest('#check-selection-btn')) {
      e.preventDefault();
      
      // 检查是否正在审校中
      if (isProofreadingInProgress) {
        console.log('审校正在进行中，忽略点击');
        return;
      }
      
      console.log('审校选中文本按钮被点击');
      checkCurrentSelection();
      return;
    }

    // 处理全文审校按钮
    if (target.id === 'proofread-btn' || target.closest('#proofread-btn')) {
      e.preventDefault();
      triggerFullScanFromUi();
      return;
    }
    
    // 其他按钮不干预，让事件正常冒泡
  });

  // 直接进入主页面，无需登录
  if (accountForm) accountForm.style.display = "none";
  if (mainPage) mainPage.style.display = "block";
  if (loadingView) loadingView.style.display = "none";

  // 绑定任务窗格交互
  setupErrorClickHandlers();
  setupSuggestionClickHandlers();

  // 绑定全文审校按钮事件（HTML中已存在）
  const proofreadeBtn = document.getElementById("proofread-btn") as HTMLButtonElement | null;
  if (proofreadeBtn) {
    proofreadeBtn.onclick = async () => {
      await triggerFullScanFromUi();
    };
  }

  // 初始化余额显示区域（与登录成功后保持一致）
  initMainPageHeader();
  
  // 初始化文件上传功能
  setupUploadHandlers();

  // 自动用 MAC 地址登录获取 JWT token
  autoLoginWithMac().catch(e => console.warn('[initializeUI] autoLoginWithMac failed:', e));
}

function initMainPageHeader() {
  const remainingCharsEl = document.getElementById("remaining-chars");
  if (!remainingCharsEl) return;

  // 渲染 header 的辅助函数
  function renderHeader(balance: number | null, mac: string) {
    const quotaDisplayText = document.getElementById("quota-display-text");
    const remainingCharsText = document.getElementById("remaining-chars-text");
    const quotaStatus = document.getElementById("quota-status");
    
    if (!quotaDisplayText || !remainingCharsText || !quotaStatus) return;

    // 第一行：显示额度和颜色
    if (balance !== null) {
      let displayColor = '#666';
      if (balance > 10000) {
        displayColor = '#52c41a';
      } else if (balance > 1000) {
        displayColor = '#666';
      } else if (balance > 0) {
        displayColor = '#faad14';
      } else {
        displayColor = '#ff4d4f';
      }
      quotaDisplayText.innerHTML = `<span style="color: ${displayColor}; font-weight:500;">剩余额度：${balance.toLocaleString()} 字</span>`;
    } else {
      quotaDisplayText.innerHTML = '<span style="color:#aaa;">剩余额度：加载中…</span>';
    }

    // 第二行：显示充值按钮和账号
    let statusText = '';
    let statusClass = '';
    
    if (balance !== null) {
      // 根据余额设置状态
      if (balance > 10000) {
        statusText = '充足';
        statusClass = 'quota-plenty';
      } else if (balance > 1000) {
        statusText = '充足';
        statusClass = 'quota-warning';
      } else if (balance > 0) {
        statusText = '即将不足';
        statusClass = 'quota-low';
      } else {
        statusText = '已用尽';
        statusClass = 'quota-low';
      }
      
      remainingCharsText.innerHTML =
        `<button id="recharge-link-btn" class="recharge-link-btn" type="button">充值</button>`;
      quotaStatus.textContent = statusText;
      quotaStatus.className = statusClass;
    } else {
      remainingCharsText.innerHTML =
        `<button id="recharge-link-btn" class="recharge-link-btn" type="button">充值</button>`;
      quotaStatus.textContent = '';
      quotaStatus.className = '';
    }
    
    if (mac) {
      remainingCharsText.innerHTML += `<span style="color:#888; font-size:13px; margin-left:10px;">账号：${mac}</span>`;
    }
  }

  // 先用缓存的 MAC 地址显示占位（避免加载期间空白）
  const cachedMac = window.localStorage.getItem('device_mac') || '';
  renderHeader(null, cachedMac);

  // 并行获取余额和 MAC 地址
  Promise.allSettled([getTokenBalance(), getMacAddress()]).then(([balanceResult, macResult]) => {
    const balance = balanceResult.status === 'fulfilled' ? balanceResult.value as number : null;
    const freshMac = macResult.status === 'fulfilled' ? macResult.value as string : '';
    // 有新值则缓存，否则继续用缓存值
    const mac = freshMac || cachedMac;
    if (freshMac) window.localStorage.setItem('device_mac', freshMac);
    renderHeader(balance, mac);
  });
}

// ========== 文件上传到 Dify 私有知识库 ==========

// 知识库 API 通过 webpack devServer 代理转发（避免 HTTPS->HTTP 混合内容问题）
const DIFY_DATASET_API_BASE = process.env.NODE_ENV === 'production'
  ? 'https://www.md-yk.com/api/dify/dataset'
  : '/api/dify/dataset';
// API Key 由代理层注入，客户端不再直接使用
const DIFY_DATASET_API_KEY = ""; // 由 webpack proxy 的 onProxyReq 设置
const SHOULD_SEND_DATASET_AUTH_FROM_CLIENT = process.env.NODE_ENV === 'production' && !!DIFY_DATASET_API_KEY;

function buildDatasetHeaders(withJsonContentType = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (SHOULD_SEND_DATASET_AUTH_FROM_CLIENT) {
    headers.Authorization = `Bearer ${DIFY_DATASET_API_KEY}`;
  }
  if (withJsonContentType) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}
// 流水线知识库（提炼规则库）—— 负责 QA 生成，处理后内容移入用户库
const PIPELINE_DATASET_ID = "58e01141-c6e4-44d1-a836-121c9813df78";
const DIFY_DATASET_CACHE_PREFIX = "dify_dataset_id_";
const FIXED_PRIVATE_DATASET_NAME = "私有库";
// 用户私有库模板（降级用）：直接创建普通知识库时的参数
const USER_DATASET_TEMPLATE = {
  indexing_technique: "high_quality"
} as const;

// Pipeline KB 标记：区分用户库是否为流水线知识库（"1"=pipeline, "0"=普通）
const PIPELINE_KB_FLAG_PREFIX = "is_pipeline_kb_";
const PIPELINE_ID_CACHE_PREFIX = "pipeline_id_";
// DSL 版本号 —— 每次更新 USER_PIPELINE_DSL 时递增，触发自动清除旧知识库缓存
const PIPELINE_DSL_VERSION = "7";
const PIPELINE_DSL_VERSION_KEY = "pipeline_dsl_version";
// 版本升级时设为 "1"，通知 getOrCreateUserDatasetId 强制重建已有 pipeline 库
const PIPELINE_DSL_NEEDS_UPGRADE_KEY = "pipeline_dsl_needs_upgrade";
// 控制台 API 代理（开发环境由 webpack setupMiddlewares 提供，生产环境不可用降级普通建库）
const DIFY_CONSOLE_API_BASE = process.env.NODE_ENV === 'production' ? '' : '/api/dify/console';

// 《提炼规则（父子）(1).pipeline》DSL 完整内容
// 通过 rag-pipelines/import 导入，Dify 将自动创建绑定此流水线的知识库
// 创建前会把 rag_pipeline.name 中的占位名替换为 device_mac
const USER_PIPELINE_DSL = `dependencies:
- current_identifier: null
  type: marketplace
  value:
    marketplace_plugin_unique_identifier: langgenius/volcengine:0.0.2@0282991493ca47557b180e97ffc711eab931c162a506ade368f1f54790548c77
    version: null
- current_identifier: null
  type: marketplace
  value:
    marketplace_plugin_unique_identifier: langgenius/volcengine_maas:0.0.45@0649da5ab543027f73ac1146b304fb3179f6e770be1889d4d45c8a5cdcd97da7
    version: null
- current_identifier: null
  type: marketplace
  value:
    marketplace_plugin_unique_identifier: bowenliang123/md_exporter:2.0.0@13e1aca1995328e41c080ff9f7f6d898df60ff74a3f4d98d6de4b18ab5b92c2e
    version: null
- current_identifier: null
  type: marketplace
  value:
    marketplace_plugin_unique_identifier: langgenius/dify_extractor:0.0.8@2cf530167705cd0bf54c64d297181820a2862564db9b75e0bd0e93935b8ee9ea
    version: null
- current_identifier: null
  type: marketplace
  value:
    marketplace_plugin_unique_identifier: langgenius/qa_chunk:0.0.8@1fed9644646bdd48792cdf5a1d559a3df336bd3a8edb0807227499fb56dce3af
    version: null
kind: rag_pipeline
rag_pipeline:
  description: ''
  icon: ''
  icon_background: ''
  icon_type: emoji
  icon_url: null
  name: 提炼规则（父子）
version: 0.1.0
workflow:
  conversation_variables: []
  environment_variables: []
  features: {}
  graph:
    edges:
    - data:
        isInIteration: false
        isInLoop: false
        sourceType: datasource
        targetType: tool
      id: 1772717839453-source-1772717847326-target
      source: '1772717839453'
      sourceHandle: source
      target: '1772717847326'
      targetHandle: target
      type: custom
      zIndex: 0
    - data:
        isInIteration: false
        isInLoop: false
        sourceType: tool
        targetType: variable-aggregator
      id: 1772717847326-source-1772717879613-target
      source: '1772717847326'
      sourceHandle: source
      target: '1772717879613'
      targetHandle: target
      type: custom
      zIndex: 0
    - data:
        isInIteration: false
        isInLoop: false
        sourceType: variable-aggregator
        targetType: llm
      id: 1772717879613-source-1772717888205-target
      source: '1772717879613'
      sourceHandle: source
      target: '1772717888205'
      targetHandle: target
      type: custom
      zIndex: 0
    - data:
        isInIteration: false
        isInLoop: false
        sourceType: llm
        targetType: tool
      id: 1772717888205-source-1772769354627-target
      source: '1772717888205'
      sourceHandle: source
      target: '1772769354627'
      targetHandle: target
      type: custom
      zIndex: 0
    - data:
        isInIteration: false
        isInLoop: false
        sourceType: tool
        targetType: tool
      id: 1772769354627-source-1772769396219-target
      source: '1772769354627'
      sourceHandle: source
      target: '1772769396219'
      targetHandle: target
      type: custom
      zIndex: 0
    - data:
        isInLoop: false
        sourceType: tool
        targetType: knowledge-index
      id: 1772769396219-source-knowledgeBase-target
      source: '1772769396219'
      sourceHandle: source
      target: knowledgeBase
      targetHandle: target
      type: custom
      zIndex: 0
    - data:
        isInIteration: false
        isInLoop: false
        sourceType: llm
        targetType: llm
      id: 1772717888205-fail-branch-1773489169551-target
      source: '1772717888205'
      sourceHandle: fail-branch
      target: '1773489169551'
      targetHandle: target
      type: custom
      zIndex: 0
    nodes:
    - data:
        datasource_configurations: {}
        datasource_label: File
        datasource_name: upload-file
        datasource_parameters: {}
        fileExtensions:
        - txt
        - markdown
        - mdx
        - pdf
        - html
        - xlsx
        - xls
        - vtt
        - properties
        - doc
        - docx
        - csv
        - eml
        - msg
        - pptx
        - xml
        - epub
        - ppt
        - md
        plugin_id: langgenius/file
        plugin_unique_identifier: langgenius/file:0.0.1@dify
        provider_name: file
        provider_type: local_file
        selected: false
        title: File
        type: datasource
      height: 52
      id: '1772717839453'
      position:
        x: 540
        y: 275
      positionAbsolute:
        x: 540
        y: 275
      selected: false
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    - data:
        chunk_structure: qa_model
        embedding_model: embedding
        embedding_model_provider: langgenius/volcengine_maas/volcengine_maas
        index_chunk_variable_selector:
        - '1772769396219'
        - result
        indexing_technique: high_quality
        keyword_number: 10
        retrieval_model:
          reranking_enable: false
          reranking_mode: weighted_score
          reranking_model:
            reranking_model_name: ''
            reranking_provider_name: ''
          score_threshold: 0
          score_threshold_enabled: false
          search_method: hybrid_search
          top_k: 2
          weights:
            keyword_setting:
              keyword_weight: 0.3
            vector_setting:
              embedding_model_name: embedding
              embedding_provider_name: langgenius/volcengine_maas/volcengine_maas
              vector_weight: 0.7
            weight_type: null
        selected: false
        summary_index_setting:
          enable: null
          model_name: null
          model_provider_name: null
          summary_prompt: null
        title: 知识库
        type: knowledge-index
      height: 114
      id: knowledgeBase
      position:
        x: 1167.1571656651038
        y: 279.9057006009376
      positionAbsolute:
        x: 1167.1571656651038
        y: 279.9057006009376
      selected: false
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    - data:
        is_team_authorization: true
        paramSchemas:
        - auto_generate: null
          default: null
          form: llm
          human_description:
            en_US: the file to be parsed (support pdf, xls, xlsx, md, markdown, mdx,
              htm, html, pptx, docx, csv, json, yaml, yml)
            ja_JP: the file to be parsed (support pdf, xls, xlsx, md, markdown, mdx,
              htm, html, pptx, docx, csv, json, yaml, yml)
            pt_BR: o arquivo a ser analisado (suporta pdf, xls, xlsx, md, markdown,
              mdx, htm, html, pptx, docx, csv, json, yaml, yml)
            zh_Hans: 用于解析的文件 (支持 pdf, xls, xlsx, md, markdown, mdx, htm, html, pptx,
              docx, csv, json, yaml, yml)
          label:
            en_US: file
            ja_JP: file
            pt_BR: file
            zh_Hans: file
          llm_description: the file to be parsed (support pdf, xls, xlsx, md, markdown,
            mdx, htm, html, pptx, docx, csv, json, yaml, yml)
          max: null
          min: null
          name: file
          options: []
          placeholder: null
          precision: null
          required: true
          scope: null
          template: null
          type: file
        params:
          file: ''
        plugin_id: langgenius/dify_extractor
        plugin_unique_identifier: langgenius/dify_extractor:0.0.8@2cf530167705cd0bf54c64d297181820a2862564db9b75e0bd0e93935b8ee9ea
        provider_icon: /console/api/workspaces/current/plugin/icon?tenant_id=3289aa07-4b28-47a8-9fb9-c85e1bea0431&filename=59c233d363aeda0c93b8d682d458987c5b6a20f0ea6a85802cccf670cd2ddf5a.svg
        provider_id: langgenius/dify_extractor/dify_extractor
        provider_name: langgenius/dify_extractor/dify_extractor
        provider_type: builtin
        selected: false
        title: Dify文本提取器
        tool_configurations: {}
        tool_description: Dify Extractor
        tool_label: Dify文本提取器
        tool_name: dify_extractor
        tool_node_version: '2'
        tool_parameters:
          file:
            type: variable
            value:
            - '1772717839453'
            - file
        type: tool
      height: 52
      id: '1772717847326'
      position:
        x: 540
        y: 409
      positionAbsolute:
        x: 540
        y: 409
      selected: false
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    - data:
        output_type: string
        selected: false
        title: 变量聚合器
        type: variable-aggregator
        variables:
        - - '1772717847326'
          - text
      height: 108
      id: '1772717879613'
      position:
        x: 540
        y: 540.851301645003
      positionAbsolute:
        x: 540
        y: 540.851301645003
      selected: false
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    - data:
        context:
          enabled: false
          variable_selector: []
        error_strategy: fail-branch
        model:
          completion_params:
            temperature: 0.7
            thinking: disabled
          mode: chat
          name: doubao-seed-2-0-mini-260215
          provider: langgenius/volcengine/volcengine
        prompt_template:
        - id: cb607633-6139-4979-a863-3eb6e578f97d
          role: system
          text: '根据 {{#1772717879613.output#}} 生成一组"检索词-内容"对。以 Markdown 表格形式输出，第一列为序号，第二列为检索词，第三列为内容。确保表格格式可轻松转换为
            CSV 文件。


            内容的提炼方式：先根据{{#1772717879613.output#}}提炼用词规则，没有用词规则不用输出。检索词的提炼方式：提炼用词规则里的固定词组、专有名词。


            示例输出格式：

            | 索引 | 检索词| 内容 |

            |--- ---|-- ----|----- -|

            | 1       | 中国科学院、中科院。|中国科学院官方简称是 "中国科学院"，不得使用 "中科院" 作为简称。|

            | 2       | 全球领先、国家级、最高级。| 禁止使用未经证实的夸大性词语，如 "全球领先""国家级""最高级"。|


            指令说明：

            阅读并理解输入文本。

            提取关键信息，生成有意义的用词规则和核心语义。

            用词规则和核心语义保持简洁、具体、准确、完整、清晰。

            输入文本为中文内容，所有输出必须使用中文，严禁使用英文或其他语言。输入文本的语言与输出文本的语言保持一致。'
        selected: false
        title: LLM
        type: llm
        vision:
          enabled: false
      height: 124
      id: '1772717888205'
      position:
        x: 842.2466707323479
        y: 123.3718171403915
      positionAbsolute:
        x: 842.2466707323479
        y: 123.3718171403915
      selected: true
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    - data:
        is_team_authorization: true
        paramSchemas:
        - auto_generate: null
          default: null
          form: llm
          human_description:
            en_US: Input text of single Markdown table
            ja_JP: Input text of single Markdown table
            pt_BR: Input text of single Markdown table
            zh_Hans: 单个Markdown格式文本
          label:
            en_US: Markdown table text
            ja_JP: Markdown table text
            pt_BR: Markdown table text
            zh_Hans: Markdown 表格文本
          llm_description: ''
          max: null
          min: null
          name: md_text
          options: []
          placeholder: null
          precision: null
          required: true
          scope: null
          template: null
          type: string
        - auto_generate: null
          default: null
          form: llm
          human_description:
            en_US: Optional custom output file name, and the filename suffix is not
              required.
            ja_JP: Optional custom output file name, and the filename suffix is not
              required.
            pt_BR: Optional custom output file name, and the filename suffix is not
              required.
            zh_Hans: 可选的自定义输出文件名，后缀名无需指定
          label:
            en_US: Output Filename
            ja_JP: Output Filename
            pt_BR: Output Filename
            zh_Hans: 输出文件名
          llm_description: ''
          max: null
          min: null
          name: output_filename
          options: []
          placeholder: null
          precision: null
          required: false
          scope: null
          template: null
          type: string
        params:
          md_text: ''
          output_filename: ''
        plugin_id: bowenliang123/md_exporter
        plugin_unique_identifier: bowenliang123/md_exporter:2.0.0@13e1aca1995328e41c080ff9f7f6d898df60ff74a3f4d98d6de4b18ab5b92c2e
        provider_icon: /console/api/workspaces/current/plugin/icon?tenant_id=3289aa07-4b28-47a8-9fb9-c85e1bea0431&filename=f0bad95cda1671b4e49f0e05df6122ef9ec5d554e138f128795d11d3806c00ef.svg
        provider_id: bowenliang123/md_exporter/md_exporter
        provider_name: bowenliang123/md_exporter/md_exporter
        provider_type: builtin
        selected: false
        title: Markdown 转 CSV 文件
        tool_configurations: {}
        tool_description: 将 Markdown 表格转换为 CSV 文件的工具
        tool_label: Markdown 转 CSV 文件
        tool_name: md_to_csv
        tool_node_version: '2'
        tool_parameters:
          md_text:
            type: mixed
            value: '{{#1772717888205.text#}}'
          output_filename:
            type: mixed
            value: /LLM 检索词-内容
        type: tool
      height: 52
      id: '1772769354627'
      position:
        x: 853.7336542823184
        y: 458.41583609990033
      positionAbsolute:
        x: 853.7336542823184
        y: 458.41583609990033
      selected: false
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    - data:
        is_team_authorization: true
        paramSchemas:
        - auto_generate: null
          default: null
          form: llm
          human_description:
            en_US: The file you want to extract QA from.
            ja_JP: The file you want to extract QA from.
            pt_BR: The file you want to extract QA from.
            zh_Hans: 你想要提取 QA 的文件。
          label:
            en_US: Input File
            ja_JP: Input File
            pt_BR: Input File
            zh_Hans: 输入文件
          llm_description: The file you want to extract QA from.
          max: null
          min: null
          name: input_file
          options: []
          placeholder: null
          precision: null
          required: true
          scope: null
          template: null
          type: file
        - auto_generate: null
          default: 0
          form: llm
          human_description:
            en_US: Column number for question.
            ja_JP: Column number for question.
            pt_BR: Column number for question.
            zh_Hans: 问题所在的列。
          label:
            en_US: Column number for question
            ja_JP: Column number for question
            pt_BR: Column number for question
            zh_Hans: 问题所在的列
          llm_description: The column number for question, the format of the column
            number must be an integer.
          max: null
          min: null
          name: question_column
          options: []
          placeholder: null
          precision: null
          required: true
          scope: null
          template: null
          type: number
        - auto_generate: null
          default: 1
          form: llm
          human_description:
            en_US: Column number for answer.
            ja_JP: Column number for answer.
            pt_BR: Column number for answer.
            zh_Hans: 答案所在的列。
          label:
            en_US: Column number for answer
            ja_JP: Column number for answer
            pt_BR: Column number for answer
            zh_Hans: 答案所在的列
          llm_description: The column number for answer, the format of the column
            number must be an integer.
          max: null
          min: null
          name: answer_column
          options: []
          placeholder: null
          precision: null
          required: true
          scope: null
          template: null
          type: number
        params:
          answer_column: ''
          input_file: ''
          question_column: ''
        plugin_id: langgenius/qa_chunk
        plugin_unique_identifier: langgenius/qa_chunk:0.0.8@1fed9644646bdd48792cdf5a1d559a3df336bd3a8edb0807227499fb56dce3af
        provider_icon: /console/api/workspaces/current/plugin/icon?tenant_id=3289aa07-4b28-47a8-9fb9-c85e1bea0431&filename=6a4c7b802bbc77ce2bab6433182e1080c1ee095b5528dc4331712ffd695dabb0.svg
        provider_id: langgenius/qa_chunk/qa_chunk
        provider_name: langgenius/qa_chunk/qa_chunk
        provider_type: builtin
        selected: false
        title: QA 分块
        tool_configurations: {}
        tool_description: 一个用于 QA 分块模式的工具。
        tool_label: QA 分块
        tool_name: qa_chunk
        tool_node_version: '2'
        tool_parameters:
          answer_column:
            type: constant
            value: 2
          input_file:
            type: variable
            value:
            - '1772769354627'
            - files
          question_column:
            type: constant
            value: 1
        type: tool
      height: 52
      id: '1772769396219'
      position:
        x: 842.2466707323479
        y: 566.0175807699964
      positionAbsolute:
        x: 842.2466707323479
        y: 566.0175807699964
      selected: false
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    - data:
        context:
          enabled: false
          variable_selector: []
        model:
          completion_params:
            temperature: 0.7
          mode: chat
          name: doubao-seed-1-8-251228
          provider: langgenius/volcengine/volcengine
        prompt_template:
        - id: 59aa6a09-21ed-40bf-8cbc-279dfcca805f
          role: system
          text: '根据 {{#1772717879613.output#}} 生成一组"检索词-内容"对。以 Markdown 表格形式输出，第一列为序号，第二列为检索词，第三列为内容。确保表格格式可轻松转换为
            CSV 文件。


            内容的提炼方式：先根据{{#1772717879613.output#}}提炼用词规则，没有用词规则不用输出。检索词的提炼方式：提炼用词规则里的固定词组、专有名词。


            示例输出格式：

            | 索引 | 检索词| 内容 |

            |--- ---|-- ----|----- -|

            | 1       | 中国科学院、中科院。|中国科学院官方简称是 "中国科学院"，不得使用 "中科院" 作为简称。|

            | 2       | 全球领先、国家级、最高级。| 禁止使用未经证实的夸大性词语，如 "全球领先""国家级""最高级"。|


            指令说明：

            阅读并理解输入文本。

            提取关键信息，生成有意义的用词规则和核心语义。

            用词规则和核心语义保持简洁、具体、准确、完整、清晰。

            输入文本为中文内容，所有输出必须使用中文，严禁使用英文或其他语言。输入文本的语言与输出文本的语言保持一致。'
        selected: true
        title: LLM 2
        type: llm
        vision:
          enabled: false
      height: 88
      id: '1773489169551'
      position:
        x: 853.7336542823184
        y: 318.67616510049356
      positionAbsolute:
        x: 853.7336542823184
        y: 318.67616510049356
      selected: true
      sourcePosition: right
      targetPosition: left
      type: custom
      width: 242
    viewport:
      x: -460.4059461836953
      y: -31.858172154173644
      zoom: 0.8705505632961246
  rag_pipeline_variables: []
`;

/**
 * 通过导入 RAG pipeline DSL（《提炼规则（父子）(1).pipeline》）为 device_mac 创建专属流水线知识库。
 * 成功返回新建的 dataset_id；接口不支持或失败时返回空字符串，调用方降级到普通建库。
 */
async function importPipelineDsl(mac: string): Promise<string> {
  // 生产环境无控制台 API 代理，跳过 pipeline DSL 导入，调用方降级普通建库
  if (!DIFY_CONSOLE_API_BASE) {
    console.warn('[Dataset] 生产环境不支持控制台 API，跳过 pipeline DSL 导入');
    return '';
  }
  // mac 地址含冒号，在 YAML 中需用单引号包裹；单引号本身用 '' 转义
  const safeMac = mac.replace(/'/g, "''");
  const dsl = USER_PIPELINE_DSL.replace("name: 提炼规则（父子）", `name: '${safeMac}'`);
  try {
    // Dify 1.13+ 控制台 API：POST /console/api/rag/pipelines/imports
    // Body: JSON {mode: "yaml-content", yaml_content: "<yaml string>"}
    // 认证由 webpack setupMiddlewares 代理层自动处理（自动登录、注入 cookie + X-CSRF-Token）
    const resp = await fetch(`${DIFY_CONSOLE_API_BASE}/rag/pipelines/imports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'yaml-content', yaml_content: dsl })
    });
    const respText = await resp.text().catch(() => '');
    console.log(`[Dataset] rag/pipelines/imports HTTP ${resp.status}:`, respText.slice(0, 600));
    if (!resp.ok) {
      console.warn(`[Dataset] pipeline DSL 导入失败 (${resp.status})，降级到普通建库`);
      return '';
    }
    let json: any = {};
    try { json = JSON.parse(respText); } catch (_) { }
    // 导入成功时 status=completed，dataset_id 是新建知识库的 ID
    const id: string = json.dataset_id || json.id || json.data?.id || '';
    const pipelineId: string = json.pipeline_id || '';
    if (!id) {
      console.warn('[Dataset] pipeline DSL 导入响应无 dataset_id，完整响应:', respText.slice(0, 400));
      return '';
    }
    console.log(`[Dataset] pipeline DSL 导入成功，dataset_id: ${id}，pipeline_id: ${pipelineId}，status: ${json.status}`);
    // 将 pipeline_id 缓存到 localStorage，上传文件时用于调用 published/run
    if (pipelineId) {
      window.localStorage.setItem(PIPELINE_ID_CACHE_PREFIX + mac, pipelineId);
      // 同时按 dataset_id 缓存，避免 mac 缓存与共享库 pipeline_id 冲突
      window.localStorage.setItem(PIPELINE_ID_CACHE_PREFIX + 'ds_' + id, pipelineId);
    }
    // 导入后 pipeline 处于草稿状态（is_published=false），必须发布才能接收文件
    if (pipelineId) {
      const publishResp = await fetch(`${DIFY_CONSOLE_API_BASE}/rag/pipelines/${pipelineId}/workflows/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const publishText = await publishResp.text().catch(() => '');
      if (publishResp.ok) {
        console.log(`[Dataset] pipeline 发布成功 (${pipelineId}):`, publishText.slice(0, 100));
      } else {
        console.warn(`[Dataset] pipeline 发布失败 (${publishResp.status})，知识库可能无法接收文件:`, publishText.slice(0, 200));
      }
    }
    return id;
  } catch (e) {
    console.warn('[Dataset] rag/pipelines/imports 异常:', e);
    return '';
  }
}

/** 获取当前用户的 device_mac（保留用于账号识别、日志与非知识库逻辑） */
async function getUserMac(): Promise<string> {
  let mac = window.localStorage.getItem("device_mac") || "";
  if (!mac) {
    try { mac = await getMacAddress(); } catch (_) {}
  }
  return mac || "default";
}

function normalizeDatasetOwnerId(value: string | null | undefined): string {
  return (value || "").trim();
}

/**
 * 固定私有知识库策略：始终使用名称「私有库」，不再按账号/设备标识拆分。
 */
function getDatasetOwnerCandidates(_primaryId: string): string[] {
  return [FIXED_PRIVATE_DATASET_NAME];
}

function cacheDatasetForOwners(ownerIds: string[], datasetId: string, isPipeline: boolean): void {
  for (const ownerId of ownerIds) {
    window.localStorage.setItem(DIFY_DATASET_CACHE_PREFIX + ownerId, datasetId);
    window.localStorage.setItem(PIPELINE_KB_FLAG_PREFIX + ownerId, isPipeline ? "1" : "0");
  }
}

function clearDatasetCacheForOwners(ownerIds: string[]): void {
  for (const ownerId of ownerIds) {
    window.localStorage.removeItem(DIFY_DATASET_CACHE_PREFIX + ownerId);
  }
}

/** 获取或创建用户专属知识库，返回 dataset_id */
async function getOrCreateUserDatasetId(mac: string): Promise<string> {
  const ownerIds = getDatasetOwnerCandidates(mac);
  const primaryOwnerId = FIXED_PRIVATE_DATASET_NAME;
  const cached = ownerIds
    .map((ownerId) => window.localStorage.getItem(DIFY_DATASET_CACHE_PREFIX + ownerId))
    .find(Boolean) || "";

  const authHeaders = buildDatasetHeaders();
  const jsonHeaders = buildDatasetHeaders(true);

  // 验证缓存 ID 并获取知识库详情（通过 runtime_mode 判断是否已是 pipeline 库）
  const needsUpgrade = window.localStorage.getItem(PIPELINE_DSL_NEEDS_UPGRADE_KEY) === "1";

  if (cached) {
    const dsResp = await fetch(`${DIFY_DATASET_API_BASE}/datasets/${cached}`, {
      headers: authHeaders
    }).catch(() => null);
    if (dsResp && dsResp.ok) {
      const dsData = await dsResp.json().catch(() => ({}));
      if (dsData.runtime_mode === 'rag_pipeline') {
        if (needsUpgrade) {
          // 用户已存在同名知识库时，按需求直接复用，不再因 DSL 版本变化重建新库
          console.log(`[Dataset] 检测到已存在用户知识库 ${cached}，跳过 DSL 重建，直接复用`);
          window.localStorage.removeItem(PIPELINE_DSL_NEEDS_UPGRADE_KEY);
        }
        // 已是 pipeline 知识库且无需升级，直接使用，顺手修正 flag
        cacheDatasetForOwners(ownerIds, cached, true);
        console.log(`[Dataset] 缓存 pipeline 知识库有效，ID: ${cached}`);
        return cached;
      }
      // 已有普通知识库时也直接复用，不再升级/重建，避免反复新建 DEV-MAC 知识库
      if (needsUpgrade) {
        console.log(`[Dataset] 检测到已存在普通用户知识库 ${cached}，跳过升级重建，直接复用`);
        window.localStorage.removeItem(PIPELINE_DSL_NEEDS_UPGRADE_KEY);
      }
      console.warn(`[Dataset] 继续使用已有普通库 ${cached}`);
      cacheDatasetForOwners(ownerIds, cached, false);
      return cached;
    }
    // 缓存失效，清除后重新查找
    console.warn(`[Dataset] 缓存 ID ${cached} 已失效，清除并重新查找`);
    clearDatasetCacheForOwners(ownerIds);
  }

  // 查找固定名称知识库（分页遍历，最多查 500 条）
  // 规则：始终复用名称为「私有库」的知识库，不再按账号/设备拆分新建。
  for (let page = 1; page <= 5; page++) {
    const listResp = await fetch(`${DIFY_DATASET_API_BASE}/datasets?page=${page}&limit=100`, { headers: jsonHeaders });
    if (!listResp.ok) {
      let detail = '';
      try {
        const errJson = await listResp.json();
        detail = errJson?.message || errJson?.error || '';
      } catch {
        detail = await listResp.text().catch(() => '');
      }
      if (listResp.status === 401) {
        throw new Error(
          `获取知识库列表失败: 401。请在 .env 配置 DIFY_DATASET_API_KEY（知识库 API Key，通常不是 app- 前缀）；` +
          `当前 app- 应用 Key 无法访问 /v1/datasets。${detail ? ` 详情: ${detail}` : ''}`
        );
      }
      throw new Error(`获取知识库列表失败: ${listResp.status}${detail ? ` - ${detail}` : ''}`);
    }
    const listData = await listResp.json();
    const items: any[] = listData.data || [];
    const existing = items.find((d: any) => ownerIds.includes(normalizeDatasetOwnerId(d.name)));
    if (existing) {
      const matchedOwnerIds = ownerIds;
      if (existing.runtime_mode === 'rag_pipeline') {
        if (needsUpgrade) {
          console.log(`[Dataset] 列表发现已有 pipeline 用户库 ${existing.id}，跳过 DSL 重建，直接复用`);
          window.localStorage.removeItem(PIPELINE_DSL_NEEDS_UPGRADE_KEY);
        }
        // 已是 pipeline 知识库且无需升级，直接使用
        cacheDatasetForOwners(matchedOwnerIds, existing.id, true);
        console.log(`[Dataset] 找到固定知识库「${primaryOwnerId}」已有 pipeline 知识库，ID: ${existing.id}`);
        return existing.id;
      }
      // 列表中已存在普通知识库时直接复用，不再升级/重建
      if (needsUpgrade) {
        console.log(`[Dataset] 列表发现已有普通用户库 ${existing.id}，跳过升级重建，直接复用`);
        window.localStorage.removeItem(PIPELINE_DSL_NEEDS_UPGRADE_KEY);
      }
      cacheDatasetForOwners(matchedOwnerIds, existing.id, false);
      console.log(`[Dataset] 找到固定知识库「${primaryOwnerId}」已有普通知识库，ID: ${existing.id}`);
      return existing.id;
    }
    if (items.length < 100) break; // 已是最后一页
  }

  // 不存在则新建 —— 优先通过 RAG pipeline DSL 导入，建立绑定流水线的知识库
  const pipelineId = await importPipelineDsl(primaryOwnerId);
  if (pipelineId) {
    cacheDatasetForOwners(ownerIds, pipelineId, true);
    console.log(`[Dataset] 已通过 pipeline DSL 导入建立固定知识库「${primaryOwnerId}」，ID: ${pipelineId}`);
    return pipelineId;
  }

  // 降级：pipeline 导入不支持时，创建普通知识库并走旧的复制分段流程
  const createResp = await fetch(`${DIFY_DATASET_API_BASE}/datasets`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({
      name: primaryOwnerId,
      permission: "only_me",
      ...USER_DATASET_TEMPLATE
    })
  });
  if (!createResp.ok) throw new Error(`创建知识库失败: ${createResp.status}`);
  const created = await createResp.json();
  cacheDatasetForOwners(ownerIds, created.id, false);
  console.log(`[Dataset] 已新建固定知识库「${primaryOwnerId}」（pipeline 导入不可用），ID: ${created.id}`);
  return created.id;
}

/** 上传文件到指定知识库，返回 { documentId, batch, uploadFileId } */
function uploadToDataset(datasetId: string, file: File, onProgress?: (p: number) => void, usePipelineMode = false): Promise<{ documentId: string; batch: string; uploadFileId: string }> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file, file.name);
    // create_by_file API 无论知识库类型都必须提供 process_rule
    // pipeline 库后续会立即删除此临时文档并调用 pipeline/run 触发流水线
    const uploadData: Record<string, unknown> = {
      indexing_technique: "high_quality",
      process_rule: { mode: "automatic" }
    };
    formData.append('data', JSON.stringify(uploadData));

    const xhr = new XMLHttpRequest();
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) onProgress((e.loaded / e.total) * 100);
    });
    xhr.addEventListener('load', () => {
      console.log('[Dataset Upload] 响应状态:', xhr.status, '内容:', xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const resp = JSON.parse(xhr.responseText);
          const docId = resp.document?.id || resp.id || "";
          const batch = resp.batch || "";
          // upload_file_id 用于后续 pipeline/run 调用
          const uploadFileId: string = resp.document?.data_source_info?.upload_file_id || "";
          if (docId) { resolve({ documentId: docId, batch, uploadFileId }); }
          else { reject(new Error(`上传响应缺少 document.id: ${xhr.responseText}`)); }
        } catch (_) { reject(new Error('解析响应失败')); }
      } else {
        let msg = `上传失败 (${xhr.status})`;
        try { msg = JSON.parse(xhr.responseText)?.message || msg; } catch (_) {}
        reject(new Error(msg));
      }
    });
    xhr.addEventListener('error', () => reject(new Error('网络连接错误')));
    xhr.open('POST', `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/document/create_by_file`);
    xhr.send(formData);
  });
}

/**
 * 通过 Console API 上传文件到知识库，与 Dify UI 手动上传路径完全相同：
 *   1. POST /files/upload                       → 获取 upload_file_id
 *   2. GET  /datasets/{id}                      → 读取实际 chunk_structure（作为 doc_form）
 *   3. POST /datasets/{id}/documents (JSON)     → Dify 内部对 rag_pipeline 库自动触发完整 workflow
 *
 * 返回 { documentId, batch, preRunDocIds }，调用方可用 preRunDocIds 扫描新增文档。
 */
async function consoleUploadToDataset(
  datasetId: string,
  file: File,
  mac: string,
  onProgress?: (p: number) => void
): Promise<{ documentId: string; batch: string; preRunDocIds: Set<string> }> {
  // 步骤 1：上传文件到 Dify 文件存储（Console API /files/upload）
  const uploadFileId: string = await new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file, file.name);
    formData.append('source', 'datasets');
    const xhr = new XMLHttpRequest();
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) onProgress((e.loaded / e.total) * 30);
    });
    xhr.addEventListener('load', () => {
      console.log('[ConsoleUpload /files/upload] HTTP', xhr.status, xhr.responseText.slice(0, 300));
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const resp = JSON.parse(xhr.responseText);
          const fid: string = resp.id || '';
          if (fid) resolve(fid);
          else reject(new Error(`/files/upload 响应缺少 id: ${xhr.responseText.slice(0, 200)}`));
        } catch (_) { reject(new Error('解析 /files/upload 响应失败')); }
      } else {
        let msg = `文件上传失败 (${xhr.status})`;
        try { msg = JSON.parse(xhr.responseText)?.message || msg; } catch (_) {}
        reject(new Error(msg));
      }
    });
    xhr.addEventListener('error', () => reject(new Error('文件上传网络错误')));
    xhr.open('POST', `${DIFY_CONSOLE_API_BASE}/files/upload`);
    xhr.send(formData);
  });
  console.log('[ConsoleUpload] uploadFileId:', uploadFileId);
  if (onProgress) onProgress(35);

  // 步骤 2：获取知识库对应的 pipeline_id（优先缓存，否则从 Console API 读取）
  const pipelineId = await getPipelineId(datasetId, mac);
  if (!pipelineId) {
    throw new Error(`未找到 dataset ${datasetId} 的 pipeline_id，无法触发工作流`);
  }
  console.log('[ConsoleUpload] pipelineId:', pipelineId);
  if (onProgress) onProgress(40);

  // 步骤 3：记录上传前已有文档 ID，用于事后识别 pipeline 新建的文档
  const preRunDocIds = new Set<string>();
  try {
    const listResp = await fetch(
      `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/documents?page=1&limit=100`,
      { headers: buildDatasetHeaders() }
    );
    if (listResp.ok) {
      const listJson = await listResp.json();
      for (const d of (listJson.data || [])) preRunDocIds.add(d.id);
    }
  } catch (_) {}
  console.log('[ConsoleUpload] pre-run doc count:', preRunDocIds.size);
  if (onProgress) onProgress(45);

  // 步骤 4：通过 Console API 触发 published/run（blocking 模式）
  // 这是与 Dify UI 手动上传完全相同的路径，会执行 DSL 中所有 LLM 节点（输出中文 QA）
  const fileExt = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  const runPayload = {
    inputs: {},
    datasource_type: 'local_file',
    datasource_info_list: [{
      // datasource_node.py 读取的是 related_id（非 upload_file_id），必须用正确字段名
      related_id: uploadFileId,
      name: file.name,
      size: file.size,
      extension: fileExt,
      mime_type: file.type || 'application/octet-stream'
    }],
    start_node_id: '1772717839453',
    response_mode: 'blocking'
  };
  const runResp = await fetch(
    `${DIFY_CONSOLE_API_BASE}/rag/pipelines/${pipelineId}/workflows/published/run`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(runPayload)
    }
  );
  const runText = await runResp.text();
  console.log('[ConsoleUpload published/run] HTTP', runResp.status, runText.slice(0, 600));
  if (!runResp.ok) {
    let msg = `触发 pipeline 工作流失败 (${runResp.status})`;
    try { msg = JSON.parse(runText)?.message || msg; } catch (_) {}
    const err: any = new Error(msg);
    err.details = runText.slice(0, 1200);
    throw err;
  }
  if (onProgress) onProgress(80);

  // 尝试从 published/run 响应中直接获取文档信息
  let docId = '';
  let batch = '';
  try {
    const runJson = JSON.parse(runText);
    docId = runJson.documents?.[0]?.id || runJson.data?.documents?.[0]?.id || '';
    batch = runJson.documents?.[0]?.batch || runJson.data?.documents?.[0]?.batch || runJson.batch || '';
    if (docId) console.log('[ConsoleUpload] 从响应获取文档 id:', docId, 'batch:', batch);
  } catch (_) {}

  // 步骤 5：若响应中无文档 ID，轮询文档列表直到找到新增文档（知识库索引节点异步写入）
  if (!docId) {
    console.log('[ConsoleUpload] 响应未含文档 id，轮询文档列表...');
    for (let i = 0; i < 24; i++) {
      await new Promise(r => setTimeout(r, 5000));
      try {
        const listResp = await fetch(
          `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/documents?page=1&limit=100`,
          { headers: buildDatasetHeaders() }
        );
        if (listResp.ok) {
          const listJson = await listResp.json();
          const docs: any[] = listJson.data || [];
          const newDoc = docs.find((d: any) => !preRunDocIds.has(d.id));
          if (newDoc) {
            docId = newDoc.id;
            batch = newDoc.batch || '';
            console.log(`[ConsoleUpload] 找到新文档: id=${docId}, batch=${batch}`);
            break;
          }
        }
      } catch (_) {}
    }
  }

  if (!docId) throw new Error('pipeline 工作流执行后未找到新建文档，请稍后重试');
  if (onProgress) onProgress(100);
  return { documentId: docId, batch, preRunDocIds };
}

function isDifyExtractorPreviewError(err: any): boolean {
  const msg = String(err?.message || err || '').toLowerCase();
  const details = String(err?.details || err?.raw || '').toLowerCase();
  const combined = `${msg}\n${details}`;
  return (
    combined.includes('an error occurred in the langgenius/dify_extractor') ||
    combined.includes('langgenius/dify_extractor') ||
    combined.includes('dify_extractor') ||
    combined.includes('file-preview') ||
    combined.includes('/file-preview?') ||
    combined.includes('api:5001/files/') ||
    (combined.includes('httpstatuserror') && combined.includes('500')) ||
    (combined.includes('internal server error') && combined.includes('500'))
  );
}

async function uploadToDatasetWithRetry(
  datasetId: string,
  file: File,
  onProgress?: (p: number) => void,
  maxAttempts = 3
): Promise<{ documentId: string; batch: string; uploadFileId: string }> {
  let lastError: any = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      if (attempt > 1) {
        console.warn(`[UploadRetry] 第 ${attempt}/${maxAttempts} 次重试直传到 dataset=${datasetId}`);
      }
      return await uploadToDataset(datasetId, file, onProgress);
    } catch (e) {
      lastError = e;
      const retriable = isDifyExtractorPreviewError(e) || /500|502|503|timeout|network/i.test(String(e?.message || e || ''));
      if (!retriable || attempt >= maxAttempts) break;
      await new Promise(r => setTimeout(r, 1200 * attempt));
    }
  }
  throw lastError || new Error('上传失败');
}

/**
 * 等待 pipeline 工作流写入分段，最多等 maxMinutes 分钟。
 * published/run (blocking) 返回后 knowledge-index 节点的分段写入是异步 Celery 任务，需要轮询。
 * 策略：先访问 primaryDocId，无分段时扫描 preRunDocIds 之外的所有新建文档。
 */
async function waitForPipelineSegments(
  datasetId: string,
  primaryDocId: string,
  preRunDocIds: Set<string>,
  onProgress?: (msg: string) => void,
  maxMinutes = 4
): Promise<{ docId: string; segments: Array<{ content: string; answer: string; keywords: string[] }> }> {
  const MAX_ATTEMPTS = maxMinutes * 6; // 每 10s 一次
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    // 第一次延迟 5s（等待 Celery 任务启动），律后每 10s
    await new Promise(r => setTimeout(r, i === 0 ? 5000 : 10000));
    const elapsed = i === 0 ? 5 : i * 10 + 5;
    if (onProgress) onProgress(`流水线提炼中… (${elapsed}s)`);

    // 1. 检查主文档
    try {
      const segs = await fetchDocumentSegments(datasetId, primaryDocId);
      if (segs.length > 0) {
        console.log(`[WaitPipeSegs] primaryDoc 有 ${segs.length} 段（第 ${i + 1} 次轮询）`);
        return { docId: primaryDocId, segments: segs };
      }
    } catch (_) {}

    // 2. 扫描新增文档（knowledge-index 节点可能创建不同文档）
    try {
      const listResp = await fetch(
        `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/documents?page=1&limit=100`,
        { headers: buildDatasetHeaders() }
      );
      if (listResp.ok) {
        const docs: any[] = (await listResp.json()).data || [];
        for (const d of docs) {
          if (d.id === primaryDocId || preRunDocIds.has(d.id)) continue;
          const segs = await fetchDocumentSegments(datasetId, d.id).catch(() => []);
          if (segs.length > 0) {
            console.log(`[WaitPipeSegs] 新文档 ${d.id} 有 ${segs.length} 段（第 ${i + 1} 次轮询）`);
            return { docId: d.id, segments: segs };
          }
        }
      }
    } catch (_) {}

    console.log(`[WaitPipeSegs] 第 ${i + 1}/${MAX_ATTEMPTS} 次：暂无分段`);
  }
  console.warn(`[WaitPipeSegs] 超时 ${maxMinutes} 分钟未找到分段`);
  return { docId: primaryDocId, segments: [] };
}

/**
 * 从服务器查询指定知识库对应的 pipeline_id
 * 优先级：dataset 专用缓存 > mac 缓存（向后兼容） > Console API 实时查询
 */
async function getPipelineId(datasetId: string, mac: string): Promise<string> {
  // 1. 优先查 dataset 专用缓存（最精确，不会错把用户库 pipeline_id 用于共享库）
  const dsKey = PIPELINE_ID_CACHE_PREFIX + 'ds_' + datasetId;
  const dsCached = window.localStorage.getItem(dsKey);
  if (dsCached) return dsCached;
  // 2. 向后兼容：查 mac 缓存（由 importPipelineDsl 写入，仅对用户私有库有效）
  const macCached = window.localStorage.getItem(PIPELINE_ID_CACHE_PREFIX + mac);
  if (macCached) {
    // 同时写入 dataset 专用缓存，下次跳过 API 调用
    window.localStorage.setItem(dsKey, macCached);
    return macCached;
  }
  // 3. 从 Console API dataset 详情实时读取 pipeline_id
  try {
    const resp = await fetch(`${DIFY_CONSOLE_API_BASE}/datasets/${datasetId}`);
    if (resp.ok) {
      const json = await resp.json();
      const pid: string = json.pipeline_id || '';
      if (pid) {
        window.localStorage.setItem(dsKey, pid);
        return pid;
      }
    }
  } catch (_) {}
  return '';
}

/**
 * 触发流水线处理：向 /pipeline/run 提交已上传的文件，返回 pipeline 文档 ID。
 * 要求先用 create_by_file 获取 uploadFileId，再传入此函数。
 */
async function triggerPipelineRun(
  pipeDatasetId: string,
  uploadFileInfo: { upload_file_id: string; name: string; size: number; extension: string; mime_type: string }
): Promise<string> {
  const resp = await fetch(
    `${DIFY_DATASET_API_BASE}/datasets/${pipeDatasetId}/pipeline/run`,
    {
      method: "POST",
      headers: {
        ...buildDatasetHeaders(true)
      },
      body: JSON.stringify({
        inputs: {},
        datasource_type: "local_file",
        datasource_info_list: [uploadFileInfo],
        start_node_id: "",
        is_published: true,
        response_mode: "blocking"
      })
    }
  );
  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`pipeline/run 失败 (${resp.status}): ${t}`);
  }
  const json = await resp.json();
  const pipeDocId: string = json.documents?.[0]?.id || "";
  if (!pipeDocId) throw new Error(`pipeline/run 响应中未找到文档 ID: ${JSON.stringify(json)}`);
  console.log(`[PipelineRun] 已触发，新文档 ID: ${pipeDocId}`);
  return pipeDocId;
}

/**
 * 轮询流水线文档状态（通过列举文档列表找目标 docId）。
 * pipeline/run 创建的文档不能用 batch 接口轮询，必须查列表。
 */
async function waitForPipelineDoc(
  pipeDatasetId: string,
  pipeDocId: string,
  onProgress?: (msg: string) => void
): Promise<void> {
  const maxTries = 60; // 最多 5 分钟
  for (let i = 0; i < maxTries; i++) {
    await new Promise(r => setTimeout(r, 5000));
    try {
      const resp = await fetch(
        `${DIFY_DATASET_API_BASE}/datasets/${pipeDatasetId}/documents?page=1&limit=50`,
        { headers: buildDatasetHeaders() }
      );
      if (!resp.ok) { console.warn(`[PipelineDoc] 轮询返回 ${resp.status}，继续等待`); continue; }
      const json = await resp.json();
      const docs: any[] = json.data || [];
      const doc = docs.find((d: any) => d.id === pipeDocId);
      const status: string = doc?.indexing_status || "unknown";
      console.log(`[PipelineDoc] 第 ${i + 1} 次轮询，文档状态: ${status}`);
      if (onProgress) onProgress(`流水线提炼中… (${status})`);
      if (status === "completed" || status === "error") {
        if (status === "error") console.warn(`[PipelineDoc] 文档处理出错，尝试读取已有分段`);
        return;
      }
    } catch (_) { /* 网络抖动，继续 */ }
  }
  console.warn('[PipelineDoc] 轮询超时，尝试读取已生成的分段');
}

/** 轮询索引状态，直到 completed/error 或超时 5 分钟。遇到 error 不抛出，由调用方决定是否继续。 */
async function waitForIndexing(
  datasetId: string,
  batch: string,
  onProgress?: (pct: number) => void
): Promise<void> {
  const maxTries = 60;
  for (let i = 0; i < maxTries; i++) {
    await new Promise(r => setTimeout(r, 5000));
    try {
      const resp = await fetch(
        `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/documents/${batch}/indexing-status`,
        { headers: buildDatasetHeaders() }
      );
      if (!resp.ok) {
        console.warn(`[Dataset] 轮询状态返回 ${resp.status}，继续等待...`);
        continue;
      }
      const data = await resp.json();
      const docs: any[] = data.data || [];
      console.log(`[Dataset] 第 ${i+1} 次轮询 索引状态:`,
        docs.map((d: any) => `${d.indexing_status}(${d.completed_segments}/${d.total_segments})`));
      if (docs.length === 0) continue;
      const doc = docs[0];
      if (onProgress && doc.total_segments > 0) {
        onProgress(Math.round((doc.completed_segments / doc.total_segments) * 100));
      }
      const allDone = docs.every((d: any) =>
        d.indexing_status === 'completed' || d.indexing_status === 'error'
      );
      if (allDone) {
        // error 不抛出，记录日志即可，调用方自行判断是否有分段可用
        if (docs.some((d: any) => d.indexing_status === 'error')) {
          console.warn('[Dataset] 流水线工等完成但部分状态为 error，尝试读取已有分段');
        }
        return;
      }
    } catch (_) {
      /* 网络临时错误，继续轮询 */
    }
  }
  console.warn('[Dataset] 轮询超时，尝试读取已生成的分段');
}

/** 读取指定文档的所有分段，完整保留 content / answer / keywords */
async function fetchDocumentSegments(
  datasetId: string,
  documentId: string
): Promise<Array<{ content: string; answer: string; keywords: string[] }>> {
  const allSegments: Array<{ content: string; answer: string; keywords: string[] }> = [];
  let page = 1;
  while (true) {
    const resp = await fetch(
      `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/documents/${documentId}/segments?page=${page}&limit=100`,
      { headers: buildDatasetHeaders(true) }
    );
    if (!resp.ok) throw new Error(`读取分段失败 (${resp.status})`);
    const json = await resp.json();
    const segments: any[] = json.data || [];
    for (const s of segments) {
      allSegments.push({
        content: s.content || "",
        answer: s.answer || "",
        keywords: Array.isArray(s.keywords) ? s.keywords : []
      });
    }
    if (segments.length < 100) break;
    page++;
  }
  return allSegments;
}

/**
 * 将 QA 分段直接写入用户专属知识库，保留独立的 content（问）+ answer（答）字段。
 * 流程：create_by_text 建文档 → 轮询等待 completed → 批量 POST 分段
 */
async function writeQASegmentsToDataset(
  datasetId: string,
  name: string,
  segments: Array<{ content: string; answer: string; keywords: string[] }>
): Promise<void> {
  const authHeader = buildDatasetHeaders();
  const jsonHeaders = buildDatasetHeaders(true);

  // 判断是否为 QA 模式（至少一条分段有非空 answer）
  const isQAMode = segments.some(s => s.answer && s.answer.trim().length > 0);
  console.log(`[WriteQA] 模式: ${isQAMode ? "qa_model" : "通用"}`);

  // 步骤 A：创建文档，拿到 docId 和 batch
  const createBody: Record<string, unknown> = {
    name,
    text: " ",
    indexing_technique: "high_quality",
    process_rule: { mode: "automatic" }
  };
  if (isQAMode) createBody.doc_form = "qa_model";

  const createResp = await fetch(
    `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/document/create_by_text`,
    {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify(createBody)
    }
  );
  if (!createResp.ok) {
    const t = await createResp.text();
    throw new Error(`创建文档失败 (${createResp.status}): ${t}`);
  }
  const createJson = await createResp.json();
  const docId: string = createJson.document?.id || "";
  const docBatch: string = createJson.batch || "";
  if (!docId) throw new Error(`未获取到文档 ID，响应: ${JSON.stringify(createJson)}`);
  console.log(`[WriteQA] 文档创建成功 docId=${docId} batch=${docBatch}`);

  // 步骤 B：轮询等待文档索引完成（每 3 秒一次，最多 90 秒）
  const pollPath = `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/documents/${docBatch}/indexing-status`;
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 3000));
    try {
      const sr = await fetch(pollPath, { headers: authHeader });
      if (!sr.ok) { console.warn(`[WriteQA] 轮询返回 ${sr.status}，继续等待`); continue; }
      const sj = await sr.json();
      const status: string = (sj.data as any[])?.[0]?.indexing_status || "";
      console.log(`[WriteQA] 文档状态 (${i + 1}/30): ${status}`);
      if (status === "completed" || status === "error") break;
    } catch (_) { /* 网络抖动，继续轮询 */ }
  }

  // 步骤 C：批量写入分段（QA 模式保留 answer，通用模式只写 content + keywords）
  const BATCH_SIZE = 20;
  for (let i = 0; i < segments.length; i += BATCH_SIZE) {
    const chunk = segments.slice(i, i + BATCH_SIZE).map(s => {
      const seg: Record<string, unknown> = {
        content: s.content,
        keywords: s.keywords
      };
      if (isQAMode) seg.answer = s.answer;
      return seg;
    });
    const sgResp = await fetch(
      `${DIFY_DATASET_API_BASE}/datasets/${datasetId}/documents/${docId}/segments`,
      { method: "POST", headers: jsonHeaders, body: JSON.stringify({ segments: chunk }) }
    );
    if (!sgResp.ok) {
      const t = await sgResp.text();
      throw new Error(`写入第 ${i + 1} 批分段失败 (${sgResp.status}): ${t}`);
    }
    console.log(`[WriteQA] 已写入第 ${i + 1}~${Math.min(i + BATCH_SIZE, segments.length)} 段 ✓`);
  }
  console.log(`[WriteQA] 全部 ${segments.length} 个 QA 分段写入完成`);
}

async function handleFileUpload(file: File) {
  const uploadStatus = document.getElementById("upload-status");
  const progressContainer = document.getElementById("upload-progress-container");
  if (!uploadStatus || !progressContainer) return;

  if (isPrivateUploadInProgress) {
    showUploadStatus('私有库上传进行中，请等待当前任务完成后再试', 'loading');
    return;
  }

  isPrivateUploadInProgress = true;
  updateUploadButtonState();

  // 限制上传到私有库时只允许 Word 格式（含旧版 .doc 和现代 .docx）
  const allowedExtensions = ['.doc', '.docx'];
  if (!allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext))) {
    showUploadStatus('不支持的文件类型，上传仅支持 Word 格式（.doc, .docx）', 'error');
    progressContainer.style.display = 'none';
    isPrivateUploadInProgress = false;
    updateUploadButtonState();
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    showUploadStatus('文件超过 50MB 限制', 'error');
    progressContainer.style.display = 'none';
    isPrivateUploadInProgress = false;
    updateUploadButtonState();
    return;
  }

  progressContainer.style.display = 'block';
  resetProgressBar();

  let userDatasetId = "";
  try {
    // 步骤 1：获取用户 MAC & 确保用户专属知识库存在
    showUploadStatus('正在准备用户知识库…', 'loading');
    updateProgressBar(5);
    const mac = await getUserMac();
    console.log(`[Upload] Step1: mac=${mac}`);
    userDatasetId = await getOrCreateUserDatasetId(mac);
    console.log(`[Upload] Step1: userDatasetId=${userDatasetId}`);
    updateProgressBar(10);

    // ===== 用户库为流水线知识库：通过 Console API 上传（与 Dify UI 手动上传同路径，能正确触发 pipeline LLM 节点）=====
    const isPipelineKB = window.localStorage.getItem(PIPELINE_KB_FLAG_PREFIX + FIXED_PRIVATE_DATASET_NAME) === "1";
    if (isPipelineKB) {
      showUploadStatus(`上传文件：${file.name}…`, 'loading');
      let pipeDocId: string, pipeBatch: string;
      let pipePreRunIds = new Set<string>();
      if (DIFY_CONSOLE_API_BASE) {
        // Console API 上传：与 Dify UI 手动上传路径完全相同，自动触发完整 pipeline workflow
        try {
          ({ documentId: pipeDocId, batch: pipeBatch, preRunDocIds: pipePreRunIds } = await consoleUploadToDataset(userDatasetId, file, mac, (p) => {
            updateProgressBar(10 + p * 0.2);
          }));
          console.log(`[Upload⚡] Console上传完成，pipeDocId=${pipeDocId}, batch=${pipeBatch}`);
        } catch (e) {
          if (!isDifyExtractorPreviewError(e)) throw e;
          console.warn('[Upload⚡] dify_extractor 预览失败，自动降级为 Dataset 直传:', e);
          showUploadStatus('提取插件异常，已自动切换为直传模式继续上传…', 'loading');
          ({ documentId: pipeDocId, batch: pipeBatch } = await uploadToDatasetWithRetry(userDatasetId, file, (p) => {
            updateProgressBar(10 + p * 0.2);
          }, 3));
          pipePreRunIds = new Set<string>();
          console.log(`[Upload⚡] 降级直传完成，pipeDocId=${pipeDocId}, batch=${pipeBatch}`);
        }
      } else {
        // 生产兜底：Dataset API 上传（无 Console API 时使用）
        ({ documentId: pipeDocId, batch: pipeBatch } = await uploadToDataset(userDatasetId, file, (p) => {
          updateProgressBar(10 + p * 0.2);
        }));
        console.log(`[Upload⚡] Dataset上传完成，pipeDocId=${pipeDocId}, batch=${pipeBatch}`);
      }
      updateProgressBar(30);

      // published/run (blocking) 返回后，knowledge-index 分段写入仍可能是异步的。
      // 因此不能像旧逻辑那样看到 doc 状态变化就单次读取分段，否则会误判“未生成分段”。
      showUploadStatus('等待流水线提炼结果…', 'loading');
      const { docId: finalPipeDocId, segments: pipeSegs } = await waitForPipelineSegments(
        userDatasetId,
        pipeDocId,
        pipePreRunIds,
        (msg) => {
          updateProgressBar(35 + Math.min((parseInt(msg.match(/\d+/)?.[0] || '0') / 240) * 60, 60));
          showUploadStatus(msg, 'loading');
        }
      );
      console.log(`[Upload⚡] pipeline 分段数量: ${pipeSegs.length}，文档: ${finalPipeDocId}，首段预览:`,
        pipeSegs.slice(0, 2).map(s => s.content.slice(0, 60)));
      updateProgressBar(100);

      if (pipeSegs.length === 0) {
        console.warn('[Upload⚡] 4分钟内未生成分段，自动降级为原文件直传');
        showUploadStatus('流水线暂未产出分段，自动切换为原文件直传…', 'loading');
        const { batch: rawBatch } = await uploadToDatasetWithRetry(userDatasetId, file, (p) => {
          updateProgressBar(35 + p * 0.55);
        }, 3);
        await waitForIndexing(userDatasetId, rawBatch, (pct) => {
          updateProgressBar(70 + pct * 0.3);
        });
        updateProgressBar(100);
        showUploadStatus(`✅ 已存入固定知识库「${FIXED_PRIVATE_DATASET_NAME}」：${file.name}（流水线超时，已自动原文件直传）`, 'success');
      } else {
        showUploadStatus(`✅ 已通过流水线存入固定知识库「${FIXED_PRIVATE_DATASET_NAME}」：${file.name}（${pipeSegs.length} 个分段）`, 'success');
        setTimeout(() => {
          if (uploadStatus) {
            uploadStatus.style.display = 'none';
            progressContainer.style.display = 'none';
            resetProgressBar();
          }
        }, 6000);
      }
      return; // 流水线库流程结束
    }

    // ===== 用户库为普通知识库：上传到共享流水线库（Console API），等待处理后复制分段 =====
    // 步骤 2：上传文件至流水线库，Console API 自动触发完整 pipeline workflow
    showUploadStatus(`上传文件：${file.name}…`, 'loading');
    let pipelineDocId: string, pipelineBatch: string;
    let pipelinePreRunIds = new Set<string>();
    if (DIFY_CONSOLE_API_BASE) {
      try {
        ({ documentId: pipelineDocId, batch: pipelineBatch, preRunDocIds: pipelinePreRunIds } = await consoleUploadToDataset(PIPELINE_DATASET_ID, file, mac, (p) => {
          updateProgressBar(10 + p * 0.2);
        }));
      } catch (e) {
        if (!isDifyExtractorPreviewError(e)) throw e;
        console.warn('[Upload] dify_extractor 预览失败，自动降级为共享库直传:', e);
        showUploadStatus('提取插件异常，已自动切换为直传模式继续上传…', 'loading');
        ({ documentId: pipelineDocId, batch: pipelineBatch } = await uploadToDatasetWithRetry(PIPELINE_DATASET_ID, file, (p) => {
          updateProgressBar(10 + p * 0.2);
        }, 3));
        pipelinePreRunIds = new Set<string>();
      }
    } else {
      ({ documentId: pipelineDocId, batch: pipelineBatch } = await uploadToDataset(PIPELINE_DATASET_ID, file, (p) => {
        updateProgressBar(10 + p * 0.2);
      }));
    }
    console.log(`[Upload] Step2: pipelineDocId=${pipelineDocId}, pipelineBatch=${pipelineBatch}`);
    updateProgressBar(30);

    // 步骤 3：等待 pipeline 分段写入（轮询，同时扫描新增文档）
    showUploadStatus('等待流水线提炼结果…', 'loading');
    const { docId: finalPipelineDocId, segments } = await waitForPipelineSegments(
      PIPELINE_DATASET_ID, pipelineDocId, pipelinePreRunIds,
      (msg) => { updateProgressBar(35 + Math.min((parseInt(msg.match(/\d+/)?.[0] || '0') / 240) * 35, 35)); showUploadStatus(msg, 'loading'); }
    );
    console.log(`[Upload] Step3: 读到 ${segments.length} 个分段，文档: ${finalPipelineDocId}`);
    const pipelineDocIdUsed = finalPipelineDocId;
    updateProgressBar(70);

    // 步骤 4：分段已通过 waitForPipelineSegments 获取
    showUploadStatus('读取提炼结果…', 'loading');
    console.log(`[Upload] Step4: 共 ${segments.length} 个分段（文档: ${pipelineDocIdUsed}）`);
    updateProgressBar(80);

    // 步骤 5：写入用户库（有分段则用 QA 拼接文件，否则直接上传原文件兑底）
    showUploadStatus(`写入固定知识库「${FIXED_PRIVATE_DATASET_NAME}」（dataset: ${userDatasetId}）…`, 'loading');
    let note = '';
    if (segments.length > 0) {
      await writeQASegmentsToDataset(userDatasetId, file.name, segments);
      note = `${segments.length} 个 QA 分段`;
      console.log(`[Upload] Step5: 已写入 ${segments.length} 个 QA 分段到用户库`);
    } else {
      // 流水线分段为空，直接上传原文件到用户库
      console.warn('[Upload] Step5: 流水线分段为空，回退到直接上传原文件');
      showUploadStatus(`流水线未出分段，直接上传原文件到用户库…`, 'loading');
      const { batch: rawBatch } = await uploadToDatasetWithRetry(userDatasetId, file, undefined, 3);
      await waitForIndexing(userDatasetId, rawBatch);
      note = '原文件直传';
      console.log('[Upload] Step5兑底: 原文件已写入用户库');
    }
    updateProgressBar(95);

    // 步骤 6：清理流水线临时文档
    fetch(`${DIFY_DATASET_API_BASE}/datasets/${PIPELINE_DATASET_ID}/documents/${pipelineDocId}`, {
      method: 'DELETE',
      headers: buildDatasetHeaders()
    }).catch(() => {});
    updateProgressBar(100);

    showUploadStatus(`✅ 已存入固定知识库「${FIXED_PRIVATE_DATASET_NAME}」：${file.name}（${note}）`, 'success');
    setTimeout(() => {
      if (uploadStatus) {
        uploadStatus.style.display = 'none';
        progressContainer.style.display = 'none';
        resetProgressBar();
      }
    }, 6000);
  } catch (error: any) {
    console.error('上传私有库失败:', error);
    // 最终兜底：若命中 dify_extractor/file-preview 500，自动尝试一次“原文件直传用户库”
    if (userDatasetId && isDifyExtractorPreviewError(error)) {
      try {
        showUploadStatus('提取插件异常，正在执行紧急直传兜底…', 'loading');
        updateProgressBar(60);
        const { batch: emergencyBatch } = await uploadToDatasetWithRetry(userDatasetId, file, (p) => {
          updateProgressBar(60 + p * 0.35);
        }, 3);
        await waitForIndexing(userDatasetId, emergencyBatch, (pct) => {
          updateProgressBar(90 + pct * 0.1);
        });
        updateProgressBar(100);
        showUploadStatus(`✅ 已存入固定知识库「${FIXED_PRIVATE_DATASET_NAME}」：${file.name}（extractor 异常，已紧急直传）`, 'success');
      } catch (fallbackErr: any) {
        console.error('紧急直传兜底失败:', fallbackErr);
        showUploadStatus(`❌ 上传失败：${fallbackErr?.message || error?.message || '未知错误'}`, 'error');
        progressContainer.style.display = 'none';
      }
    } else {
      showUploadStatus(`❌ 上传失败：${error?.message || '未知错误'}`, 'error');
      progressContainer.style.display = 'none';
    }
  } finally {
    isPrivateUploadInProgress = false;
    updateUploadButtonState();
  }
}

function resetProgressBar() {
  const progressFill = document.getElementById("upload-progress-fill");
  const progressPercent = document.getElementById("upload-percent");
  if (progressFill) progressFill.style.width = '0%';
  if (progressPercent) progressPercent.textContent = '0%';
}

function updateProgressBar(percent: number) {
  const progressFill = document.getElementById("upload-progress-fill");
  const progressPercent = document.getElementById("upload-percent");
  percent = Math.min(100, Math.max(0, percent));
  if (progressFill) progressFill.style.width = `${percent}%`;
  if (progressPercent) progressPercent.textContent = `${Math.round(percent)}%`;
}

function uploadFileWithProgress(file: File, headers: Record<string, string>): Promise<any> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percent = (e.loaded / e.total) * 100;
        updateProgressBar(percent);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve(data);
        } catch (e) {
          reject(new Error('Failed to parse response'));
        }
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Network error during upload'));
    });

    const token = getAuthToken();
    xhr.open('POST', `${API_BASE_URL}/api/proofread/upload`);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.send(formData);
  });
}

function showUploadStatus(message: string, type: 'success' | 'error' | 'loading') {
  const uploadStatus = document.getElementById("upload-status");
  if (!uploadStatus) return;

  uploadStatus.textContent = message;
  uploadStatus.className = type;
  uploadStatus.style.display = 'block';
}

function setupUploadHandlers() {
  const uploadBtn = document.getElementById("upload-btn") as HTMLButtonElement | null;
  const fileInput = document.getElementById("file-input") as HTMLInputElement | null;

  if (!uploadBtn || !fileInput) return;

  updateUploadButtonState();

  // 点击上传按钮打开文件选择框
  uploadBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (isPrivateUploadInProgress) {
      showUploadStatus('私有库上传进行中，请等待当前任务完成后再试', 'loading');
      return;
    }
    fileInput.click();
  });

  // 文件选择处理
  fileInput.addEventListener('change', (e) => {
    if (isPrivateUploadInProgress) {
      showUploadStatus('私有库上传进行中，请勿重复上传', 'loading');
      (e.target as HTMLInputElement).value = '';
      return;
    }
    const files = (e.target as HTMLInputElement).files;
    if (files && files.length > 0) {
      handleFileUpload(files[0]);
      // 清空输入，以便重新选择同一文件
      (e.target as HTMLInputElement).value = '';
    }
  });
}

async function handleLoginSuccess(userId: string, tokenBalance: number) {
  console.log('=== handleLoginSuccess 调用 - 不应该自动审校 ===');
  window.localStorage.setItem("proofread_logged_in", "1");
  
  // 保存 Token 余额到 localStorage
  window.localStorage.setItem("proofread_token_balance", tokenBalance.toString());
  const resultDiv = document.getElementById("workflow-result");
  if (resultDiv) {
    resultDiv.textContent = `✅ 登录成功！`;
  }
  
  const accountForm = document.getElementById("account-form") as HTMLElement | null;
  const mainPage = document.getElementById("main-page") as HTMLElement | null;
  const loadingView = document.getElementById("loading-view") as HTMLElement | null;
  if (accountForm) accountForm.style.display = "none";
  if (mainPage) mainPage.style.display = "block";
  if (loadingView) loadingView.style.display = "none";
  
  // 使用统一头部刷新逻辑，从数据库重新拉取余额
  initMainPageHeader();
  
  // 绑定任务窗格交互（错误和建议点击）
  setupErrorClickHandlers();
  setupSuggestionClickHandlers();
  
  // 绑定全文审校按钮事件
  const proofreadeBtn = document.getElementById("proofread-btn") as HTMLButtonElement | null;
  if (proofreadeBtn) {
    proofreadeBtn.onclick = async () => {
      await triggerFullScanFromUi();
    };
    console.log('✅ 全文审校按钮事件已绑定');
  } else {
    console.warn('⚠️ 未找到全文审校按钮元素 #proofread-btn');
  }
}
// 退出登录
function handleLogout() {
  try {
    console.log('handleLogout被调用');
    
    // 检查是否有审校正在进行
    if (isProofreadingInProgress) {
      console.warn('审校进行中退出登录，Token已扣除');
      // 标记审校已中断
      isProofreadingInProgress = false;
      updateCheckSelectionButtonState();
      updateFullScanButtonState();
      
      const statusEl = document.getElementById("workflow-result");
      if (statusEl) {
        statusEl.innerHTML = `<span style="color:#faad14;">⚠️ 审校已中断（Token已扣除）</span>`;
      }
    }
    
    // 直接执行退出，不使用confirm（confirm在Office WebView中可能不工作）
    console.log('开始退出登录...');
    
    // 清除认证信息和登录状态
    clearAuthToken();
    window.localStorage.removeItem("proofread_logged_in");
    
    // 直接返回主页面（无登录界面）
    const mainPage = document.getElementById("main-page") as HTMLElement | null;
    const loadingView = document.getElementById("loading-view") as HTMLElement | null;
    
    if (mainPage) {
      mainPage.style.display = "block";
      console.log('主页面已显示');
    }
    
    if (loadingView) {
      loadingView.style.display = "none";
    }
    
    // 清空登录表单
    const phoneInput = document.getElementById("login-phone") as HTMLInputElement | null;
    const pwdInput = document.getElementById("login-password") as HTMLInputElement | null;
    const errorDiv = document.getElementById("login-error") as HTMLElement | null;
    
    if (phoneInput) {
      phoneInput.value = "";
      console.log('账户输入框已清空');
    }
    if (pwdInput) {
      pwdInput.value = "";
      console.log('密码输入框已清空');
    }
    if (errorDiv) {
      errorDiv.style.display = "none";
    }
    
    // 清空审校结果
    const difyResult = document.getElementById("dify-result");
    const workflowResult = document.getElementById("workflow-result");
    const remainingChars = document.getElementById("remaining-chars");
    
    if (difyResult) difyResult.innerHTML = "";
    if (workflowResult) workflowResult.innerHTML = "";
    if (remainingChars) remainingChars.innerHTML = "";
    
    // 重新绑定登录表单事件
    bindLoginFormEvents();
    
    console.log('退出登录完成');
  } catch (error) {
    console.error('退出登录失败:', error);
  }
}

// 充值处理
async function handleRecharge() {
  console.log('打开充值页面');
  
  // 隐藏其他页面，显示充值页面
  const mainPage = document.getElementById("main-page") as HTMLElement | null;
  const loadingView = document.getElementById("loading-view") as HTMLElement | null;
  const rechargePage = document.getElementById("recharge-page") as HTMLElement | null;
  
  if (mainPage) mainPage.style.display = "none";
  if (loadingView) loadingView.style.display = "none";
  if (rechargePage) rechargePage.style.display = "block";
  
  // 初始化充值页面
  initializeRechargePage();
}

// 更新充值页面额度显示
async function updateRechargePageQuota() {
  const quotaAmount = document.getElementById("recharge-quota-amount");
  const quotaStatus = document.getElementById("recharge-quota");
  const quotaText = document.getElementById("recharge-quota-text");
  const quotaStatusText = document.getElementById("recharge-quota-status");
  
  if (!quotaAmount || !quotaStatus || !quotaText || !quotaStatusText) return;

  try {
    // 获取当前余额
    const account = (await getUserMac()).trim();
    const balance = await getTokenBalance(account);
    
    // 获取账号信息
    const cachedMac = account || window.localStorage.getItem('device_mac') || '';
    
    // 只在第一行显示剩余审核字数
    quotaText.textContent = `剩余审核字数：${balance.toLocaleString()}`;
    
    // 只在第二行显示账号
    quotaStatusText.textContent = cachedMac ? `账号：${cachedMac}` : '';
    
    // 根据余额设置颜色
    if (balance > 10000) {
      quotaText.style.color = '#52c41a';
    } else if (balance > 1000) {
      quotaText.style.color = '#666';
    } else if (balance > 0) {
      quotaText.style.color = '#faad14';
    } else {
      quotaText.style.color = '#ff4d4f';
    }
  } catch (error) {
    console.error('获取充值页面额度失败:', error);
    quotaText.textContent = '获取额度失败';
  }
}

// 初始化充值页面
function initializeRechargePage() {
  // 更新充值页面的额度显示
  updateRechargePageQuota();
  
  let selectedAmount = 0;
  
  // 金额按钮点击事件
  const amountBtns = document.querySelectorAll('.recharge-amount-btn');
  amountBtns.forEach(btn => {
    const newBtn = btn.cloneNode(true) as HTMLElement;
    btn.parentNode?.replaceChild(newBtn, btn);
    
    newBtn.addEventListener('click', () => {
      // 移除其他按钮的active状态
      document.querySelectorAll('.recharge-amount-btn').forEach(b => b.classList.remove('active'));
      // 添加当前按钮的active状态
      newBtn.classList.add('active');
      
      // 清空自定义金额
      const customInput = document.getElementById('custom-recharge-amount') as HTMLInputElement;
      if (customInput) customInput.value = '';
      
      // 设置选中金额
      selectedAmount = parseInt(newBtn.getAttribute('data-amount') || '0');
      updateRechargeSummary(selectedAmount);
    });
  });
  
  // 自定义金额输入事件
  const customInput = document.getElementById('custom-recharge-amount') as HTMLInputElement;
  if (customInput) {
    const newCustomInput = customInput.cloneNode(true) as HTMLInputElement;
    customInput.parentNode?.replaceChild(newCustomInput, customInput);
    
    newCustomInput.addEventListener('input', () => {
      // 移除预设按钮的active状态
      document.querySelectorAll('.recharge-amount-btn').forEach(b => b.classList.remove('active'));
      
      selectedAmount = parseInt(newCustomInput.value || '0');
      updateRechargeSummary(selectedAmount);
    });
  }
  
  // 微信支付按钮点击事件
  const wechatBtn = document.getElementById('wechat-pay-btn');
  if (wechatBtn) {
    const newWechatBtn = wechatBtn.cloneNode(true) as HTMLElement;
    wechatBtn.parentNode?.replaceChild(newWechatBtn, wechatBtn);
    
    newWechatBtn.addEventListener('click', async () => {
      if (selectedAmount <= 0) {
        showRechargeResult('请选择或输入充值金额', 'error');
        return;
      }
      
      await processRecharge(selectedAmount);
    });
  }
  
  // 返回按钮事件
  const backBtn = document.getElementById('back-from-recharge');
  if (backBtn) {
    const newBackBtn = backBtn.cloneNode(true) as HTMLElement;
    backBtn.parentNode?.replaceChild(newBackBtn, backBtn);
    
    newBackBtn.addEventListener('click', () => {
      // 返回主页面
      const rechargePage = document.getElementById("recharge-page") as HTMLElement | null;
      const mainPage = document.getElementById("main-page") as HTMLElement | null;
      
      if (rechargePage) rechargePage.style.display = "none";
      if (mainPage) mainPage.style.display = "block";
      
      // 清空充值页面状态
      resetRechargePage();
    });
  }
}

// 更新充值摘要
function updateRechargeSummary(amount: number) {
  const summary = document.getElementById('recharge-summary');
  const summaryAmount = document.getElementById('summary-amount');
  const summaryTokens = document.getElementById('summary-tokens');
  const wechatBtn = document.getElementById('wechat-pay-btn') as HTMLButtonElement;
  
  if (amount > 0) {
    // 显示摘要
    if (summary) summary.style.display = 'block';
    if (summaryAmount) summaryAmount.textContent = `¥${amount}`;
    // Token比例：1元 = 1000字
    const tokens = amount * RECHARGE_CHARS_PER_YUAN;
    if (summaryTokens) summaryTokens.textContent = `${tokens.toLocaleString()}字`;
    
    // 启用支付按钮
    if (wechatBtn) wechatBtn.disabled = false;
  } else {
    // 隐藏摘要
    if (summary) summary.style.display = 'none';
    // 禁用支付按钮
    if (wechatBtn) wechatBtn.disabled = true;
  }
}

// 处理充值
async function processRecharge(amount: number) {
  const resultDiv = document.getElementById('recharge-result');
  
  try {
    showRechargeResult('正在创建订单...', 'info');
    
    const order = await createRechargeOrder(amount);
    
    // 隐藏结果提示，显示二维码
    if (resultDiv) resultDiv.style.display = 'none';
    
    // 显示二维码和订单信息
    displayQRCode(order, amount);
    
    console.log('充值订单:', order);
  } catch (error: any) {
    showRechargeResult('创建订单失败: ' + (error.message || '未知错误'), 'error');
    console.error('充值失败:', error);
  }
}

// 显示二维码
function displayQRCode(order: any, amount: number) {
  const qrcodeContainer = document.getElementById('qrcode-container');
  const qrcodeImage = document.getElementById('qrcode-image');
  const orderNumberDisplay = document.getElementById('order-number-display');
  const payAmountDisplay = document.getElementById('pay-amount-display');
  const simulateBtn = document.getElementById('simulate-pay-btn');
  
  if (!qrcodeContainer || !qrcodeImage) return;
  
  // 显示订单信息
  if (orderNumberDisplay) orderNumberDisplay.textContent = order.orderNumber;
  if (payAmountDisplay) payAmountDisplay.textContent = `¥${amount}`;
  
  // mock 模式：直接自动触发支付，跳过二维码扫描步骤
  if (order.isMockMode) {
    qrcodeImage.innerHTML = '<p style="color:#1890ff; font-size:14px;">⏳ 测试模式，正在自动完成支付...</p>';
    qrcodeContainer.style.display = 'block';
    // 1秒后自动调用 mock-pay，模拟用户支付动作
    setTimeout(async () => {
      try {
        await triggerMockPay(order.orderNumber);
        await handlePaymentSuccess(order.orderNumber, amount, order.tokenAmount);
      } catch (err: any) {
        console.error('模拟支付失败', err);
        showRechargeResult(`模拟支付失败：${err?.message || err}`, 'error');
      }
    }, 1000);
    return;
  }

  // 真实支付模式：生成微信支付二维码
  const codeUrl = order.codeUrl;
  console.log('📱 微信支付codeUrl:', codeUrl);
  
  if (!codeUrl) {
    console.error('❌ 订单中没有codeUrl');
    qrcodeImage.innerHTML = '<p style="color:red;">二维码生成失败：未获取到支付链接</p>';
    return;
  }
  
  const qrcodeImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(codeUrl)}`;
  
  qrcodeImage.innerHTML = `<img src="${qrcodeImageUrl}" alt="支付二维码" style="width:200px; height:200px; border:1px solid #e0e0e0;" />`;
  
  // 显示二维码容器
  qrcodeContainer.style.display = 'block';
  
  // 绑定模拟支付按钮（非 mock 模式下作为备用手动触发）
  if (simulateBtn) {
    const newSimulateBtn = simulateBtn.cloneNode(true) as HTMLElement;
    simulateBtn.parentNode?.replaceChild(newSimulateBtn, simulateBtn);
    
    newSimulateBtn.addEventListener('click', async () => {
      try {
        await triggerMockPay(order.orderNumber);
        await handlePaymentSuccess(order.orderNumber, amount, order.tokenAmount);
      } catch (err: any) {
        console.error('模拟支付失败', err);
        showRechargeResult(`模拟支付失败：${err?.message || err}`, 'error');
      }
    });
  }
  
  // 开始轮询订单状态
  startOrderPolling(order.orderNumber, amount, order.tokenAmount);
}

// 轮询订单状态
let pollingTimer: number | null = null;

async function startOrderPolling(orderNumber: string, amount: number, tokenAmount: number) {
  console.log('🔄 开始轮询订单状态:', orderNumber);
  
  // 清除之前的轮询
  if (pollingTimer) {
    clearInterval(pollingTimer);
  }
  
  let pollCount = 0;
  const maxPolls = 60; // 最多轮询60次（5分钟）
  
  pollingTimer = window.setInterval(async () => {
    pollCount++;
    
    if (pollCount > maxPolls) {
      clearInterval(pollingTimer!);
      console.log('⏱️ 轮询超时');
      return;
    }
    
    try {
      const paid = await checkOrderStatus(orderNumber);
      
      if (paid) {
        clearInterval(pollingTimer!);
        console.log('✅ 订单已支付');
        await handlePaymentSuccess(orderNumber, amount, tokenAmount);
      }
    } catch (error) {
      console.error('轮询错误:', error);
    }
  }, 5000); // 每5秒轮询一次
}

// 检查订单状态
async function checkOrderStatus(orderNumber: string): Promise<boolean> {
  const account = (await getUserMac()).trim();
  if (!account) {
    throw new Error('未获取到账号');
  }
  
  const response = await fetch(`${API_BASE_URL}/api/payment/order-status?orderNumber=${encodeURIComponent(orderNumber)}&account=${encodeURIComponent(account)}`);
  
  if (!response.ok) return false;
  
  const data = await response.json();
  // 后端返回 data.data.status，值为 'pending' | 'success' | 'failed'
  console.log('📊 订单状态查询结果:', data.data?.status);
  return data.code === 0 && (data.data?.status === 'success' || data.data?.status === 'paid');
}

// 处理支付成功
async function handlePaymentSuccess(orderNumber: string, amount: number, tokenAmount: number) {
  console.log('支付成功', { orderNumber, amount, tokenAmount });
  
  // 显示成功提示
  showRechargeResult(`支付成功！充值¥${amount}，获得${tokenAmount.toLocaleString()}字审核额度`, 'success');
  
  // 隐藏二维码
  const qrcodeContainer = document.getElementById('qrcode-container');
  if (qrcodeContainer) qrcodeContainer.style.display = 'none';
  
  // 更新本地余额（重试3次确保获取到最新余额）
  let balanceUpdated = false;
  for (let i = 0; i < 3; i++) {
    try {
      const account = (await getUserMac()).trim();
      const newBalance = await getTokenBalance(account);
      window.localStorage.setItem("proofread_token_balance", newBalance.toString());
      console.log('余额已更新:', newBalance);
      await refreshQuotaDisplays();
      balanceUpdated = true;
      break;
    } catch (error) {
      console.error(`获取新余额失败 (第${i + 1}次):`, error);
      if (i < 2) await new Promise(r => setTimeout(r, 800));
    }
  }
  if (!balanceUpdated) {
    console.warn('余额刷新失败，将在返回主页后重新加载');
  }
  
  // 2秒后返回主页面
  setTimeout(() => {
    returnToMainPage();
  }, 2000);
}

// 触发后端模拟支付（本地联调用）
async function triggerMockPay(orderNumber: string) {
  const resp = await fetch(`${API_BASE_URL}/api/payment/mock-pay?orderNumber=${encodeURIComponent(orderNumber)}`, {
    method: 'POST'
  });
  const data = await resp.json();
  if (!resp.ok || data.code !== 0) {
    throw new Error(data.message || `模拟支付失败，状态码 ${resp.status}`);
  }
  return data.data;
}

// 返回主页面
function returnToMainPage() {
  const rechargePage = document.getElementById("recharge-page") as HTMLElement | null;
  const mainPage = document.getElementById("main-page") as HTMLElement | null;
  
  if (rechargePage) rechargePage.style.display = "none";
  if (mainPage) mainPage.style.display = "block";
  
  // 清空充值页面状态
  resetRechargePage();
  
  // 更新主页面的余额显示
  updateMainPageBalance();
}

// 更新主页面余额显示
async function updateMainPageBalance() {
  try {
    await refreshQuotaDisplays();
  } catch (error) {
    console.error('更新余额失败:', error);
  }
}

// 显示充值结果
function showRechargeResult(message: string, type: 'success' | 'error' | 'info') {
  const resultDiv = document.getElementById('recharge-result');
  if (!resultDiv) return;
  
  resultDiv.style.display = 'block';
  resultDiv.textContent = message;
  
  if (type === 'success') {
    resultDiv.style.background = '#f6ffed';
    resultDiv.style.border = '1px solid #b7eb8f';
    resultDiv.style.color = '#52c41a';
  } else if (type === 'error') {
    resultDiv.style.background = '#fff2f0';
    resultDiv.style.border = '1px solid #ffccc7';
    resultDiv.style.color = '#ff4d4f';
  } else {
    resultDiv.style.background = '#e6f7ff';
    resultDiv.style.border = '1px solid #91d5ff';
    resultDiv.style.color = '#1890ff';
  }
}

// 重置充值页面
function resetRechargePage() {
  // 移除所有按钮的active状态
  document.querySelectorAll('.recharge-amount-btn').forEach(b => b.classList.remove('active'));
  
  // 清空自定义金额
  const customInput = document.getElementById('custom-recharge-amount') as HTMLInputElement;
  if (customInput) customInput.value = '';
  
  // 隐藏摘要
  const summary = document.getElementById('recharge-summary');
  if (summary) summary.style.display = 'none';
  
  // 禁用支付按钮
  const wechatBtn = document.getElementById('wechat-pay-btn') as HTMLButtonElement;
  if (wechatBtn) wechatBtn.disabled = true;
  
  // 隐藏二维码
  const qrcodeContainer = document.getElementById('qrcode-container');
  if (qrcodeContainer) qrcodeContainer.style.display = 'none';
  
  // 清空二维码内容
  const qrcodeImage = document.getElementById('qrcode-image');
  if (qrcodeImage) qrcodeImage.innerHTML = '';
  
  // 隐藏结果
  const resultDiv = document.getElementById('recharge-result');
  if (resultDiv) resultDiv.style.display = 'none';
}

// 任务窗格点击错误文本时：定位到文档原文；若不一致则替换为 error 值
function setupErrorClickHandlers() {
  const container = document.getElementById("dify-result");
  if (!container) return;
  container.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    const span = target.closest(".dify-error-text") as HTMLElement | null;
    if (!span) return;
    const errorText = (span.textContent || "").trim();
    if (!errorText) return;

    // 若旁边有建议文本，则在回退定位失败时用建议文本辅助查找
    const siblingSuggestion = span.parentElement?.querySelector(
      `.dify-suggestion-text[data-error="${escapeHtml(errorText)}"]`
    ) as HTMLElement | null;
    const suggestionText = (siblingSuggestion?.textContent || "").trim();

    locateAndFixErrorInWord(errorText, suggestionText).catch((e) => console.error("定位/替换原文失败:", e));
  });
}


async function locateAndFixErrorInWord(errorText: string, fallbackSuggestion?: string): Promise<void> {
  if (!errorText) return;
  const errorNeedle = normalizeMatchText(errorText);
  if (!errorNeedle) return;
  await Word.run(async (context) => {
    const body = context.document.body;
    const start = body.getRange("Start");
    const end = body.getRange("End");
    const searchScope = start.expandTo(end);

    // 按多个候选顺序查找：原始错误文本 → 备用建议文本 → 错误文本片段
    const candidates: string[] = [];
    candidates.push(errorText);
    if (fallbackSuggestion) candidates.push(fallbackSuggestion);
    if (errorText.length > 6) {
      // 使用前 20 个字符作为片段，兼容被改写后的定位
      candidates.push(errorText.slice(0, Math.min(20, errorText.length)));
    }

    let targetRange: Word.Range | null = null;
    for (const cand of candidates) {
      const n = normalizeMatchText(cand);
      if (!n) continue;
      const results = searchScope.search(cand, { matchCase: false, matchWholeWord: false });
      results.load("items");
      await context.sync();
      if (results.items && results.items.length > 0) {
        targetRange = results.items[0];
        break;
      }
    }

    if (!targetRange) {
      return; // 没找到对应原文，静默处理
    }

    targetRange.load("text");
    targetRange.select(); // 选择并滚动到视图
    await context.sync();

    const current = normalizeMatchText(targetRange.text || "");
    if (current !== errorNeedle) {
      targetRange.insertText(errorText, Word.InsertLocation.replace);
      await context.sync();
    }

    // 用户点击后移除该片段的下划线提示
    targetRange.font.underline = "None";
    targetRange.font.underlineColor = null;
    await context.sync();
  });
}

function setupSuggestionClickHandlers() {
  const container = document.getElementById("dify-result");
  if (!container) return;
  container.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement | null;
    const node = target.closest(".dify-suggestion-text") as HTMLElement | null;
    if (!node) return;
    const suggestionText = (node.textContent || "").trim();
    const errorText = (node.getAttribute("data-error") || "").trim();
    if (!suggestionText) return;
    locateAndApplySuggestion(errorText, suggestionText).catch((e) => console.error("定位/应用建议失败:", e));
  });
}

async function locateAndApplySuggestion(errorText: string, suggestionText: string): Promise<void> {
  if (!suggestionText) return;
  await Word.run(async (context) => {
    const body = context.document.body;
    const scope = body.getRange("Start").expandTo(body.getRange("End"));

    // 优先按 error 文本查找原文位置；找不到再尝试按建议文本（均使用规范化）
    let needle = normalizeMatchText(errorText || suggestionText);
    if (!needle) return;
    let results = scope.search(needle, { matchCase: false, matchWholeWord: false });
    results.load("items");
    await context.sync();

    if (!results.items || results.items.length === 0) {
      if (errorText) {
        needle = normalizeMatchText(errorText);
        if (!needle) return;
        results = scope.search(needle, { matchCase: false, matchWholeWord: false });
        results.load("items");
        await context.sync();
        if (!results.items || results.items.length === 0) return;
      } else {
        return;
      }
    }

    const r = results.items[0];
    r.load("text");
    r.select();
    await context.sync();

    const current = normalizeMatchText(r.text || "");
    // 需求：若原文与 suggestions 值不一致，则替换为 suggestions；若一致，不做处理
    if (current !== normalizeMatchText(suggestionText)) {
      try {
        // Office.js 暂不支持直接切换“修订模式”，提示用户在审阅选项卡开启
        alert("将应用建议修改。若需记录修订，请在 Word 的审阅选项卡开启'修订'模式。");
      } catch (_) {}
      r.insertText(suggestionText, Word.InsertLocation.replace);
    }

    // 用户点击后移除该片段的下划线提示
    r.font.underline = "None";
    r.font.underlineColor = null;
    await context.sync();
  });
}

// 获取本机 MAC 地址（通过后端接口，失败时用本地持久化 ID 兜底）
async function getMacAddress(): Promise<string> {
  try {
    const resp = await fetch(`${API_BASE_URL}/api/system/mac`);
    if (!resp.ok) throw new Error('mac api failed');
    const data = await resp.json();
    const mac = data?.data?.primary || '';
    if (mac) {
      window.localStorage.setItem('device_mac', mac);
      return mac;
    }
  } catch {
    // 后端不可用，使用缓存
  }
  // 使用缓存的 MAC
  const cached = window.localStorage.getItem('device_mac');
  if (cached) return cached;
  // 最后兜底：生成持久化设备 ID
  const id = 'DEV-' + Math.random().toString(36).substring(2, 10).toUpperCase();
  window.localStorage.setItem('device_mac', id);
  return id;
}

// 并发限制执行器：同时最多 limit 个 Promise 运行，结果保持原始顺序
async function runWithConcurrencyLimit<T>(
  tasks: (() => Promise<T>)[],
  limit: number,
  onSettled?: (index: number, result: PromiseSettledResult<T>) => void | Promise<void>
): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = new Array(tasks.length);
  let nextIndex = 0;
  async function worker() {
    while (true) {
      const i = nextIndex++;
      if (i >= tasks.length) break;
      try {
        results[i] = { status: 'fulfilled', value: await tasks[i]() };
      } catch (e) {
        results[i] = { status: 'rejected', reason: e };
      }
      if (onSettled) {
        await onSettled(i, results[i]);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

function isConcurrencyPressureError(reason: any): boolean {
  const msg = String(reason?.message || reason || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('socket hang up') ||
    msg.includes('failed to fetch')
  );
}

function normalizeNetworkErrorMessage(error: any): string {
  const rawMessage = String(error?.message || error || '未知错误');
  const msg = rawMessage.toLowerCase();
  const backendBase = process.env.NODE_ENV === 'production'
    ? 'https://www.md-yk.com'
    : (process.env.BACKEND_API_URL || 'https://www.md-yk.com:4443');

  if (
    msg.includes('failed to fetch') ||
    msg.includes('network error') ||
    msg.includes('xhr network error') ||
    msg.includes('xhr timeout') ||
    msg.includes('typeerror: failed to fetch')
  ) {
    return [
      '网络请求失败：当前无法连接业务后端或工作流代理。',
      `请检查远程后端地址是否可用：${backendBase}`,
      '若你正在本地调试，请确认 3000 端口由当前 `ProofRead - 副本 - word` 工程占用，而不是其他兄弟工程。',
      `原始错误：${rawMessage}`
    ].join('\n');
  }

  return rawMessage;
}

// 自适应并发执行器：默认并发 6，按错误率/耗时动态调节，最大不超过 maxConcurrency
async function runWithAdaptiveConcurrency<T>(
  tasks: (() => Promise<T>)[],
  maxConcurrency: number,
  onSettled?: (index: number, result: PromiseSettledResult<T>) => void | Promise<void>,
  initialConcurrency = 6,
  minConcurrency = 2
): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = new Array(tasks.length);
  if (tasks.length === 0) return results;

  let currentConcurrency = Math.max(minConcurrency, Math.min(initialConcurrency, maxConcurrency));
  let nextIndex = 0;
  let inFlight = 0;
  let completed = 0;
  let fastSuccessStreak = 0;

  return new Promise((resolve) => {
    const tryLaunch = () => {
      while (inFlight < currentConcurrency && nextIndex < tasks.length) {
        const i = nextIndex++;
        const startedAt = Date.now();
        inFlight++;

        (async () => {
          try {
            const value = await tasks[i]();
            results[i] = { status: 'fulfilled', value };
          } catch (e) {
            results[i] = { status: 'rejected', reason: e };
          }

          const durationMs = Date.now() - startedAt;
          const settled = results[i];

          if (settled.status === 'rejected' && isConcurrencyPressureError((settled as PromiseRejectedResult).reason)) {
            currentConcurrency = Math.max(minConcurrency, currentConcurrency - 1);
            fastSuccessStreak = 0;
            console.warn(`[AdaptiveConcurrency] 触发降并发 -> ${currentConcurrency}`);
          } else if (durationMs > 25000) {
            currentConcurrency = Math.max(minConcurrency, currentConcurrency - 1);
            fastSuccessStreak = 0;
            console.log(`[AdaptiveConcurrency] 响应较慢(${durationMs}ms)，降并发 -> ${currentConcurrency}`);
          } else if (durationMs < 12000 && settled.status === 'fulfilled') {
            fastSuccessStreak++;
            if (fastSuccessStreak >= 2 && currentConcurrency < maxConcurrency) {
              currentConcurrency++;
              fastSuccessStreak = 0;
              console.log(`[AdaptiveConcurrency] 连续快速成功，升并发 -> ${currentConcurrency}`);
            }
          } else {
            fastSuccessStreak = 0;
          }

          if (onSettled) {
            await onSettled(i, settled);
          }

          inFlight--;
          completed++;

          if (completed >= tasks.length) {
            resolve(results);
            return;
          }
          tryLaunch();
        })();
      }
    };

    tryLaunch();
  });
}

function appendDifyErrorToContainer(resultContainer: HTMLElement | null, err: any): void {
  if (!resultContainer) return;
  const safe = escapeHtml(`(调用失败) ${err?.message || err}`);
  const div = document.createElement("div");
  div.className = "dify-error-item";
  div.innerHTML = `<span class="dify-error-text">${safe}</span>`;
  resultContainer.appendChild(div);
}

function appendDifyDataToContainer(
  resultContainer: HTMLElement | null,
  data: any,
  onHighlight: (errorText: string) => void,
  originalText?: string
): number {
  let hit = 0;
  if (!data) return hit;

  const rawAnswer = typeof data?.answer === "string" ? data.answer : undefined;
  if (typeof rawAnswer === "string" && rawAnswer.trim() === "") {
    console.warn("Dify 返回空白字符串，跳过展示与解析");
    return hit;
  }

  // 过滤"无错误"响应：Dify 返回含 {{#context#}} 或明确表示无需修改的内容，不展示
  if (typeof rawAnswer === "string") {
    const a = rawAnswer.trim();
    if (
      a.includes('{{#context#}}') ||
      /无需修改|无语法.*错误|保留原文|原文正确|原文内容即为正确|未发现.*错误|没有.*错误/.test(a)
    ) {
      console.log('[无错误过滤] 该句无问题，跳过展示:', a.slice(0, 80));
      return hit;
    }
  }

  let issues: DifyParsedResult[] = [];
  if (data && typeof data === "object" && data.answer) {
    issues = parseDifyOutputAll(data.answer);
  }

  if (issues && issues.length > 1) {
    const seen = new Set<string>();
    issues = issues.filter((it) => {
      const key = `${it.error}|||${it.suggestions}|||${it.comment}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // 原文存在性校验：过滤 RAG 反向误用结果
  // 根因：Dify 知识库存有 "错误词 → 正确词" 规则，当原文包含"正确词"时，
  // RAG 向量检索会命中该规则并召回，LLM 将规则里的"错误词"填入【原文】返回，
  // 导致原文中根本不存在的词被报告为错误。过滤掉【原文】内容不在原文中出现的条目。
  if (originalText && issues && issues.length > 0) {
    issues = issues.filter((it) => {
      const err = (it.error || "").trim();
      if (!err) return true; // 无错误文本的保留（由后续逻辑处理）
      if (originalText.includes(err)) return true;
      console.log(`[RAG误用过滤] 【原文】"${err}" 在原文中不存在（知识库RAG反向命中），已丢弃`);
      return false;
    });
  }

  if (issues && issues.length > 0) {
    for (const item of issues) {
      const errorText = item.error || "";
      const suggestionText = item.suggestions || "";
      const commentText = item.comment || "";

      if (resultContainer) {
        const safeErr = escapeHtml(errorText || "(未返回内容)");
        const div = document.createElement("div");
        div.className = "dify-error-item";
        let html = `<div class=\"dify-error-text\">${safeErr}</div>`;
        if (suggestionText) {
          const safeSug = escapeHtml(suggestionText);
          const safeErrForData = escapeHtml(errorText);
          html += `<div class=\"dify-suggestion-text\" data-error=\"${safeErrForData}\">${safeSug}</div>`;
        }
        const commentOnce = uniqueComment(commentText);
        if (commentOnce) {
          const safeComment = escapeHtml(commentOnce);
          html += `<div class=\"dify-comment-text\">${safeComment}</div>`;
        }
        div.innerHTML = html;
        resultContainer.appendChild(div);
      }

      if (errorText) {
        hit++;
        onHighlight(errorText);
      }
    }
    return hit;
  }

  let errorText = "";
  let suggestionText = "";
  let commentText = "";
  if (data && typeof data === "object" && data.answer) {
    const parsed = parseDifyOutput(data.answer);
    errorText = parsed.error || data.answer || "";
    suggestionText = parsed.suggestions || "";
    commentText = parsed.comment || "";
  } else {
    const outputs = (data?.data?.outputs || data?.outputs || data?.result || data);
    if (outputs && typeof outputs === "object") {
      errorText = outputs.error || outputs.answer || outputs.text || "";
    } else if (typeof outputs === "string") {
      const trimmed = outputs.trim();
      if (!trimmed) {
        console.warn("Dify outputs 字符串为空白，跳过展示与解析");
        return hit;
      }
      errorText = trimmed;
    }
  }

  if (!errorText.trim() && !suggestionText.trim() && !commentText.trim()) {
    console.warn("解析结果全为空白，跳过展示与高亮");
    return hit;
  }

  if (resultContainer) {
    const safeErr = escapeHtml(errorText || "(未返回内容)");
    const div = document.createElement("div");
    div.className = "dify-error-item";
    let html = `<span class=\"dify-error-text\">${safeErr}</span>`;
    if (suggestionText) {
      const safeSug = escapeHtml(suggestionText);
      const safeErrForData = escapeHtml(errorText);
      html += `<div class=\"dify-suggestion-text\" data-error=\"${safeErrForData}\">${safeSug}</div>`;
    }
    const commentOnce = uniqueComment(commentText);
    if (commentOnce) {
      const safeComment = escapeHtml(commentOnce);
      html += `<div class=\"dify-comment-text\">${safeComment}</div>`;
    }
    div.innerHTML = html;
    resultContainer.appendChild(div);
  }

  if (errorText) {
    hit++;
    onHighlight(errorText);
  }
  return hit;
}

async function startFullScan() {
  // 设置审校进行中标志
  isProofreadingInProgress = true;
  updateCheckSelectionButtonState();
  updateFullScanButtonState();
  
  const statusEl = document.getElementById("workflow-result");
  const remainingCharsEl = document.getElementById("remaining-chars");
  const loadingView = document.getElementById("loading-view") as HTMLElement | null;
  const mainPage = document.getElementById("main-page") as HTMLElement | null;
  const accountForm = document.getElementById("account-form") as HTMLElement | null;
  const loadingStatus = document.getElementById("loading-status");
  const loadingProgress = document.getElementById("loading-progress");
  const loadingResult = document.getElementById("loading-result");
  
  if (statusEl) {
    statusEl.textContent = "正在获取 Word 文档全文…";
    statusEl.style.color = "#444";
  }
  if (loadingStatus) loadingStatus.textContent = '正在获取 Word 文档全文…';
  if (loadingProgress) loadingProgress.textContent = '正在准备审校任务，请稍候。';
  if (loadingResult) loadingResult.textContent = '';
  if (mainPage) mainPage.style.display = "none";
  if (loadingView) loadingView.style.display = "block";

  let deductedChars = 0;

  try {
    // 0. 获取本机 MAC 地址
    const mac = await getMacAddress();
    if (mac) {
      console.log('本机 MAC 地址:', mac);
      window.localStorage.setItem('device_mac', mac);
    }

    // 1. 获取文档文本
    const docText = await getDocumentText(100000);
    const docLength = docText.length;
    console.log("提取的文档文本长度:", docLength);
    if (docLength === 0) {
      throw new Error('未读取到正文内容，请先在 Word 文档中输入内容后再试');
    }

    // 2. 按待审校字数检查并扣减额度
    if (loadingStatus) loadingStatus.textContent = '正在检查审核额度…';
    if (loadingProgress) loadingProgress.textContent = '按全文实际字数扣减额度';
    const quotaInfo = await ensureQuotaForProofread(docText);
    deductedChars = quotaInfo.requiredChars;
    if (loadingStatus) loadingStatus.textContent = `已扣减 ${deductedChars.toLocaleString()} 字，开始全文审校…`;
    if (loadingProgress) loadingProgress.textContent = `扣减后剩余 ${quotaInfo.remainingBalance.toLocaleString()} 字`;

    const sentences = splitIntoSentences(docText);
    const total = sentences.length;
    if (total === 0) {
      throw new Error('未识别到可审校的句子，请检查文档内容或标点后再试');
    }
    let shown = 0;
    let hit = 0;
    const resultContainer = loadingResult as HTMLElement | null;
    if (resultContainer) resultContainer.innerHTML = "";
    const highlightCandidates: string[] = [];
    const collectHighlight = (errorText: string) => {
      if (!errorText || !errorText.trim()) return;
      highlightCandidates.push(errorText.trim());
    };

    // 每句单独发一次 API 请求，每句用唯一 user ID 避免 Dify 按 user 串行排队
    const scanSessionId = Date.now().toString(36);
    let completedCount = 0;

    // ===== 单通道 10-Key 轮询：全部句子走 webpack proxy → Dify =====
    const updateProgress = () => {
      const percent = total > 0 ? Math.min(100, Math.round((completedCount / total) * 100)) : 0;
      if (statusEl) statusEl.textContent = `正在审校 ${percent}%…`;
      if (loadingStatus) loadingStatus.textContent = `正在审校 ${percent}%…`;
      if (loadingProgress) loadingProgress.textContent = `已完成 ${completedCount}/${total} 句`;
    };

    const allTasks = sentences.map((s, idx) => async () => {
      const trimmed = (s || "").trim();
      if (!trimmed) return null;
      const t0 = Date.now();
      console.log(`[SCAN][${new Date(t0).toISOString()}] 第${idx+1}句 → 发送请求`);
      const data = await callDifyWorkflow({ inputs: {}, text: trimmed, user: `scan-${scanSessionId}-${idx}` });
      const t1 = Date.now();
      console.log(`[SCAN][${new Date(t1).toISOString()}] 第${idx+1}句 ← 收到响应，耗时 ${t1-t0}ms`);
      completedCount++;
      updateProgress();
      return data;
    });

    await runWithAdaptiveConcurrency(
      allTasks,
      DIFY_MAX_CONCURRENCY,
      async (idx, settled) => {
        const s = (sentences[idx] || "").trim();
        if (!s) return;
        shown++;
        if (!settled || settled.status === 'rejected') {
          const err = (settled as PromiseRejectedResult)?.reason;
          console.error("Dify 审校失败:", err);
          appendDifyErrorToContainer(resultContainer, err);
          return;
        }
        const data = (settled as PromiseFulfilledResult<any>).value;
        if (data === null) return;
        hit += appendDifyDataToContainer(resultContainer, data, collectHighlight, s);
      },
      DIFY_INITIAL_CONCURRENCY,
      DIFY_MIN_CONCURRENCY
    );

    // 先出结果，再批量高亮
    const uniqueHighlightTexts = Array.from(new Set(highlightCandidates));
    if (loadingStatus) {
      loadingStatus.textContent = `结果已返回，正在批量高亮 ${uniqueHighlightTexts.length} 处…`;
    }
    for (let i = 0; i < uniqueHighlightTexts.length; i++) {
      const errorText = uniqueHighlightTexts[i];
      if (loadingProgress) {
        loadingProgress.textContent = `高亮进度 ${i + 1}/${uniqueHighlightTexts.length}`;
      }
      try {
        await highlightErrorInWord(errorText);
      } catch (e) {
        console.error("高亮错误失败:", e);
      }
    }

    const mainResultContainer = document.getElementById("dify-result");
    if (mainResultContainer && resultContainer) {
      mainResultContainer.innerHTML = resultContainer.innerHTML;
    }

    // 审校完成，显示结果
    if (statusEl) {
      const percent = total > 0 ? Math.round((hit / total) * 100) : 0;
      statusEl.innerHTML = `<span class="workflow-summary">审校完成：错误 ${hit} 处，占比${percent}%，本次扣减 ${deductedChars.toLocaleString()} 字</span>`;
    }
    if (loadingStatus) {
      loadingStatus.textContent = hit > 0 ? `审校完成：发现 ${hit} 处问题，本次扣减 ${deductedChars.toLocaleString()} 字` : `审校完成：未发现错误，本次扣减 ${deductedChars.toLocaleString()} 字`;
    }
    if (loadingProgress) {
      loadingProgress.textContent = `共处理 ${total} 句`; 
    }
    if (mainPage) mainPage.style.display = "block";
  } catch (e: any) {
    console.error("Dify 全文扫描错误:", e);
    if (String(e?.message || '').startsWith('QUOTA_INSUFFICIENT:')) {
      if (mainPage) mainPage.style.display = "block";
      return;
    }
    const friendlyMessage = normalizeNetworkErrorMessage(e);
    if (statusEl) {
      statusEl.textContent = `工作流执行失败: ${friendlyMessage}${deductedChars > 0 ? `（本次已扣减 ${deductedChars.toLocaleString()} 字）` : ''}`;
      statusEl.style.color = "#c00";
    }
    if (loadingStatus) {
      loadingStatus.textContent = '全文审校失败';
    }
    if (loadingProgress) {
      loadingProgress.textContent = friendlyMessage;
    }
    if (mainPage) mainPage.style.display = "block";
  } finally {
    if (loadingView) loadingView.style.display = "none";
    // 清除审校进行中标志
    isProofreadingInProgress = false;
    updateCheckSelectionButtonState();
    updateFullScanButtonState();
  }
}

// 将全文拆分为句子（中英文标点）
function splitIntoSentences(text: string): string[] {
  if (!text) return [];
  // 以句末标点分割：中文句号、问号、叹号、分号（不包括英文句号.）
  // 修改正则：匹配标点后的位置（无论后面是否有空格）
  const parts = text
    .replace(/\s+/g, " ")
    .split(/(?<=[。！？!?；;])/)
    .map(s => s.trim())
    .filter(p => p && p.length > 0);
  
  console.log(`splitIntoSentences: 原文本长度=${text.length}, 分割后句子数=${parts.length}`);
  return parts;
}

// 将句子列表按字符数打包成批次，减少 API 调用次数（每批约 8-10 句）
function batchSentences(sentences: string[], maxChars: number): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let len = 0;
  for (const s of sentences) {
    if (len + s.length > maxChars && current.length > 0) {
      batches.push(current);
      current = [];
      len = 0;
    }
    current.push(s);
    len += s.length;
  }
  if (current.length > 0) batches.push(current);
  console.log(`batchSentences: ${sentences.length} 句 → ${batches.length} 批（每批≤${maxChars}字）`);
  return batches;
}

// Mock login function (replace with actual API call)
async function performLogin(method: string, credential: string, secret: string) {
  try {
    console.log(`Logging in via ${method} with credential: ${credential}`);
    
    const accountForm = document.getElementById("account-form") as HTMLElement | null;
    const loadingView = document.getElementById("loading-view") as HTMLElement | null;
    const mainPage = document.getElementById("main-page") as HTMLElement | null;
    
    if (accountForm) accountForm.style.display = "none";
    if (loadingView) loadingView.style.display = "block";
    
    // Extract all text from Word document and call Dify API
    try {
      const docText = await getDocumentText(4000);
      console.log("Extracted document text length:", docText.length);
      // Call Dify API
      const difyResp = await callDifyWorkflow({ inputs: {}, text: docText, user: credential });
      console.log("difyResp", difyResp);
      // 解析 Dify 输出
      const parsed = parseDifyOutput(difyResp.answer || "");

      // 1. 任务窗格只显示 error 内容，红色字体，带圆点
      const resultContainer = document.getElementById("dify-result");
      if (resultContainer) {
        const displayErr = normalizeDisplayText(parsed.error || "");
        const safeErr = escapeHtml(displayErr || "(未返回内容)");
        const displaySug = normalizeDisplayText(parsed.suggestions || "");
        const safeSug = escapeHtml(displaySug || "");
        const commentOnce = uniqueComment(parsed.comment || "");
        const safeComment = escapeHtml(commentOnce || "");
        let html = `<div class='dify-error-list'>`;
        html += `<div class='dify-error-text'>${safeErr}</div>`;
        if (parsed.suggestions) {
          const safeErrForData = escapeHtml(parsed.error || "");
          html += `<div class='dify-suggestion-text' data-error='${safeErrForData}'>${safeSug}</div>`;
        }
        if (commentOnce) {
          html += `<div class='dify-comment-text'>${safeComment}</div>`;
        }
        html += `</div>`;
        resultContainer.innerHTML = html;
      }

      // 2. Word 文档高亮 error 内容，红色波浪线，hover 显示 suggestion
      await highlightErrorInWord(parsed.error);

      // 显示主页面
      if (loadingView) loadingView.style.display = "none";
      if (mainPage) mainPage.style.display = "block";

      console.log("Dify workflow executed successfully.");
    } catch (e: any) {
      console.error("Dify workflow error:", e);
      if (loadingView) loadingView.style.display = "none";
      if (mainPage) mainPage.style.display = "block";
      const resultContainer = document.getElementById("dify-result");
      if (resultContainer) {
        resultContainer.textContent = `工作流调用失败: ${e?.message || e}`;
        resultContainer.style.color = "#c00";
      }
    }

  } catch (err) {
    console.error("Login failed:", err);
    alert("登录失败，请重试");
  }
}

// Expose run on the global object for toolbar buttons
async function run() {
  return Word.run(async (context) => {
    // Load all paragraphs from the document
    const paragraphs = context.document.body.paragraphs;
    paragraphs.load("items/text");
    await context.sync();

    const sentences: string[] = [];
    for (const p of paragraphs.items) {
      if (!p || !p.text) continue;
      // Split paragraph into sentences (simple rule, may be improved)
      const parts = p.text.split(/(?<=[.!?。！？])\s+/);
      for (const s of parts) {
        const trimmed = s.trim();
        if (trimmed) sentences.push(trimmed);
      }
    }

    if (sentences.length === 0) {
      const note = context.document.body.insertParagraph("No sentences found to proofread.", Word.InsertLocation.end);
      note.font.color = "gray";
      await context.sync();
      context.document.body.insertParagraph("", Word.InsertLocation.end);
    }

    await context.sync();
  });
}

// Make run callable from the command surface (non-module script build)
(window as any).run = run;

// Call an external LLM service to proofread a single sentence.
// Replace `LLM_API_URL` and request format with your actual API details and authentication.
const LLM_API_URL = "https://api.example.com/proofread"; // <-- change to your endpoint

async function callLLMForProofread(sentence: string): Promise<string> {
  // Example request payload — adapt to your LLM provider's API
  const payload = {
    input: sentence,
    task: "proofread"
  };

  const resp = await fetch(LLM_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // "Authorization": "Bearer YOUR_API_KEY", // uncomment and set if needed
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`LLM API error: ${resp.status} ${text}`);
  }

  const data = await resp.json();
  // Adapt this to the response shape of your LLM provider.
  // Here we assume the API returns { suggestion: "..." }
  if (data && data.suggestion) return data.suggestion;
  if (data && data.output) return data.output;
  return JSON.stringify(data);
}

// -------- Dify Chat-Messages API Integration ---------
// 通过 webpack proxy 统一调用 Dify，10 个 API Key 轮询，无需经过后端
const DIFY_API_URL = resolveApiUrl('/api/dify/chat-messages');
// 并发审校：10 个 key 支持更高并发，采用自适应调节
const DIFY_MAX_CONCURRENCY = 10;
const DIFY_INITIAL_CONCURRENCY = 6;
const DIFY_MIN_CONCURRENCY = 2;
const DIFY_BATCH_CHARS = 500;     // 每批最多字符数：约 8-10 句中文

async function postJsonWithXhr(url: string, payload: Record<string, any>, headers: Record<string, string>): Promise<any> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.timeout = 300000;

    Object.entries(headers).forEach(([key, value]) => {
      xhr.setRequestHeader(key, value);
    });

    xhr.onreadystatechange = () => {
      if (xhr.readyState !== XMLHttpRequest.DONE) {
        return;
      }

      const rawText = xhr.responseText || "";
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(rawText ? JSON.parse(rawText) : {});
        } catch {
          reject(new Error(`Dify XHR 返回了无法解析的 JSON: ${rawText.slice(0, 300)}`));
        }
        return;
      }

      let errorMessage = rawText || xhr.statusText || "未知错误";
      try {
        const parsed = rawText ? JSON.parse(rawText) : null;
        errorMessage = parsed?.message || parsed?.error || errorMessage;
      } catch {
        // 保持原始文本
      }
      reject(new Error(`Dify API error: ${xhr.status} ${errorMessage}`));
    };

    xhr.onerror = () => reject(new Error(`XHR network error: ${url}`));
    xhr.ontimeout = () => reject(new Error(`XHR timeout: ${url}`));
    xhr.send(JSON.stringify(payload));
  });
}

async function callDifyWorkflow(inputs: Record<string, any>): Promise<any> {
  console.log("调用Dify工作流（通过后端代理）:", DIFY_API_URL);
  
  // Dify chat-messages API payload format
  const payload = {
    inputs: inputs.inputs || {},
    query: inputs.text || inputs.query || "请帮我审校这段文本",
    response_mode: "blocking",
    user: inputs.user || "word-addin-user"
  };
  
  console.log("发送到 Dify 的请求载荷:", JSON.stringify(payload, null, 2));
  
  const headers: Record<string, string> = { 
    "Content-Type": "application/json"
  };

  console.log("请求头（已隐藏token）:", { ...headers, Authorization: headers.Authorization ? "Bearer ***" : "(无)" });
  
  try {
    const resp = await fetch(DIFY_API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    
    console.log("Dify API 响应状态:", resp.status);
    console.log("响应头:", resp.headers);
    
    if (!resp.ok) {
      const text = await resp.text();
      console.error("Dify API 错误响应:", text);
      let errorMessage = text;
      try {
        const parsed = JSON.parse(text);
        errorMessage = parsed?.message || parsed?.error || text;
      } catch {
        // 保持原始文本
      }
      throw new Error(`Dify API error: ${resp.status} ${errorMessage}`);
    }
    
    const data = await resp.json();
    console.log("Dify API 返回的完整数据:", data);
    return data;
  } catch (error: any) {
    console.error("Fetch 错误详情:", error);
    console.error("错误类型:", error.name);
    console.error("错误消息:", error.message);
    console.error("错误堆栈:", error.stack);
    
    // Office WebView 中偶发 fetch 直接报网络错误，使用 XHR 再兜底一次。
    if (error.message === "Failed to fetch" || error.name === "TypeError") {
      try {
        console.warn("fetch 失败，尝试使用 XHR 回退:", DIFY_API_URL);
        const xhrData = await postJsonWithXhr(DIFY_API_URL, payload, headers);
        console.log("Dify API (XHR) 返回的完整数据:", xhrData);
        return xhrData;
      } catch (xhrError: any) {
        console.error("XHR 回退也失败:", xhrError);
        throw new Error(
          `网络请求失败，可能的原因：\n` +
          `1. 本地开发代理未正常响应 - 请确认 https://localhost:3000 已启动\n` +
          `2. Office WebView 对 fetch 的网络请求处理异常，XHR 回退也未成功\n` +
          `3. 本地 Dify 工作流服务不可用或响应异常\n` +
          `4. API地址错误 - 请确认地址是否正确：${DIFY_API_URL}\n` +
          `5. 详细错误：${xhrError?.message || error.message}`
        );
      }
    }
    throw error;
  }
}

// Run Dify workflow for a selected text (shorter flow)
async function startSelectionScan(selectedText: string) {
  console.log('=== startSelectionScan 被调用 ===');
  console.log('选中的文本长度:', selectedText?.length || 0);
  
  // 设置审校状态
  isProofreadingInProgress = true;
  updateCheckSelectionButtonState();
  updateFullScanButtonState();
  
  // 显示加载界面
  const mainPage = document.getElementById("main-page") as HTMLElement | null;
  const loadingView = document.getElementById("loading-view") as HTMLElement | null;
  
  console.log('切换到加载界面');
  if (mainPage) mainPage.style.display = "none";
  if (loadingView) loadingView.style.display = "block";
  
  // 显示"正在调用 Dify 工作流..."提示
  const loadingStatus = document.getElementById("loading-status");
  const loadingProgress = document.getElementById("loading-progress");
  if (loadingStatus) {
    loadingStatus.textContent = "正在调用 Dify 工作流...";
  }

  let deductedChars = 0;
  
  try {
    if (!selectedText || selectedText.trim().length === 0) {
      console.log('没有选中文本，显示错误信息');
      // 显示错误并回到主页面
      if (mainPage) mainPage.style.display = "block";
      if (loadingView) loadingView.style.display = "none";
      const statusEl = document.getElementById("workflow-result");
      const resultContainer = document.getElementById("dify-result");
      if (statusEl) statusEl.textContent = '未选中文本';
      if (resultContainer) resultContainer.textContent = '请先在文档中选择要审校的文本。';
      
      // 恢复审校状态
      isProofreadingInProgress = false;
      updateCheckSelectionButtonState();
      updateFullScanButtonState();
      return;
    }
    
    // 按待审校字数检查并扣减额度
    if (loadingStatus) loadingStatus.textContent = '正在检查审核额度…';
    const quotaInfo = await ensureQuotaForProofread(selectedText);
    deductedChars = quotaInfo.requiredChars;
    if (loadingStatus) loadingStatus.textContent = `已扣减 ${deductedChars.toLocaleString()} 字，开始审校…`;
    if (loadingProgress) loadingProgress.textContent = `扣减后剩余 ${quotaInfo.remainingBalance.toLocaleString()} 字`;
    
    // 按句分割选中的文本
    const sentences = splitIntoSentences(selectedText);
    const total = sentences.length;
    console.log(`选中文本已分割为 ${total} 个句子`);
    
    let shown = 0;
    let hit = 0;
    // 使用 loading 界面的结果容器
    const resultContainer = document.getElementById("loading-result");
    if (resultContainer) resultContainer.innerHTML = "";
    
    // 在 loading 界面显示进度状态
    const highlightCandidates: string[] = [];
    const collectHighlight = (errorText: string) => {
      if (!errorText || !errorText.trim()) return;
      highlightCandidates.push(errorText.trim());
    };

    // 每句用唯一 user ID，避免 Dify 按 user 串行排队
    const selSessionId = Date.now().toString(36);
    let completedSelCount = 0;
    const selTasks = sentences.map((s, idx) => async () => {
      const trimmed = (s || "").trim();
      if (!trimmed) return null;
      const t0 = Date.now();
      console.log(`[SEL][${new Date(t0).toISOString()}] 第${idx+1}句 → 发送请求`);
      const data = await callDifyWorkflow({ inputs: {}, text: trimmed, user: `sel-${selSessionId}-${idx}` });
      const t1 = Date.now();
      console.log(`[SEL][${new Date(t1).toISOString()}] 第${idx+1}句 ← 收到响应，耗时 ${t1-t0}ms`);
      completedSelCount++;
      if (loadingStatus) {
        const percent = total > 0 ? Math.min(100, Math.round((completedSelCount / total) * 100)) : 0;
        loadingStatus.textContent = `正在审校 ${percent}%…`;
      }
      if (loadingProgress) {
        loadingProgress.textContent = `已完成 ${completedSelCount}/${total} 句`;
      }
      return data;
    });
    await runWithAdaptiveConcurrency(
      selTasks,
      DIFY_MAX_CONCURRENCY,
      async (i, settled) => {
      const s = (sentences[i] || "").trim();
      if (!s) return;
      shown++;

      console.log(`处理第 ${i+1}/${sentences.length} 个句子（并行结果）`);

      if (!settled || settled.status === 'rejected') {
        console.error("逐句调用 Dify 失败:", (settled as PromiseRejectedResult)?.reason);
        appendDifyErrorToContainer(resultContainer, (settled as PromiseRejectedResult)?.reason);
        return;
      }

      const data = (settled as PromiseFulfilledResult<any>).value;
      if (data === null) return;
      hit += appendDifyDataToContainer(resultContainer, data, collectHighlight, s);
      },
      DIFY_INITIAL_CONCURRENCY,
      DIFY_MIN_CONCURRENCY
    );

    // 先出结果，再批量高亮
    const uniqueHighlightTexts = Array.from(new Set(highlightCandidates));
    if (loadingStatus) {
      loadingStatus.textContent = `结果已返回，正在批量高亮 ${uniqueHighlightTexts.length} 处…`;
    }
    for (let i = 0; i < uniqueHighlightTexts.length; i++) {
      const errorText = uniqueHighlightTexts[i];
      if (loadingProgress) {
        loadingProgress.textContent = `高亮进度 ${i + 1}/${uniqueHighlightTexts.length}`;
      }
      try {
        await highlightErrorInWord(errorText);
      } catch (e) {
        console.error("高亮错误失败:", e);
      }
    }

    // 审校完成，切换到主页面显示最终结果
    if (loadingView) loadingView.style.display = "none";
    if (mainPage) mainPage.style.display = "block";
    
    // 将 loading 界面的结果复制到主页面
    const mainResultContainer = document.getElementById("dify-result");
    if (mainResultContainer && resultContainer) {
      mainResultContainer.innerHTML = resultContainer.innerHTML;
    }
    
    // 显示审校完成统计信息
    const statusEl = document.getElementById("workflow-result");
    if (statusEl) {
      if (hit > 0) {
        const percent = total > 0 ? Math.round((hit / total) * 100) : 0;
        statusEl.innerHTML = `<span class="workflow-summary">审校完成：错误 ${hit} 处，占比${percent}%，本次扣减 ${deductedChars.toLocaleString()} 字</span>`;
        statusEl.style.color = '#ff4d4f';
      } else {
        statusEl.innerHTML = `<span class="workflow-summary" style="color:#52c41a;">✅ 审校完成：未发现错误，本次扣减 ${deductedChars.toLocaleString()} 字</span>`;
      }
    }
    
    // 重新绑定事件处理器
    setupErrorClickHandlers();
    setupSuggestionClickHandlers();
  } catch (e: any) {
    console.error('startSelectionScan error:', e);
    // 出错时也要切换到主页面
    if (mainPage) mainPage.style.display = "block";
    if (loadingView) loadingView.style.display = "none";
    if (String(e?.message || '').startsWith('QUOTA_INSUFFICIENT:')) {
      return;
    }
    const friendlyMessage = normalizeNetworkErrorMessage(e);
    const statusEl = document.getElementById("workflow-result");
    if (statusEl) { statusEl.textContent = `审校失败: ${friendlyMessage}${deductedChars > 0 ? `（本次已扣减 ${deductedChars.toLocaleString()} 字）` : ''}`; statusEl.style.color = '#c00'; }
  } finally {
    // 恢复审校状态
    isProofreadingInProgress = false;
    updateCheckSelectionButtonState();
    updateFullScanButtonState();
  }
}

// Dify 返回结果的数据结构
interface DifyParsedResult {
  error: string;        // 原文
  suggestions: string;  // 修改结果
  comment: string;      // 说明
}

// 去重并压缩多行注释，避免重复句子多次显示
function uniqueComment(text: string): string {
  const seen = new Set<string>();
  const lines = String(text || "").split(/\r?\n+/).map((l) => l.trim()).filter(Boolean);
  const uniq: string[] = [];
  for (const l of lines) {
    if (seen.has(l)) continue;
    seen.add(l);
    uniq.push(l);
  }
  return uniq.join("\n");
}

// 解析 Dify 的输出为结构化 JSON 数据
function parseDifyOutput(answer: string): DifyParsedResult {
  const result: DifyParsedResult = {
    error: "",
    suggestions: "",
    comment: ""
  };

  // 先标准化 End 标记，兼容大小写及空格
  const text = (answer || "").replace(/【\s*end\s*】/gi, "【end】");
  
  try {
    // 匹配 【原文】: 在【修改结果】或结尾前的内容（忽略大小写）
    const errorMatch = text.match(/【原文】\s*[：:]\s*([\s\S]*?)(?=【修改结果】|$)/i);
    if (errorMatch) {
      result.error = errorMatch[1].trim();
    }
    
    // 匹配 【修改结果】: 在【说明】或结尾前的内容（忽略大小写）
    const suggestionsMatch = text.match(/【修改结果】\s*[：:]\s*([\s\S]*?)(?=【说明】|$)/i);
    if (suggestionsMatch) {
      result.suggestions = suggestionsMatch[1].trim();
    }
    
    // 匹配 【说明】: 直到【end】或结尾；允许大小写并容忍尾随标点
    const commentMatch = text.match(/【说明】\s*[：:]\s*([\s\S]*?)(?=【end】[\s\S]*$|$)/i);
    if (commentMatch) {
      result.comment = uniqueComment(commentMatch[1].trim());
    }
    
    console.log("解析后的 Dify 结果:", result);
  } catch (e) {
    console.error("解析 Dify 输出时出错:", e);
  }
  
  return result;
}

// 解析为多条结果：同一段 Answer 中可能包含多处“【原文】/【修改结果】/【说明】”块
function parseDifyOutputAll(answer: string): DifyParsedResult[] {
  const items: DifyParsedResult[] = [];
  if (!answer || typeof answer !== "string") return items;

  // 标准化 End 标记，兼容大小写及空格
  const text = answer.replace(/【\s*end\s*】/gi, "【end】");
  try {
    // 优先匹配包含编号的多块，如：1.【原文】... 2.【修改结果】... 3.【说明】...【end】
    const re = /(?:\d+\s*[.、])?\s*【原文】\s*[：:]\s*([\s\S]*?)\s*【修改结果】\s*[：:]\s*([\s\S]*?)\s*【说明】\s*[：:]\s*([\s\S]*?)(?:【end】[\s\S]*?$|$)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      items.push({
        error: (m[1] || "").trim(),
        suggestions: (m[2] || "").trim(),
        comment: uniqueComment((m[3] || "").trim()),
      });
    }

    // 若未匹配到多块，尝试按编号切片后单独解析（兼容回复形如“1. ... 2. ... 3. ...”）
    if (items.length === 0) {
      const segments = text.split(/\n\s*(?=\d+\s*[.、])/); // 以编号起始行切分
      for (const seg of segments) {
        const parsed = parseDifyOutput(seg);
        if (parsed.error || parsed.suggestions || parsed.comment) {
          items.push(parsed);
        }
      }
    }

    // 兜底：至少返回一条可解析内容
    if (items.length === 0) {
      const single = parseDifyOutput(answer);
      if (single.error || single.suggestions || single.comment) items.push(single);
    }
  } catch (e) {
    console.error("解析 Dify 多条输出时出错:", e);
  }
  // 去重：避免同一条因不同分支重复加入
  const uniq: DifyParsedResult[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const key = `${it.error}|||${it.suggestions}|||${it.comment}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniq.push(it);
  }
  return uniq;
}

function formatDifyResult(data: any): string {
  try {
    // Dify chat-messages 返回结构：{ answer: "...", conversation_id: "...", ... }
    if (data?.answer) {
      // 解析 answer 为 JSON 格式
      const parsed = parseDifyOutput(data.answer);
      if (parsed.error) return parsed.error;
      if (parsed.suggestions) return parsed.suggestions;
      if (parsed.comment) return parsed.comment;
      return typeof data.answer === "string" ? data.answer : JSON.stringify(parsed, null, 2);
    }
    // 也支持 workflow 返回：{ data: { outputs: {...} } } 或 { outputs: {...} }
    const outputs = data?.data?.outputs || data?.outputs || data?.result || data;
    if (outputs && typeof outputs === "object") {
      if (outputs.error) return outputs.error;
      if (outputs.answer) return outputs.answer;
      if (outputs.message) return outputs.message;
      if (outputs.text) return outputs.text;
    }
    if (typeof outputs === "string") return outputs;
    return JSON.stringify(outputs, null, 2);
  } catch (_) {
    return JSON.stringify(data, null, 2);
  }
}

// 从 Word 文档提取文本（限制长度以避免超大请求）
async function getDocumentText(maxLen = 4000): Promise<string> {
  return Word.run(async (context) => {
    const paragraphs = context.document.body.paragraphs;
    paragraphs.load("items/text");
    await context.sync();
    const lines: string[] = [];
    for (const p of paragraphs.items) {
      const t = (p?.text || "").trim();
      if (t) lines.push(t);
      const joined = lines.join("\n");
      if (joined.length >= maxLen) {
        return joined.slice(0, maxLen);
      }
    }
    return lines.join("\n");
  });
}

// 转义 HTML，供任务窗格输出使用
function escapeHtml(str: string): string {
  return String(str).replace(/[&<>"']/g, function (c) {
    return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
  });
}

// 规范化用于显示/匹配的文本：去除零宽字符、统一空白
function normalizeDisplayText(str: string): string {
  return String(str || "")
    .replace(/[\u200B\u200C\u200D\uFEFF\u00A0]/g, "")
    .trim();
}
function normalizeMatchText(str: string): string {
  return String(str || "")
    .replace(/[\u200B\u200C\u200D\uFEFF\u00A0]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// 模块级：在 Word 文档中高亮错误文本（红色实线下划线），不插入内容控件
function highlightErrorInWord(errorText: string): Promise<void> {
  if (!errorText) return Promise.resolve();
  return Word.run(function (context) {
    const body = context.document.body;
    body.load("text");
    return context.sync().then(function () {
      const text = body.text;
      const needle = normalizeMatchText(errorText);
      if (!needle) return;
      if (normalizeMatchText(text).indexOf(needle) === -1) return; // 文档内未找到该错误片段
      const docRange = body.getRange("Start").expandTo(body.getRange("End"));
      const found = docRange.search(needle, { matchCase: false, matchWholeWord: false });
      found.load("items");
      return context.sync().then(function () {
        if (found.items.length > 0) {
          const r = found.items[0];
          r.font.color = "black";
          r.font.underline = "Single"; // 红色实线下划线
          r.font.underlineColor = "#e53935";
          r.font.highlightColor = null;

          // 清理落在原文范围内的旧内容控件，避免残留
          r.contentControls.load("items");
          return context.sync().then(function () {
            for (let i = 0; i < r.contentControls.items.length; i++) {
              r.contentControls.items[i].delete(false);
            }
          });
        }
      });
    });
  });
}

