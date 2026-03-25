import paramiko

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd)
    out = o.read().decode('utf-8', errors='ignore')
    err = e.read().decode('utf-8', errors='ignore')
    return out + err

env_file = '/home/dify/docker/.env'

# 1. 备份 .env
print('=== backup .env ===')
print(run(f'cp {env_file} {env_file}.bak'))

# 2. 将所有 EXPOSE_NGINX_PORT=xxxx 替换为 9090（可能有多行重复）
print('=== update EXPOSE_NGINX_PORT ===')
print(run(f"sed -i 's/^EXPOSE_NGINX_PORT=.*/EXPOSE_NGINX_PORT=9090/' {env_file}"))

# 3. 确认修改结果
print('=== verify ===')
print(run(f"grep 'EXPOSE_NGINX' {env_file}"))

# 4. 重启 nginx 容器（只重启 nginx，不影响其他服务）
print('=== restart nginx ===')
print(run('cd /home/dify/docker && docker compose up -d --no-deps nginx 2>&1'))

# 5. 确认新端口监听
import time
time.sleep(3)
print('=== verify port 9090 ===')
print(run('ss -tlnp | grep 9090'))

# 6. curl 测试
print('=== curl test 9090 ===')
print(run('curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://127.0.0.1:9090/'))

ssh.close()
