import paramiko
import time

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 先检查新建的 worker-3 是否有新配置
stdin, stdout, stderr = client.exec_command('docker exec docker-worker-3 env | grep -E "TENANT_ISOLATED|CELERY_WORKER_AMOUNT"')
print('=== worker-3 并发参数（新建）===')
print(stdout.read().decode())

# 强制重建 worker-1 和 worker-2 以应用新 env
print('正在重建 worker-1 和 worker-2...')
stdin, stdout, stderr = client.exec_command(
    'cd /home/dify/docker && docker compose up -d --scale worker=5 2>&1 | tail -20',
    timeout=120
)
out = stdout.read().decode()
print(out)

time.sleep(8)

# 验证所有 worker 的并发参数
for i in range(1, 6):
    stdin, stdout, stderr = client.exec_command(f'docker exec docker-worker-{i} env | grep -E "TENANT_ISOLATED|CELERY_WORKER_AMOUNT" 2>/dev/null')
    result = stdout.read().decode().strip()
    print(f'worker-{i}: {result}')

client.close()
