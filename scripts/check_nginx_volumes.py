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

# nginx 完整服务定义
print('=== nginx 服务 volumes 定义 ===')
print(run('sed -n "/^  nginx:/,/^  [a-z]/p" /home/dify/docker/docker-compose.yaml | head -50'))

# 查容器内实际的 conf.d 目录
print('\n=== 容器内 /etc/nginx/conf.d/ 内容 ===')
print(run('docker exec docker-nginx-1 ls -la /etc/nginx/conf.d/'))

# 检查模板是否在容器内
print('\n=== 容器内是否有 default.conf.template ===')
print(run('docker exec docker-nginx-1 ls /etc/nginx/conf.d/ 2>&1'))
print(run('docker exec docker-nginx-1 ls /etc/nginx/ 2>&1'))

# 检查 Docker DNS
print('\n=== Docker DNS resolver（容器内）===')
print(run('docker exec docker-nginx-1 cat /etc/resolv.conf'))

# api 容器数量
print('\n=== 当前 api 容器 IP ===')
print(run('docker network inspect docker_default 2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin); [print(k,v[\'IPv4Address\']) for c in d[0][\'Containers\'].values() if \'api\' in c.get(\'Name\',\'\').lower() for k,v in [(c[\'Name\'], c)]]" 2>/dev/null || echo "需要手动检查"'))
print(run('docker network inspect docker_default 2>/dev/null | grep -A3 "api"'))

ssh.close()
