import paramiko
import time

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

print('正在恢复 8 个 api 容器...')
stdin, stdout, stderr = client.exec_command(
    'cd /home/dify/docker && docker compose up -d --scale api=8 --scale worker=5 2>&1 | tail -30',
    timeout=120
)
out = stdout.read().decode()
print(out)

time.sleep(8)

# 验证容器数量
stdin, stdout, stderr = client.exec_command('docker ps --format "{{.Names}}\t{{.Status}}" | grep -E "api|worker" | sort')
print('=== 恢复后 api/worker 容器 ===')
print(stdout.read().decode())

# 测试 api 是否响应
stdin, stdout, stderr = client.exec_command('curl -s -o /dev/null -w "%{http_code}" http://localhost:9090/health 2>&1')
print('=== 健康检查 HTTP 状态 ===')
print(stdout.read().decode())

client.close()
