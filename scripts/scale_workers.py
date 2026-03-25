import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 备份原文件
stdin, stdout, stderr = client.exec_command('cp /home/dify/docker/docker-compose.override.yml /home/dify/docker/docker-compose.override.yml.bak')
stdout.read()
print('备份完成')

# 新的 override 配置
# 服务器 4 核 14GB:
#   - api×8: 限 0.25 CPU（原0.5，8个只占2核）
#   - worker×5: 每个 0.5 CPU = 2.5核，内存 1.5g
#   - TENANT_ISOLATED_TASK_CONCURRENCY=5: 每worker 5并发 → 5×5=25并发
#   - CELERY_WORKER_AMOUNT=2: 每个 worker 容器内起 2 个 celery worker 进程

new_override = '''services:
  api:
    deploy:
      resources:
        limits:
          cpus: '0.25'
          memory: 1g

  worker:
    environment:
      TENANT_ISOLATED_TASK_CONCURRENCY: 5
      CELERY_WORKER_AMOUNT: 2
      CELERY_AUTO_SCALE: 'false'
      GRAPH_ENGINE_MAX_WORKERS: 10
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
'''

cmd = f"cat > /home/dify/docker/docker-compose.override.yml << 'HEREDOC'\n{new_override}\nHEREDOC"
stdin, stdout, stderr = client.exec_command(cmd)
stdout.read()
err = stderr.read().decode()
if err:
    print('写入错误:', err)
else:
    print('override.yml 写入成功')

# 验证写入内容
stdin, stdout, stderr = client.exec_command('cat /home/dify/docker/docker-compose.override.yml')
print('=== 新内容 ===')
print(stdout.read().decode())

client.close()
