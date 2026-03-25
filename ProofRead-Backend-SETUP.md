# ProofRead 生产级后端系统部署指南

## 项目概述

这是一个为 ProofRead Word 插件开发的完整生产级后端系统，涵盖：
- ✅ 账号管理（注册、登录、Token 验证）
- ✅ Token 资源管理（10,000 免费额度 + 充值）
- ✅ 微信原生支付集成（Native Pay）
- ✅ 数据库事务控制（并发安全）
- ✅ 缓存优化（Redis）
- ✅ 定时任务（过期订单清理）
- ✅ Docker 容器化部署

## 项目结构

```
ProofRead-Backend/
├── src/
│   ├── app.ts                    # Express 应用入口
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
├── tests/                         # 测试文件夹
├── docs/                          # 文档文件夹
├── package.json                   # npm 依赖配置
├── tsconfig.json                  # TypeScript 编译器配置
├── .env.example                   # 环境变量模板
├── .env                           # 环境变量（复制 .env.example）
├── Dockerfile                     # Docker 镜像构建
├── docker-compose.yml             # Docker 编排（PostgreSQL + Redis + App）
├── init-db.sql                    # 数据库初始化（可选）
├── .gitignore                     # Git 忽略规则
└── README.md                      # 项目文档
```

## 快速开始

### 前置条件
- Node.js 18+
- npm 或 yarn
- PostgreSQL 12+ (本地或 Docker)
- Redis 6+ (本地或 Docker)

### 步骤 1: 克隆项目并安装依赖
```bash
cd ProofRead-Backend
npm install
```

### 步骤 2: 配置环境变量
```bash
cp .env.example .env
# 编辑 .env，填写以下内容：
# DB_HOST=localhost
# DB_PASSWORD=your_password
# REDIS_PASSWORD=your_redis_password
# JWT_SECRET=your_jwt_secret
# WECHAT_MCHID=your_mchid
# WECHAT_APPID=your_appid
# WECHAT_API_KEY=your_api_key
# WECHAT_NOTIFY_URL=https://yourdomain.com/api/payment/wechat-notify
```

### 步骤 3A: 使用 Docker Compose（推荐）
```bash
docker-compose up -d
```

### 步骤 3B: 手动运行（本地开发）
```bash
# 启动 PostgreSQL 和 Redis（需要提前安装）
# 运行数据库初始化
npm run migrate

# 开发模式（自动重启）
npm run dev

# 或生产模式
npm run build
npm start
```

### 步骤 4: 验证服务健康
```bash
curl http://localhost:3001/health
# 返回: {"status": "healthy", ...}
```

## 核心功能

### 1. 用户认证
**注册**: `POST /api/auth/register`
```json
{
  "account": "13800138000",  // 11位手机号
  "password": "Password123"   // 8位以上，需要大小写字母+数字
}
```
返回 userId, JWT token, 10,000 免费 Token

**登录**: `POST /api/auth/login`
```json
{
  "account": "13800138000",
  "password": "Password123"
}
```

### 2. Token 管理
**查询余额**: `GET /api/token/balance`
返回: availableBalance, totalUsed, totalRecharged

**消费历史**: `GET /api/token/logs?pageNum=1&pageSize=20`

### 3. 微信支付
**创建充值订单**: `POST /api/payment/create-order`
```json
{
  "amount": 100  // 金额，单位：元
}
```
返回: 二维码 URL，用户扫码支付

**查询订单状态**: `GET /api/payment/order-status?orderNumber=...`

**取消订单**: `POST /api/payment/cancel-order`

**充值历史**: `GET /api/payment/recharge-history?pageNum=1&pageSize=20`

**微信回调**: `POST /api/payment/wechat-notify`
自动处理微信通知，扣账到用户 Token 账户

## 数据库设计

### 6 张核心表

1. **users** - 用户账号
   - id, account (UNIQUE), password_hash, salt
   - account_status (normal/locked/disabled), lock_until
   - created_at, updated_at

2. **token_accounts** - Token 账户
   - user_id (FK), available_balance, total_used, total_recharged
   - account_status, created_at, updated_at

3. **token_logs** - Token 消费日志
   - user_id, deduction_amount, remaining_balance
   - business_type (proofreading/refund), business_id
   - created_at (审计日志，不可修改)

4. **payment_orders** - 支付订单
   - order_number (UNIQUE), user_id (FK)
   - recharge_amount, token_amount, order_status (pending/success/closed)
   - code_url (二维码), wechat_transaction_id, expired_at
   - created_at, updated_at

5. **recharge_logs** - 充值记录
   - user_id (FK), order_number, recharge_amount, token_amount
   - payment_status (success/closed), wechat_transaction_id
   - created_at

6. **login_logs** - 登录日志
   - user_id (FK), account, ip, device_info
   - login_status (success/failed), created_at

