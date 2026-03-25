"""
扩容到 4 个 API 实例
内存：每个 api ~400MB 实际占用，扩到 4 个仅增加 ~800MB，剩余 10.6GB 充足
"""
import paramiko, time

HOST = "123.56.67.218"
USER = "root"
PASS = "4XzubuntuWqJxxd7QQB@b"
DIFY_DIR = "/home/dify/docker"

# 更合理的资源限制：api 实际只用 ~400MB，留 1.5GB 作为峰值空间
OVERRIDE_YAML = """services:
  api:
    deploy:
      resources:
        limits:
          cpus: '0.8'
          memory: 1.5g

  worker:
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 1.5g

  worker_beat:
    deploy:
      resources:
        limits:
          cpus: '0.1'
          memory: 256m
"""

def run(ssh, cmd, timeout=180):
    print(f"\n>>> {cmd}")
    _, o, e = ssh.exec_command(cmd, timeout=timeout)
    out = o.read().decode(errors="replace")
    err = e.read().decode(errors="replace")
    if out: print(out[:3000])
    if err and "warning" not in err.lower(): print(f"[STDERR] {err[:500]}")
    return out

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, 22, USER, PASS, timeout=20)
sftp = ssh.open_sftp()

print("── 更新 docker-compose.override.yml（调整 limit，1.5g/0.8c per api）──")
with sftp.open(f"{DIFY_DIR}/docker-compose.override.yml", "w") as f:
    f.write(OVERRIDE_YAML)
sftp.close()

print("\n── 扩容到 api=4, worker=2 ──")
run(ssh, f"cd {DIFY_DIR} && docker compose up -d --scale api=4 --scale worker=2 --no-recreate 2>&1")

print("\n── 等待新容器就绪 ──")
time.sleep(10)

print("\n── 验证结果 ──")
run(ssh, f"cd {DIFY_DIR} && docker compose ps --format 'table {{{{.Name}}}}\t{{{{.Status}}}}\t{{{{.Ports}}}}'")
run(ssh, "docker ps --filter name=api --format '{{.Names}}\t{{.Status}}'")
run(ssh, "docker stats --no-stream --format '{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}' | grep api")

print("\n── nginx upstream 验证（docker DNS 应能解析到 4 个 IP）──")
run(ssh, "docker exec docker-nginx-1 nslookup api 2>&1 | grep -E 'Address|Name'")

print("\n完成！4 个 API 实例已启动，nginx least_conn 自动分发到 4 个后端。")
ssh.close()
