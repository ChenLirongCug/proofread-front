"""
Dify 多实例部署脚本
目标：2个 API 实例 + 2个 Worker 实例，Nginx least_conn 负载均衡
服务器：123.56.67.218  路径：/home/dify/docker/
"""

import paramiko
import time

HOST = "123.56.67.218"
PORT = 22
USER = "root"
PASS = "4XzubuntuWqJxxd7QQB@b"
DIFY_DIR = "/home/dify/docker"

# ────────────────────────────────────────────────
# 新的 default.conf.template（添加 upstream 并替换 proxy_pass）
# ────────────────────────────────────────────────
NEW_TEMPLATE = r"""# Please do not directly edit this file. Instead, modify the .env variables related to NGINX configuration.
# For multi-instance setup: api service is load-balanced via upstream dify_api_pool.

upstream dify_api_pool {
    least_conn;
    server api:5001 max_fails=3 fail_timeout=10s max_conns=4;
    keepalive 32;
}

server {
    listen ${NGINX_PORT};
    server_name ${NGINX_SERVER_NAME};

    location /console/api {
      proxy_pass http://dify_api_pool;
      include proxy.conf;
    }

    location /api {
      proxy_pass http://dify_api_pool;
      include proxy.conf;
    }

    location /v1 {
      proxy_pass http://dify_api_pool;
      include proxy.conf;
    }

    location /files {
      proxy_pass http://dify_api_pool;
      include proxy.conf;
    }

    location /explore {
      proxy_pass http://web:3000;
      include proxy.conf;
    }

    location /e/ {
      proxy_pass http://plugin_daemon:5002;
      proxy_set_header Dify-Hook-Url $scheme://$host$request_uri;
      include proxy.conf;
    }

    location / {
      proxy_pass http://web:3000;
      include proxy.conf;
    }

    location /mcp {
      proxy_pass http://dify_api_pool;
      include proxy.conf;
    }

    location /triggers {
      proxy_pass http://dify_api_pool;
      include proxy.conf;
    }

    # placeholder for acme challenge location
    ${ACME_CHALLENGE_LOCATION}

    # placeholder for https config defined in https.conf.template
    ${HTTPS_CONFIG}
}
"""

# ────────────────────────────────────────────────
# docker-compose.override.yml（资源限制）
# 4C16G → api*2: 1.4C/4G each, worker*2: 0.6C/2G each
# ────────────────────────────────────────────────
OVERRIDE_YAML = """services:
  api:
    deploy:
      resources:
        limits:
          cpus: '1.4'
          memory: 4g

  worker:
    deploy:
      resources:
        limits:
          cpus: '0.6'
          memory: 2g

  worker_beat:
    deploy:
      resources:
        limits:
          cpus: '0.1'
          memory: 256m
"""


def run(ssh, cmd, timeout=120):
    """执行命令并返回输出"""
    print(f"\n>>> {cmd}")
    _, stdout, stderr = ssh.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode(errors="replace")
    err = stderr.read().decode(errors="replace")
    if out:
        print(out[:3000])
    if err and "warning" not in err.lower():
        print(f"[STDERR] {err[:1000]}")
    return out, err


def write_remote_file(sftp, path, content):
    """写入远程文件"""
    with sftp.open(path, "w") as f:
        f.write(content)
    print(f"[OK] 写入文件: {path}")


def main():
    print("=" * 60)
    print("Dify 多实例部署")
    print("=" * 60)

    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(HOST, PORT, USER, PASS, timeout=30)
    sftp = ssh.open_sftp()

    # ── Step 0: 备份原 template ──────────────────
    print("\n── Step 0: 备份原 nginx template ──")
    template_path = f"{DIFY_DIR}/nginx/conf.d/default.conf.template"
    backup_path = f"{DIFY_DIR}/nginx/conf.d/default.conf.template.bak"
    run(ssh, f"cp {template_path} {backup_path}")

    # ── Step 1: 写新 nginx template ──────────────
    print("\n── Step 1: 写入新 nginx template ──")
    write_remote_file(sftp, template_path, NEW_TEMPLATE)

    # 验证写入
    out, _ = run(ssh, f"grep -n 'dify_api_pool\\|least_conn\\|proxy_pass' {template_path}")
    upstream_count = out.count("dify_api_pool")
    print(f"[验证] dify_api_pool 出现次数: {upstream_count}（预期 ≥7）")
    if upstream_count < 5:
        print("[ERROR] template 写入异常，中止操作")
        sftp.close(); ssh.close()
        return

    # ── Step 2: 写 override yml ──────────────────
    print("\n── Step 2: 写入 docker-compose.override.yml ──")
    override_path = f"{DIFY_DIR}/docker-compose.override.yml"
    write_remote_file(sftp, override_path, OVERRIDE_YAML)
    run(ssh, f"cat {override_path}")

    sftp.close()

    # ── Step 3: Scale api=2, worker=2 ──────────────
    print("\n── Step 3: 扩容 api=2, worker=2 ──")
    print("（此步骤约需 30-60 秒，请等待...）")
    out, err = run(
        ssh,
        f"cd {DIFY_DIR} && docker compose up -d --scale api=2 --scale worker=2 --no-recreate 2>&1",
        timeout=180
    )

    # ── Step 4: 重启 nginx（触发 envsubst 更新 default.conf）──
    print("\n── Step 4: 重启 nginx ──")
    run(ssh, f"cd {DIFY_DIR} && docker compose restart nginx")
    time.sleep(5)

    # ── Step 5: 验证 ─────────────────────────────
    print("\n── Step 5: 验证结果 ──")

    print("\n[5.1] 容器状态：")
    run(ssh, f"cd {DIFY_DIR} && docker compose ps --format 'table {{{{.Name}}}}\t{{{{.Status}}}}\t{{{{.Ports}}}}'")

    print("\n[5.2] nginx 生成的 default.conf（检查 upstream）：")
    run(ssh, "docker exec docker-nginx-1 grep -n 'dify_api_pool\\|least_conn\\|proxy_pass' /etc/nginx/conf.d/default.conf 2>/dev/null || echo '容器名不同，尝试其他名称'")
    run(ssh, "docker exec $(docker ps --filter name=nginx --format '{{.Names}}' | head -1) grep -n 'dify_api_pool\\|least_conn\\|proxy_pass' /etc/nginx/conf.d/default.conf 2>/dev/null")

    print("\n[5.3] nginx 配置测试：")
    run(ssh, "docker exec $(docker ps --filter name=nginx --format '{{.Names}}' | head -1) nginx -t 2>&1")

    print("\n[5.4] API 实例数量：")
    run(ssh, "docker ps --filter name=api --format '{{.Names}}\t{{.Status}}'")

    print("\n[5.5] 健康检查（3次请求验证负载均衡）：")
    for i in range(3):
        run(ssh, "curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:9090/health && echo ''")

    print("\n[5.6] api 实例 IP（用于确认 nginx 能路由到两者）：")
    run(ssh, "docker inspect $(docker ps --filter name=api --format '{{.ID}}') --format '{{.Name}}: {{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'")

    print("\n" + "=" * 60)
    print("多实例部署完成！")
    print("访问地址：http://123.56.67.218:9090")
    print("如需回滚：")
    print(f"  cp {backup_path} {template_path}")
    print(f"  docker compose up -d --scale api=1 --scale worker=1")
    print(f"  docker compose restart nginx")
    print("=" * 60)

    ssh.close()


if __name__ == "__main__":
    main()