所有表都有完整的索引优化查询性能

## 安全特性

### 密码安全
- SHA3-256 + 每用户随机盐值
- 常量时间比较防时序攻击
- 密码复杂度强制要求：8+ 位，大小写混合，包含数字

### 账号防护
- 登录失败 5 次自动锁定 15 分钟
- Redis 记录失败次数
- 可手动解锁

### 支付安全
- MD5 签名验证（WeChat v2）
- 金额匹配检查防篡改
- 订单状态机确保幂等性
- 事务保证原子性

### 数据库
- 连接池 (min: 2, max: 10)
- 事务隔离级别：READ COMMITTED
- 慢查询告警 (>1000ms)
- 死锁预防：FOR UPDATE 锁

### API
- CORS 配置限制跨域请求
- Helmet 头部安全防护
- 请求体限制 (10MB)
- JWT Bearer token 认证

## 业务规则

| 规则 | 值 |
|------|-----|
| 新用户免费 Token | 10,000 字 |
| Token 转换率 | 1 元 = 10,000 字 |
| 账号锁定时间 | 15 分钟 |
| 登录失败阈值 | 5 次 |
| 支付订单过期 | 15 分钟 |
| 充值风控间隔 | 5 分钟 |
| 待支付订单上限 | 5 个 |
| 大额充值阈值 | 100 元 |

## 环境变量配置

关键环境变量：
- `NODE_ENV`: development/production
- `DB_*`: PostgreSQL 连接信息
- `REDIS_*`: Redis 连接信息
- `JWT_SECRET`: JWT 签名密钥（32+ 位强密钥）
- `WECHAT_*`: 微信商户配置
- `CORS_ORIGIN`: CORS 允许源（生产改为前端域名）

## 监控和维护

### 日志位置
- `./logs/error.log` - 错误日志
- `./logs/combined.log` - 完整日志
- stdout - 实时日志（Docker）

### 性能监控
- 慢查询检测（>1000ms）
- 连接池监控
- Redis 连接状态
- API 响应时间

### 定期维护
- 清理过期订单（自动每分钟）
- Token 日志按月归档
- 数据库备份（PITR）
- 依赖包更新

## 故障排除

### 数据库连接失败
```
错误: 找不到主机
解决: 检查 DB_HOST, DB_PORT, 确保 PostgreSQL 运行中
```

### Redis 连接失败
```
错误: ECONNREFUSED
解决: 检查 REDIS_HOST, REDIS_PORT, 确保 Redis 运行中
```

### WeChat 支付失败
```
错误: WECHAT_API_ERROR
解决: 验证 WECHAT_MCHID, WECHAT_APPID, WECHAT_API_KEY 正确
      确保 WECHAT_NOTIFY_URL 可被微信后台访问（需 HTTPS）
```

### 账号被锁定
```
GET /api/auth/unlock?account=xxx (管理接口，需要后续实现)
或手动删除 Redis 中的 account_lock:xxx key
```

## 扩展性

### 添加新的 API 端点
1. 创建 service 类方法
2. 在 controller 中添加路由处理器
3. 验证 -> 调用 service -> 返回响应
4. 使用 ResponseCode 和 ResponseMessages

### 集成第三方服务
1. 创建 `src/services/{service}.service.ts`
2. 使用 axios 进行 HTTP 调用
3. 错误处理和重试机制
4. 添加日志记录

### 添加定时任务
1. 创建 `src/jobs/{task}.job.ts`
2. 使用 node-cron 定义计划
3. 在 app.ts 中调用 startXXXJob()

## 生产部署清单

- [ ] 更新 JWT_SECRET（强随机密钥）
- [ ] 设置强 PostgreSQL 密码
- [ ] 设置强 Redis 密码
- [ ] 配置 WeChat 生产环境凭证
- [ ] CORS_ORIGIN 改为前端域名
- [ ] NODE_ENV 改为 production
- [ ] SSL/TLS 证书（HTTPS）
- [ ] 日志备份策略
- [ ] 数据库备份计划（每日）
- [ ] 监控告警配置
- [ ] 容量规划和扩容策略

## 技术栈

- **Runtime**: Node.js 18+
- **Language**: TypeScript 5
- **Web Framework**: Express.js 4
- **Database**: PostgreSQL 12+
- **Cache**: Redis 6+
- **Authentication**: JWT (jsonwebtoken)
- **Password**: bcryptjs, SHA3-256
- **Validation**: Joi
- **HTTP**: Axios
- **XML Parser**: xml2js (WeChat)
- **Scheduling**: node-cron
- **Logging**: Winston
- **Container**: Docker, Docker Compose
- **Package Manager**: npm

## 支持和反馈

如有问题或建议，请创建 GitHub Issue 或联系开发团队。

---

**最后更新**: 2024年1月
**版本**: 1.0.0-beta
