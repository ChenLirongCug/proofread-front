import paramiko
import time

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 查所有容器状态
stdin, stdout, stderr = client.exec_command('docker ps -a --format "{{.Names}}\t{{.Status}}" | sort')
print('=== 所有容器状态 ===')
print(stdout.read().decode())

# 查 api-1 最近日志
stdin, stdout, stderr = client.exec_command('docker logs docker-api-1 --tail 20 2>&1')
print('=== api-1 最近日志 ===')
print(stdout.read().decode())

client.close()
