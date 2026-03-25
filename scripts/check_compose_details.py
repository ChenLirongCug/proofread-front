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

# 检查 api 服务是否有 container_name
print('=== api 服务完整定义（检查 container_name）===')
print(run('cat /home/dify/docker/docker-compose.yaml | grep -A 50 "^  api:" | grep -B2 -A50 "container_name\|image:\|ports:\|deploy:\|cpus:\|mem_limit:" | head -60'))

# 检查 docker-compose.yaml 中 api 部分 - 精确提取
print('\n=== api/worker 服务块 (前100行确认格式) ===')
print(run('sed -n "/^  api:/,/^  [a-z]/p" /home/dify/docker/docker-compose.yaml | head -30'))

print('\n=== worker 服务块 ===')
print(run('sed -n "/^  worker:/,/^  [a-z]/p" /home/dify/docker/docker-compose.yaml | head -20'))

# 检查 nginx proxy.conf
print('\n=== nginx proxy.conf ===')
print(run('cat /home/dify/docker/nginx/proxy.conf 2>/dev/null'))

# 检查 nginx 模板（可能是从模板生成的）
print('\n=== nginx conf 模板 ===')
print(run('ls /home/dify/docker/nginx/conf.d/ && ls /home/dify/docker/nginx/'))

ssh.close()
