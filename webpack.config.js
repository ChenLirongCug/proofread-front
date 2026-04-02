/* eslint-disable no-undef */

const devCerts = require("office-addin-dev-certs");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const webpack = require("webpack");
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const urlDev = "https://localhost:3000/";
const urlProd = "https://www.md-yk.com/";

async function getHttpsOptions() {
  const httpsOptions = await devCerts.getHttpsServerOptions();
  return { ca: httpsOptions.ca, key: httpsOptions.key, cert: httpsOptions.cert };
}

function loadEnvFileValues() {
  try {
    const envPath = path.resolve(__dirname, ".env");
    if (!fs.existsSync(envPath)) return {};
    return dotenv.parse(fs.readFileSync(envPath));
  } catch (error) {
    console.warn("[Config] 读取 .env 文件失败:", error.message);
    return {};
  }
}

function loadBackendEnvFileValues() {
  try {
    const backendEnvPath = path.resolve(__dirname, "..", "ProofRead-Backend - 副本", ".env");
    if (!fs.existsSync(backendEnvPath)) return {};
    return dotenv.parse(fs.readFileSync(backendEnvPath));
  } catch (error) {
    console.warn("[Config] 读取后端 .env 文件失败:", error.message);
    return {};
  }
}

module.exports = async (env, options) => {
  // Load environment variables from .env file
  dotenv.config({ override: true });
  const envFileValues = loadEnvFileValues();
  const backendEnvFileValues = loadBackendEnvFileValues();
  const getEnvValue = (name, fallback = "") => {
    const value = envFileValues[name] ?? backendEnvFileValues[name] ?? process.env[name] ?? fallback;
    return typeof value === "string" ? value.trim() : value;
  };
  const backendApiUrl = getEnvValue('BACKEND_API_URL', 'http://localhost:3001');
  
  const dev = options.mode === "development";
  const config = {
    devtool: "source-map",
    entry: {
      polyfill: ["core-js/stable", "regenerator-runtime/runtime"],
      taskpane: ["./src/taskpane/taskpane.ts", "./src/taskpane/taskpane.html"],
      commands: "./src/commands/commands.ts",
    },
    output: {
      clean: true,
    },
    resolve: {
      extensions: [".ts", ".html", ".js"],
      fallback: {
        "os": require.resolve("os-browserify/browser"),
        "fs": false
      }
    },
    module: {
      rules: [
        {
          test: /\.ts$/,
          exclude: /node_modules/,
          use: {
            loader: "babel-loader"
          },
        },
        {
          test: /\.html$/,
          exclude: /node_modules/,
          use: "html-loader",
        },
        {
          test: /\.css$/,
          use: ["style-loader", "css-loader"],
        },
        {
          test: /\.(png|jpg|jpeg|gif|ico)$/,
          type: "asset/resource",
          generator: {
            filename: "assets/[name][ext][query]",
          },
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        filename: "taskpane.html",
        template: "./src/taskpane/taskpane.html",
        chunks: ["polyfill", "taskpane"],
        inject: "body",
        scriptLoading: "defer",
      }),
      new CopyWebpackPlugin({
        patterns: [
          {
            from: "assets/*",
            to: "assets/[name][ext][query]",
          },
          {
            from: "manifest*.xml",
            to: "[name]" + "[ext]",
            transform(content) {
              if (dev) {
                return content;
              } else {
                return content.toString().replace(new RegExp(urlDev, "g"), urlProd);
              }
            },
          },
        ],
      }),
      new HtmlWebpackPlugin({
        filename: "commands.html",
        template: "./src/commands/commands.html",
        chunks: ["polyfill", "commands"],
        inject: "body",
        scriptLoading: "defer",
      }),
    ],
    devServer: {
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      server: {
        type: "https",
        options: await getHttpsOptions(),
      },
      port: process.env.npm_package_config_dev_server_port || 3000,
      proxy: [
        // Dify 知识库 Dataset API 代理
        {
          context: ['/api/dify/dataset'],
          target: getEnvValue('DIFY_DATASET_URL', 'http://127.0.0.1:8080'),
          changeOrigin: true,
          secure: false,
          logLevel: 'debug',
          pathRewrite: { '^/api/dify/dataset': '/v1' },
          onProxyReq: (proxyReq, req, res) => {
            console.log('[Dataset Proxy] 请求:', req.method, req.url);
            const latestEnvValues = loadEnvFileValues();
            const latestBackendEnvValues = loadBackendEnvFileValues();
            const datasetApiKey =
              (latestEnvValues['DIFY_DATASET_API_KEY'] || '').trim() ||
              (latestBackendEnvValues['DIFY_DATASET_API_KEY'] || '').trim() ||
              getEnvValue('DIFY_DATASET_API_KEY', '') ||
              getEnvValue('DIFY_API_KEY', '');
            if (!datasetApiKey) {
              console.warn('[Dataset Proxy] 未配置 DIFY_DATASET_API_KEY，目标接口可能返回 401');
            } else if (datasetApiKey.startsWith('app-')) {
              console.warn('[Dataset Proxy] 当前使用的是 app- 前缀 Key，Dataset API 可能返回 401。请改用知识库 API Key（非 app-）。');
            }
            proxyReq.setHeader('Authorization', `Bearer ${datasetApiKey}`);
          },
          onError: (err, req, res) => {
            console.error('[Dataset Proxy] 代理错误:', err.message);
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Dify Dataset API 代理失败', message: err.message }));
          }
        },
        // 其他 API 请求代理到后端
        {
          context: ['/api/auth', '/api/token', '/api/payment', '/api/wxpay', '/api/system', '/api/debug', '/api/dify/batch-proofread', '/api/dify/backend-chat'],
          target: backendApiUrl,
          changeOrigin: true,
          secure: false,
          logLevel: 'debug',
          onProxyReq: (proxyReq, req, res) => {
            console.log('[Proxy] 后端API请求:', req.method, req.url, '-> ' + backendApiUrl + req.url);
            // 确保 Authorization 头被正确转发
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
      // Dify 控制台 API 代理（开发环境专用）
      // 负责自动登录 Dify 控制台、缓存 token，并转发 /api/dify/console/* → /console/api/*
      setupMiddlewares: (middlewares, devServer) => {
        const http = require('http');
        const https = require('https');
        let consoleSession = { accessToken: '', csrfToken: '', expiry: 0 };
        const difyWorkflowUrl = getEnvValue('DIFY_WORKFLOW_URL', 'http://127.0.0.1:8080/v1/chat-messages');
        const difyWorkflowFallbackUrl = getEnvValue('DIFY_WORKFLOW_FALLBACK_URL', 'http://123.56.67.218:9090/v1/chat-messages');
        const parseApiKeys = () => {
          const fromList = getEnvValue('DIFY_API_KEYS', '');
          const fromSingle = getEnvValue('DIFY_API_KEY', '');
          const keys = [
            ...String(fromList || '').split(/[\s,;|]+/g).map(s => s.trim()).filter(Boolean),
            ...(fromSingle ? [fromSingle] : []),
          ];
          return Array.from(new Set(keys));
        };
        const difyApiKeys = parseApiKeys();
        let difyKeyCursor = 0;
        const allowDifyMockFallback = getEnvValue('DIFY_ALLOW_MOCK_FALLBACK', 'false').toLowerCase() === 'true';

        function pickRoundRobinKeys() {
          if (!difyApiKeys.length) return [];
          const start = difyKeyCursor;
          difyKeyCursor = (difyKeyCursor + 1) % difyApiKeys.length;
          const ordered = [];
          for (let i = 0; i < difyApiKeys.length; i++) {
            ordered.push(difyApiKeys[(start + i) % difyApiKeys.length]);
          }
          return ordered;
        }

        function createDifyMockResponse(reason, reqBody) {
          const queryPreview = (() => {
            try {
              const parsed = reqBody?.length ? JSON.parse(reqBody.toString('utf8')) : {};
              return typeof parsed.query === 'string' ? parsed.query.slice(0, 80) : '（无 query）';
            } catch {
              return '（请求体无法解析）';
            }
          })();

          return {
            answer:
              `【原文】：${queryPreview}\n` +
              `【修改结果】：本地 Dify 工作流暂时超时，当前返回的是开发环境兜底结果。\n` +
              `【说明】：${reason}。请检查本地 Dify 容器、模型配置或稍后重试。\n【end】`,
            conversation_id: `mock-timeout-${Date.now()}`,
            message_id: `mock-message-${Date.now()}`,
            mode: 'advanced-chat',
            created_at: Math.floor(Date.now() / 1000),
            debug: {
              fallback: 'mock',
              reason,
            },
          };
        }

        // Dify 1.13 advanced-chat 的 blocking 模式有 bug（返回 SSE 但只发 ping 就挂起），
        // 因此统一使用 streaming 模式，然后在代理层解析 SSE 事件并拼装 JSON 响应。
        function forwardDifyWorkflowRequest(targetUrl, req, bodyBuf, apiKey) {
          const url = new URL(targetUrl);
          const client = url.protocol === 'https:' ? https : http;

          // 强制使用 streaming 模式
          let parsedBody;
          try {
            parsedBody = bodyBuf.length > 0 ? JSON.parse(bodyBuf.toString('utf8')) : {};
          } catch { parsedBody = {}; }
          parsedBody.response_mode = 'streaming';
          const newBodyBuf = Buffer.from(JSON.stringify(parsedBody), 'utf8');

          const headers = {
            'content-type': 'application/json',
            'accept': 'text/event-stream',
            'Authorization': `Bearer ${apiKey}`,
            'content-length': String(newBodyBuf.length)
          };

          return new Promise((resolve, reject) => {
            const proxyReq = client.request({
              hostname: url.hostname,
              port: parseInt(url.port || (url.protocol === 'https:' ? '443' : '80')),
              path: `${url.pathname}${url.search}`,
              method: req.method,
              headers,
              timeout: 25000,
            }, (proxyRes) => {
              const contentType = proxyRes.headers['content-type'] || '';

              // 如果不是 SSE（例如 Dify 直接返回 JSON 错误），走原逻辑
              if (!contentType.includes('text/event-stream')) {
                const chunks = [];
                proxyRes.on('data', (chunk) => chunks.push(chunk));
                proxyRes.on('end', () => {
                  resolve({
                    statusCode: proxyRes.statusCode || 500,
                    headers: proxyRes.headers || {},
                    bodyBuf: Buffer.concat(chunks),
                  });
                });
                return;
              }

              // 解析 SSE 事件流，拼装最终的 blocking 模式响应
              let buffer = '';
              let answer = '';
              let conversationId = '';
              let messageId = '';
              let createdAt = 0;
              let metadata = {};
              let hasError = false;
              let errorMsg = '';

              proxyRes.on('data', (chunk) => {
                buffer += chunk.toString('utf8');
                // 逐行解析 SSE
                const lines = buffer.split('\n');
                buffer = lines.pop(); // 保留未完成的行
                for (const line of lines) {
                  if (!line.startsWith('data: ')) continue;
                  try {
                    const evt = JSON.parse(line.slice(6));
                    if (evt.conversation_id) conversationId = evt.conversation_id;
                    if (evt.message_id) messageId = evt.message_id;
                    if (evt.created_at) createdAt = evt.created_at;

                    if (evt.event === 'message' || evt.event === 'agent_message') {
                      answer += evt.answer || '';
                    } else if (evt.event === 'message_end') {
                      if (evt.metadata) metadata = evt.metadata;
                    } else if (evt.event === 'error') {
                      hasError = true;
                      errorMsg = evt.message || evt.code || 'Unknown Dify error';
                    }
                  } catch { /* ignore parse errors for non-JSON lines */ }
                }
              });

              proxyRes.on('end', () => {
                if (hasError) {
                  resolve({
                    statusCode: 500,
                    headers: { 'content-type': 'application/json' },
                    bodyBuf: Buffer.from(JSON.stringify({ error: errorMsg })),
                  });
                  return;
                }
                // 构造类似 blocking 模式的 JSON 响应
                const result = {
                  answer,
                  conversation_id: conversationId,
                  message_id: messageId,
                  mode: 'advanced-chat',
                  created_at: createdAt,
                  metadata,
                };
                console.log(`[Dify Proxy] SSE→JSON 转换完成: answer长度=${answer.length}, conversation=${conversationId}`);
                resolve({
                  statusCode: 200,
                  headers: { 'content-type': 'application/json' },
                  bodyBuf: Buffer.from(JSON.stringify(result)),
                });
              });
            });

            proxyReq.on('error', reject);
            proxyReq.on('timeout', () => {
              const err = new Error(`请求超时(25s): ${targetUrl}`);
              err.isTimeout = true;
              proxyReq.destroy(err);
            });
            proxyReq.write(newBodyBuf);
            proxyReq.end();
          });
        }

        const difyWorkflowMiddleware = (req, res, next) => {
          if (!req.url || !req.url.startsWith('/api/dify/chat-messages')) return next();

          // CORS 预检请求直接响应
          if (req.method === 'OPTIONS') {
            res.writeHead(204, {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Methods': 'POST, OPTIONS',
              'Access-Control-Allow-Headers': 'Content-Type, Authorization',
              'Access-Control-Max-Age': '86400',
            });
            res.end();
            return;
          }

          console.log('[Dify Proxy] 收到请求:', req.method, req.url);
          if (!difyApiKeys.length) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              error: 'Dify API Key 未配置',
              message: '请在 .env 中设置 DIFY_API_KEYS（多个 key 用逗号或空格分隔）或 DIFY_API_KEY'
            }));
            return;
          }
          const chunks = [];
          req.on('data', (chunk) => chunks.push(chunk));
          req.on('end', async () => {
            const bodyBuf = Buffer.concat(chunks);
            const targets = [difyWorkflowUrl];
            if (difyWorkflowFallbackUrl && difyWorkflowFallbackUrl !== difyWorkflowUrl) {
              targets.push(difyWorkflowFallbackUrl);
            }
            const orderedKeys = pickRoundRobinKeys();

            let lastError = null;
            for (let t = 0; t < targets.length; t++) {
              const target = targets[t];
              const isFallback = t > 0;
              for (let k = 0; k < orderedKeys.length; k++) {
                const apiKey = orderedKeys[k];
                try {
                  console.log(`[Dify Proxy] ${isFallback ? '回退' : '主'}目标: ${target}，尝试 key #${k + 1}/${orderedKeys.length}`);
                  const response = await forwardDifyWorkflowRequest(target, req, bodyBuf, apiKey);

                  // 这些状态通常可通过切换 key 或切换目标恢复
                  const retriableStatus = [401, 403, 404, 429];
                  const shouldRetryWithAnother = retriableStatus.includes(response.statusCode) || response.statusCode >= 500;
                  if (shouldRetryWithAnother) {
                    const responseText = response.bodyBuf.toString('utf8').slice(0, 300);
                    lastError = new Error(`目标返回 ${response.statusCode}: ${responseText}`);
                    console.warn(`[Dify Proxy] ${isFallback ? '回退' : '主'}目标异常，继续尝试下一个 key/目标:`, lastError.message);
                    continue;
                  }

                  console.log(`[Dify Proxy] ${isFallback ? '回退' : '主'}目标响应:`, response.statusCode);
                  res.writeHead(response.statusCode, {
                    'Content-Type': response.headers['content-type'] || 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'X-Dify-Target': target,
                    'X-Dify-Key-Suffix': apiKey ? apiKey.slice(-6) : 'EMPTY'
                  });
                  res.end(response.bodyBuf);
                  return;
                } catch (error) {
                  lastError = error;
                  const isConnRefused = error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND';
                  const isTimeout = error.isTimeout || /超时|timeout/i.test(error.message || '');
                  if (isConnRefused) {
                    // 连接拒绝：目标不可用，跳出整个 key 循环，直接尝试下一目标
                    console.warn(`[Dify Proxy] ${isFallback ? '回退' : '主'}目标连接失败:`, error.message);
                    break;
                  }
                  if (isTimeout) {
                    // 超时：换下一个 key 重试
                    console.warn(`[Dify Proxy] key #${k + 1} 超时，切换到下一个 key:`, error.message);
                    continue;
                  }
                  console.warn(`[Dify Proxy] key #${k + 1} 请求失败（将继续尝试其他 key/目标）:`, error.message);
                  continue;
                }
              }
            }

            console.error('[Dify Proxy] 所有目标均失败:', lastError?.message || '未知错误');
            const fallbackReason = lastError?.message || '未知错误';
            if (allowDifyMockFallback) {
              const mockResponse = createDifyMockResponse(fallbackReason, bodyBuf);
              res.writeHead(200, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'X-Dify-Target': 'mock-fallback',
                'X-Dify-Fallback-Reason': encodeURIComponent(fallbackReason.slice(0, 120))
              });
              res.end(JSON.stringify(mockResponse));
              return;
            }

            res.writeHead(502, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
              'X-Dify-Target': 'all-targets-failed'
            });
            res.end(JSON.stringify({
              error: 'Dify 上游不可用',
              message: fallbackReason,
              suggestion: '请检查 DIFY_WORKFLOW_URL、DIFY_API_KEYS、以及 Dify/Nginx 上游健康状态'
            }));
          });
        };
  async function getDifyConsoleSession() {
          if (consoleSession.accessToken && Date.now() < consoleSession.expiry) {
            return consoleSession;
          }
          const difyUrl = new URL(getEnvValue('DIFY_DATASET_URL', 'http://127.0.0.1:8080'));
          const email = getEnvValue('DIFY_CONSOLE_EMAIL', '');
          const password = getEnvValue('DIFY_CONSOLE_PASSWORD', '');
          if (!email || !password) throw new Error('DIFY_CONSOLE_EMAIL / DIFY_CONSOLE_PASSWORD not set in .env');
          return new Promise((resolve, reject) => {
            const bodyBuf = Buffer.from(JSON.stringify({
              email,
              password: Buffer.from(password).toString('base64'),
              language: 'zh-Hans',
              remember_me: true
            }));
            const req = http.request({
              hostname: difyUrl.hostname,
              port: parseInt(difyUrl.port || '80'),
              path: '/console/api/login',
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Content-Length': bodyBuf.length,
                'Accept': 'application/json'
              }
            }, (res) => {
              let data = '';
              res.on('data', c => data += c);
              res.on('end', () => {
                if (res.statusCode !== 200) {
                  return reject(new Error(`Dify console login failed: ${res.statusCode} ${data.slice(0, 200)}`));
                }
                const cookies = {};
                for (const c of (res.headers['set-cookie'] || [])) {
                  const m = c.match(/^([^=]+)=([^;]+)/);
                  if (m) cookies[m[1]] = m[2];
                }
                consoleSession = {
                  accessToken: cookies['access_token'] || '',
                  csrfToken: cookies['csrf_token'] || '',
                  expiry: Date.now() + 55 * 60 * 1000
                };
                console.log('[Console Proxy] Dify 控制台 session 已刷新');
                resolve(consoleSession);
              });
            });
            req.on('error', reject);
            req.write(bodyBuf);
            req.end();
          });
        }
        const consoleProxyMiddleware = async (req, res, next) => {
          if (!req.url || !req.url.startsWith('/api/dify/console')) return next();
          const relPath = req.url.replace(/^\/api\/dify\/console/, '') || '/';
          try {
            const session = await getDifyConsoleSession();
            const difyUrl = new URL(getEnvValue('DIFY_DATASET_URL', 'http://127.0.0.1:8080'));
            const targetPath = '/console/api' + relPath;
            const chunks = [];
            req.on('data', chunk => chunks.push(chunk));
            req.on('end', () => {
              const bodyBuf = Buffer.concat(chunks);
              const forwardHeaders = {
                'content-type': req.headers['content-type'] || 'application/json',
                'accept': req.headers['accept'] || 'application/json',
                'cookie': `access_token=${session.accessToken}; csrf_token=${session.csrfToken}`,
                'x-csrf-token': session.csrfToken,
                'host': `${difyUrl.hostname}:${difyUrl.port || 80}`,
                'origin': `${difyUrl.protocol}//${difyUrl.host}`,
              };
              if (bodyBuf.length > 0) forwardHeaders['content-length'] = String(bodyBuf.length);
              const proxyReq = http.request({
                hostname: difyUrl.hostname,
                port: parseInt(difyUrl.port || '80'),
                path: targetPath,
                method: req.method,
                headers: forwardHeaders
              }, (proxyRes) => {
                const responseHeaders = { ...proxyRes.headers };
                delete responseHeaders['transfer-encoding'];
                res.writeHead(proxyRes.statusCode || 500, responseHeaders);
                proxyRes.pipe(res, { end: true });
              });
              proxyReq.on('error', (e) => {
                console.error('[Console Proxy] 转发错误:', e.message);
                if (!res.headersSent) { res.writeHead(502); res.end(JSON.stringify({ error: e.message })); }
              });
              if (bodyBuf.length > 0) proxyReq.write(bodyBuf);
              proxyReq.end();
            });
          } catch (e) {
            console.error('[Console Proxy] 认证错误:', e.message);
            if (!res.headersSent) { res.writeHead(503); res.end(JSON.stringify({ error: 'Console auth failed', message: e.message })); }
          }
        };
        middlewares.unshift(difyWorkflowMiddleware);
        middlewares.unshift(consoleProxyMiddleware);
        return middlewares;
      },
    },
  };

  return config;
};
