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

# 查看Dify docker .env配置（关键URL设置）
print('=== Dify .env (URL related) ===')
print(run('grep -E "URL|API_KEY|HOST|ALLOWED|CORS|WHITELIST|FILTER" /home/dify/docker/.env 2>/dev/null | grep -v "^#" | head -40'))

# 查看API容器环境变量中的IP过滤相关项
print('=== API env vars (filter/allow/cors) ===')
print(run('docker exec docker-api-1 env 2>&1 | grep -iE "ALLOW|CORS|WHITE|FILTER|BLOCKED|IP" | head -20'))

# 查API容器完整访问日志（找58.19.99.192）
print('=== nginx access for 58.19 ===')
print(run('docker logs docker-nginx-1 2>&1 | grep "58.19"'))

# 最近10分钟的nginx错误日志
print('=== nginx error log ===')
print(run('docker exec docker-nginx-1 cat /var/log/nginx/error.log 2>/dev/null | tail -20'))

ssh.close()
