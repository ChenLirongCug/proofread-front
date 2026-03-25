import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 查看运行中的容器
stdin, stdout, stderr = client.exec_command('docker ps --format "{{.Names}}" | sort')
print('=== 所有运行容器 ===')
print(stdout.read().decode())

# 查 docker 目录
stdin, stdout, stderr = client.exec_command('ls /home/dify/docker/')
print('=== /home/dify/docker/ 文件列表 ===')
print(stdout.read().decode())

# 查 docker-compose.yml 中 api 相关段
stdin, stdout, stderr = client.exec_command('grep -n "api\\|worker\\|replicas\\|CONCURRENCY" /home/dify/docker/docker-compose.yml 2>/dev/null | head -60')
print('=== docker-compose.yml api/worker/replicas 配置 ===')
print(stdout.read().decode())
print(stderr.read().decode())

# 查服务器 CPU 核数和内存
stdin, stdout, stderr = client.exec_command('nproc && free -h | head -2')
print('=== 服务器资源 ===')
print(stdout.read().decode())

client.close()
