import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 查 override 文件（实际生效的扩展配置）
stdin, stdout, stderr = client.exec_command('cat /home/dify/docker/docker-compose.override.yml')
print('=== docker-compose.override.yml ===')
print(stdout.read().decode())

# 查 worker-1 的环境变量（concurrency 相关）
stdin, stdout, stderr = client.exec_command('docker inspect docker-worker-1 | python3 -c "import json,sys; d=json.load(sys.stdin); [print(e) for e in d[0][\'Config\'][\'Env\'] if any(k in e for k in [\'CONCURRENCY\',\'CELERY\',\'WORKER\'])]"')
print('=== worker-1 环境变量 ===')
print(stdout.read().decode())
print(stderr.read().decode())

# 查 worker 进程数
stdin, stdout, stderr = client.exec_command('docker exec docker-worker-1 sh -c "ps aux | grep celery | grep -v grep"')
print('=== worker-1 celery 进程 ===')
print(stdout.read().decode())

# 查 docker-compose.yaml 中的 worker 部分
stdin, stdout, stderr = client.exec_command('cat /home/dify/docker/docker-compose.yaml | python3 -c "import sys; content=sys.stdin.read(); idx=content.find(\'worker:\'); print(content[idx:idx+800] if idx>=0 else \'worker section not found\')"')
print('=== docker-compose.yaml worker 段 ===')
print(stdout.read().decode())

client.close()
