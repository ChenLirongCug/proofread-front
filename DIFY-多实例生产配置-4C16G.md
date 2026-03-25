# Dify 多实例生产配置（4 vCPU / 16 GiB）

> 目标：在单台 4C16G 远程服务器上，稳定提升吞吐并降低排队延迟。  
> 结论：建议 **2 个 Dify 实例** + **Nginx 统一负载** + **前端只访问一个入口**。

---

## 1. 资源与并发参数（推荐值）

- Dify 实例数：**2**（`dify-1`、`dify-2`）
- 每实例 CPU：**1.4 vCPU**
- 每实例内存：**4 GiB**
- 每实例并发上限：**4**
- 全局并发上限：**8**（2×4）
- 建议前端并发：**8**（不要超过网关总并发）
- 预留给系统/数据库/缓存：约 **8 GiB**

---

## 2. Docker 实例编排（可直接执行）

> 如你当前已有 Dify compose，可按同样方式拆成两个实例目录，端口分别映射 18080/28080。

示例（关键限制项）：

```yaml
services:
  dify1:
    image: langgenius/dify-api:latest
    container_name: dify1
    ports:
      - "18080:80"
    cpus: 1.4
    mem_limit: 4g
    restart: unless-stopped

  dify2:
    image: langgenius/dify-api:latest
    container_name: dify2
    ports:
      - "28080:80"
    cpus: 1.4
    mem_limit: 4g
    restart: unless-stopped
```

> 说明：上面是“可执行骨架”，你需要保留你现有 Dify 必需的环境变量、卷挂载、依赖服务（DB/Redis）。

---

## 3. Nginx 生产配置（负载均衡 + 健康兜底）

将以下内容保存为（示例）：`/etc/nginx/conf.d/dify-upstream.conf`

```nginx
upstream dify_pool {
    least_conn;
    server 127.0.0.1:18080 max_fails=3 fail_timeout=10s max_conns=4;
    server 127.0.0.1:28080 max_fails=3 fail_timeout=10s max_conns=4;
    keepalive 64;
}

server {
    listen 9090;
    server_name _;

    # 简单健康检查
    location = /health {
        access_log off;
        return 200 "ok\n";
        add_header Content-Type text/plain;
    }

    # Dify API 统一入口
    location /v1/ {
        proxy_pass http://dify_pool;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # 推荐超时
        proxy_connect_timeout 10s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;

        # 失败重试（仅网络/网关错误）
        proxy_next_upstream error timeout http_502 http_503 http_504;
        proxy_next_upstream_tries 2;
    }
}
```

---

## 4. 你的前端/代理接入方式（关键）

前端不要直连多个 Dify；统一走你的 Node 代理，再由 Node 指向 Nginx 入口。

`.env` 推荐：

```env
DIFY_WORKFLOW_URL=http://127.0.0.1:9090/v1/chat-messages
# 你已支持多 key，可继续保留：
# DIFY_API_KEYS=app-xxx,app-yyy,app-zzz
```

---

## 5. 上线步骤（最稳）

1. 启动 `dify-1`，确认 `/v1/chat-messages` 可用。  
2. 启动 `dify-2`，确认同样可用。  
3. 配置并重载 Nginx。  
4. 将代理 `DIFY_WORKFLOW_URL` 切到 `:9090`。  
5. 从并发 4 开始压测，逐步拉到 8。  
6. 观察 30 分钟：CPU、内存、429 比例、P95/P99。

---

## 6. 验收阈值（建议）

- 5xx 比例：< 1%
- 429 比例：持续下降（多 key 后应明显改善）
- P95：较单实例下降 20%+（主要是排队时延）
- 主机 CPU：建议长期 < 80%
- 可用内存：建议保留 > 2 GiB

---

## 7. 回滚方案（必须准备）

- 保留旧入口（单实例）配置文件。  
- 若新池异常：将 `DIFY_WORKFLOW_URL` 切回旧地址并重启代理。  
- Nginx 可先临时下线某个故障实例（注释对应 server 并 reload）。

---

## 8. 什么时候升到 3 实例

仅当满足：
- 两实例下 CPU 仍 < 70%，且
- P95 仍因排队明显升高。

否则 4C 机器直接上 3 实例，常见结果是互相争抢导致收益不明显。

---

## 9. 额外建议

- 继续使用你当前已实现的“多 API Key 轮询”。
- 若要再提速，优先优化工作流节点耗时与上游模型响应。
- 建议把 `X-Dify-Key-Suffix`、`X-Dify-Target` 打进日志，便于定位瓶颈来源。
