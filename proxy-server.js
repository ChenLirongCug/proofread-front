// 简单的代理服务器，用于转发请求到 Dify API
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIFY_API_BASE = 'http://127.0.0.1:8080';
const PORT = 3001;

// 读取 SSL 证书（使用与开发服务器相同的证书）
const certPath = path.join(require('os').homedir(), '.office-addin-dev-certs');
let httpsOptions;

try {
  httpsOptions = {
    key: fs.readFileSync(path.join(certPath, 'localhost.key')),
    cert: fs.readFileSync(path.join(certPath, 'localhost.crt'))
  };
} catch (err) {
  console.error('无法读取 SSL 证书，将使用 HTTP 服务器');
  console.error(err.message);
}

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

  // 收集请求体
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
  });

  req.on('end', () => {
    console.log(`[代理] 收到请求体: ${body.substring(0, 100)}...`);
    
    // 尝试连接真实 API
    const options = {
      hostname: '127.0.0.1',
      port: 8080,
      path: req.url,
      method: req.method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': req.headers.authorization || ''
      },
      timeout: 60000  // 增加到 60 秒超时（Dify 处理需要较长时间）
    };

    if (body) {
      options.headers['Content-Length'] = Buffer.byteLength(body);
    }

    console.log(`[代理] 尝试连接 ${DIFY_API_BASE}${req.url}`);

    let requestCompleted = false;

    const proxyReq = http.request(options, (proxyRes) => {
      if (requestCompleted) return;
      requestCompleted = true;
      
      console.log(`[代理] ✓ 真实API响应: ${proxyRes.statusCode}`);
      
      res.writeHead(proxyRes.statusCode, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });

      proxyRes.pipe(res);
    });

    proxyReq.on('error', (err) => {
      if (requestCompleted) return;
      requestCompleted = true;
      
      console.error(`[代理] ✗ 无法连接真实API: ${err.message}`);
      console.log('[代理] → 使用模拟响应');
      
      // 返回模拟响应
      const mockResponse = {
        answer: "📝 **校对结果**（模拟数据 - API连接失败）\n\n您的文档内容已收到！\n\n⚠️ 无法连接到本地 Dify API 服务器 (localhost:8080)\n错误: " + err.message + "\n\n这是一个模拟响应，用于测试加载项功能。\n\n**下一步：**\n请检查本地 Dify 服务是否已启动。",
        conversation_id: "mock-" + Date.now(),
        message_id: "mock-msg-" + Date.now(),
        mode: "chat",
        created_at: Date.now()
      };
      
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify(mockResponse));
    });

    proxyReq.on('timeout', () => {
      if (requestCompleted) return;
      requestCompleted = true;
      
      console.error('[代理] ✗ 请求超时');
      proxyReq.destroy();
      
      // 返回模拟响应
      const mockResponse = {
        answer: "📝 **校对结果**（模拟数据 - 请求超时）\n\n您的文档内容已收到！\n\n⚠️ 本地 Dify API 服务器响应超时 (localhost:8080)\n\n这可能是因为：\n- 本地服务负载较高\n- 模型处理耗时较长\n- 服务尚未完全就绪\n\n**建议：**\n稍后重试或检查本地 Dify 服务状态。",
        conversation_id: "mock-timeout-" + Date.now(),
        message_id: "mock-msg-" + Date.now(),
        mode: "chat",
        created_at: Date.now()
      };
      
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify(mockResponse));
    });

    if (body) {
      proxyReq.write(body);
    }
    proxyReq.end();
  });
};

// 创建服务器
let server;
if (httpsOptions) {
  server = https.createServer(httpsOptions, requestHandler);
  console.log(`\n🔒 HTTPS 代理服务器启动在 https://localhost:${PORT}`);
} else {
  server = http.createServer(requestHandler);
  console.log(`\n⚠️  HTTP 代理服务器启动在 http://localhost:${PORT}`);
}

server.listen(PORT, () => {
  console.log(`✅ 代理服务器运行中，将请求转发到 ${DIFY_API_BASE}`);
  console.log(`   使用方式: https://localhost:${PORT}/v1/chat-messages`);
  console.log(`\n按 Ctrl+C 停止服务器\n`);
});

// 优雅关闭
process.on('SIGINT', () => {
  console.log('\n\n正在关闭代理服务器...');
  server.close(() => {
    console.log('代理服务器已关闭');
    process.exit(0);
  });
});
