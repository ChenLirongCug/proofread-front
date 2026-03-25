import paramiko

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=15, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

# 1. 查看所有监听端口
print('=== Listening ports ===')
print(run('ss -tlnp 2>/dev/null || netstat -tlnp 2>/dev/null'))

# 2. 查docker端口映射
print('=== Docker port mappings ===')
print(run('docker ps --format "table {{.Names}}\t{{.Ports}}"'))

# 3. 查 .env 中的端口配置
print('=== .env PORT settings ===')
print(run('grep -E "PORT|EXPOSE|NGINX" /home/dify/docker/.env 2>/dev/null | grep -v "^#"'))

ssh.close()
