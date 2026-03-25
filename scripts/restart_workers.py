import paramiko
import time

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# scale worker 到 5 个，重启生效新的环境变量
print('正在扩展 worker 到 5 个并重启...')
stdin, stdout, stderr = client.exec_command(
    'cd /home/dify/docker && docker compose up -d --scale worker=5 --no-recreate 2>&1 | tail -20',
    timeout=120
)
out = stdout.read().decode()
err = stderr.read().decode()
print(out)
if err:
    print('stderr:', err)

# 等待容器启动
time.sleep(5)

# 验证容器数量
stdin, stdout, stderr = client.exec_command('docker ps --format "{{.Names}}" | grep worker | sort')
print('=== 当前 worker 容器 ===')
print(stdout.read().decode())

# 验证新容器的环境变量
stdin, stdout, stderr = client.exec_command(
    'docker exec docker-worker-1 env | grep -E "TENANT_ISOLATED|CELERY_WORKER_AMOUNT"'
)
print('=== worker-1 并发参数 ===')
print(stdout.read().decode())

client.close()
