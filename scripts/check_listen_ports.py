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

print('=== docker ps ports ===')
print(run('docker ps --format "{{.Names}}: {{.Ports}}"'))

print('=== ss listening ports ===')
print(run('ss -tlnp'))

print('=== docker-compose port config ===')
print(run('grep -A2 -B2 "ports:" /home/dify/docker/docker-compose.yaml | head -60'))

print('=== .env NGINX_PORT ===')
print(run('grep -i "nginx.*port\|port.*nginx\|NGINX_PORT\|expose_nginx" /home/dify/docker/.env 2>/dev/null'))

ssh.close()
