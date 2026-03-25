import paramiko

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd, timeout=30)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

# 1. 检查当前运行的容器
print('=== 当前容器状态 ===')
print(run('cd /home/dify/docker && docker compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"'))

# 2. 检查资源
print('\n=== 系统资源 ===')
print(run('free -h && echo "---" && nproc && echo "---" && df -h / | tail -1'))

# 3. 检查当前 docker-compose.yml 中 api 和 worker 的定义
print('\n=== api 服务配置（关键部分）===')
print(run('cd /home/dify/docker && docker compose config --no-normalize 2>/dev/null | grep -A 30 "^  api:" | head -40'))

# 4. 检查 nginx 配置
print('\n=== Nginx 配置 ===')
print(run('cat /home/dify/docker/nginx/conf.d/default.conf 2>/dev/null || cat /home/dify/docker/nginx/nginx.conf 2>/dev/null | head -60'))

# 5. 检查 docker-compose.yml 的 api 网络配置
print('\n=== docker-compose.yml api 部分 ===')
print(run('cat /home/dify/docker/docker-compose.yaml 2>/dev/null | grep -A 5 "api:" | head -30'))

# 6. nginx 配置中 upstream 
print('\n=== 当前 nginx upstream ===')
print(run('find /home/dify/docker/nginx -name "*.conf" -exec grep -l "upstream\|proxy_pass" {} \\;'))
print(run('find /home/dify/docker/nginx -name "*.conf" | xargs grep -h "upstream\|proxy_pass\|server 127\|server api" 2>/dev/null | head -20'))

ssh.close()
