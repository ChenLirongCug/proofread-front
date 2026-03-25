/**
 * Dify API 本地代理中间件
 * 用于处理 /api/dify 请求，直接转发到 Dify API
 * 这是临时解决方案，待后端实现后可以删除
 */

const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

function loadEnvValue(name, fallback = '') {
  try {
    const envPath = path.resolve(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      const parsed = dotenv.parse(fs.readFileSync(envPath));
      if (typeof parsed[name] === 'string' && parsed[name].trim()) {
        return parsed[name].trim();
      }
    }
  } catch (error) {
    console.warn('[Dify Proxy] 读取 .env 失败:', error.message);
  }
  const value = process.env[name] || fallback;
  return typeof value === 'string' ? value.trim() : value;
}

module.exports = (req, res) => {
  // 只处理 Dify 相关的请求
  if (!req.url.startsWith('/api/dify/')) {
    return null; // 让其他代理处理
  }

  console.log('[Dify Proxy] 拦截请求:', req.method, req.url);

  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  // 收集请求体
  let body = '';
  req.on('data', chunk => {
    body += chunk;
  });

  req.on('end', async () => {
    try {
      const payload = JSON.parse(body);
      console.log('[Dify Proxy] 请求体:', payload);

      // Dify API 配置
      const difyUrl = loadEnvValue('DIFY_WORKFLOW_URL', 'http://127.0.0.1:8080/v1/chat-messages');
      const difyFallbackUrl = loadEnvValue('DIFY_WORKFLOW_FALLBACK_URL', 'http://123.56.67.218:9090/v1/chat-messages');
      const difyApiKey = loadEnvValue('DIFY_API_KEY', '');

      if (!difyApiKey) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'Dify API Key 未配置',
          message: '请在 .env 中设置有效的 DIFY_API_KEY（app- 开头）'
        }));
        return;
      }

      console.log('[Dify Proxy] 转发到 Dify API:', difyUrl);

      async function callDify(targetUrl) {
        return fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${difyApiKey}`
          },
          body: JSON.stringify(payload)
        });
      }

      let difyRes;
      try {
        difyRes = await callDify(difyUrl);
        if (difyRes.status === 404 || difyRes.status >= 500) {
          const preview = await difyRes.text();
          console.warn('[Dify Proxy] 本地目标异常，准备回退远程:', difyRes.status, preview.slice(0, 300));
          difyRes = await callDify(difyFallbackUrl);
        }
      } catch (error) {
        console.warn('[Dify Proxy] 主目标失败，准备回退远程:', error.message);
        difyRes = await callDify(difyFallbackUrl);
      }

      console.log('[Dify Proxy] Dify 响应状态:', difyRes.status);

      if (!difyRes.ok) {
        const errorText = await difyRes.text();
        console.error('[Dify Proxy] Dify 错误:', errorText);
        res.writeHead(difyRes.status, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({ 
          error: 'Dify API Error', 
          status: difyRes.status,
          details: errorText
        }));
        return;
      }

      const data = await difyRes.json();
      console.log('[Dify Proxy] Dify 返回:', data);

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      });
      res.end(JSON.stringify(data));

    } catch (error) {
      console.error('[Dify Proxy] 错误:', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ 
        error: 'Proxy Error',
        message: error.message 
      }));
    }
  });
};
