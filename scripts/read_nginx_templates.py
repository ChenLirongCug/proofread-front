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

print('=== default.conf.template ===')
print(run('cat /home/dify/docker/nginx/default.conf.template'))

print('\n=== nginx.conf.template ===')
print(run('cat /home/dify/docker/nginx/nginx.conf.template'))

print('\n=== proxy.conf.template ===')
print(run('cat /home/dify/docker/nginx/proxy.conf.template'))

print('\n=== docker-entrypoint.sh ===')
print(run('cat /home/dify/docker/nginx/docker-entrypoint.sh'))

print('\n=== .env NGINX 相关变量 ===')
print(run('grep -i nginx /home/dify/docker/.env | head -20'))

ssh.close()
