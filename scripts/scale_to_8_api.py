import paramiko, time

HOST = "123.56.67.218"
USER = "root"
PASS = "4XzubuntuWqJxxd7QQB@b"
DIFY_DIR = "/home/dify/docker"

# 8个实例：实际每个用 ~400MB，限制设 1g 足够，防止偶发峰值 OOM
OVERRIDE_YAML = """services:
  api:
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 1g

  worker:
    deploy:
      resources:
        limits:
          cpus: '0.4'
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

print("── 更新 override（1g/0.5c per api，支持 8 实例）──")
with sftp.open(f"{DIFY_DIR}/docker-compose.override.yml", "w") as f:
    f.write(OVERRIDE_YAML)
sftp.close()

print("\n── 扩容到 api=8, worker=2 ──")
run(ssh, f"cd {DIFY_DIR} && docker compose up -d --scale api=8 --scale worker=2 --no-recreate 2>&1")

print("\n── 等待新容器就绪 ──")
time.sleep(15)

print("\n── 验证 ──")
run(ssh, "docker ps --filter name=api --format '{{.Names}}\t{{.Status}}'")
run(ssh, "docker stats --no-stream --format '{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}' | grep api")
run(ssh, "free -m | grep Mem")

ssh.close()
print("\n完成！8 个 API 实例运行中。")
