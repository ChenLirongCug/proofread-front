# HTTPS 配置部署指南

## 问题原因
Office Add-in 通过 HTTPS 加载（https://localhost:3000），浏览器安全策略禁止混合内容（HTTP 请求），因此无法连接 http://123.56.67.218:3001。

## 解决方案：配置 Nginx HTTPS 反向代理

### 步骤1：安装 Nginx（如果未安装）
```bash
ssh root@123.56.67.218
sudo apt update
sudo apt install nginx -y
```

### 步骤2：安装 SSL 证书（Let's Encrypt 免费证书）
```bash
# 安装 Certbot
sudo apt install certbot python3-certbot-nginx -y

# 申请证书（自动配置 Nginx）
sudo certbot --nginx -d www.md-yk.com -d md-yk.com

# 按提示输入邮箱，同意服务条款
# 选择: 2) Redirect - Make all requests redirect to secure HTTPS
```

### 步骤3：配置 Nginx 反向代理
```bash
# 创建配置文件
sudo nano /etc/nginx/sites-available/proofread

# 粘贴 nginx-config.conf 的内容（已生成在本地）
# 保存后创建软链接
sudo ln -s /etc/nginx/sites-available/proofread /etc/nginx/sites-enabled/

# 删除默认配置（可选）
sudo rm /etc/nginx/sites-enabled/default

# 测试配置
sudo nginx -t

# 重启 Nginx
sudo systemctl restart nginx
```

### 步骤4：确保后端服务运行
```bash
cd /root/proofread-backend
pm2 status

# 如果未运行
npm run build
pm2 start ecosystem.config.js
pm2 save
```

### 步骤5：配置防火墙
```bash
# 允许 HTTPS 流量
sudo ufw allow 443/tcp
sudo ufw allow 80/tcp

# 可选：禁止外部直接访问 3001
sudo ufw deny 3001/tcp
```

### 步骤6：验证 HTTPS
```bash
# 测试证书
curl https://www.md-yk.com/api/health

# 检查 SSL
openssl s_client -connect www.md-yk.com:443 -servername www.md-yk.com
```

## 前端配置
已修改 `src/taskpane/taskpane.ts`:
```typescript
const API_BASE_URL = 'https://www.md-yk.com';
```

## 重新构建并测试
```bash
# 在本地项目目录
npm run build:dev
# 按 F5 重新启动调试
```

## 证书自动续期
Let's Encrypt 证书 90 天过期，Certbot 会自动续期：
```bash
# 测试续期
sudo certbot renew --dry-run

# 查看定时任务
sudo systemctl list-timers | grep certbot
```

## 故障排查
1. **端口 443 未开放**：
   ```bash
   sudo netstat -tlnp | grep :443
   ```

2. **DNS 未解析**：
   ```bash
   nslookup www.md-yk.com
   # 应返回 123.56.67.218
   ```

3. **Nginx 错误日志**：
   ```bash
   sudo tail -f /var/log/nginx/proofread_error.log
   ```

4. **后端未运行**：
   ```bash
   pm2 logs proofread-backend
   ```

## 测试 API 端点
```bash
# 登录
curl -X POST https://www.md-yk.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"123456"}'

# 余额查询（需要 token）
curl https://www.md-yk.com/api/token/balance \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## 微信支付回调 URL
确保在微信商户平台配置：
```
https://www.md-yk.com/api/wxpay/callback
```

## 备注
- 本地开发环境使用 HTTPS (localhost:3000)
- 生产后端使用 HTTPS (www.md-yk.com)
- Nginx 作为反向代理处理 SSL/TLS
- Node.js 后端仍运行在 HTTP 3001 端口（内网）
