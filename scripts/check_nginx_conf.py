import sys
import paramiko

host, user, password = sys.argv[1], sys.argv[2], sys.argv[3]
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=password, timeout=15, look_for_keys=False, allow_agent=False)

cmds = [
    # nginx conf in container
    "docker exec docker-nginx-1 cat /etc/nginx/nginx.conf 2>/dev/null || docker exec docker-nginx-1 cat /etc/nginx/conf.d/default.conf 2>/dev/null || echo 'NGINX_CONF_NOT_FOUND'",
    # 尝试直接访问 web 容器
    "curl -sI http://127.0.0.1:3000/ | head -5",
    # nginx server block list
    "docker exec docker-nginx-1 sh -c 'ls /etc/nginx/conf.d/ 2>/dev/null && cat /etc/nginx/conf.d/*.conf 2>/dev/null'",
    # 检查 dify docker/.env 中的 NGINX_SERVER_NAME
    "grep -E 'NGINX|nginx|server_name|SERVER' /home/dify/docker/.env | head -20",
]

for cmd in cmds:
    stdin, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='ignore')
    err = stderr.read().decode('utf-8', errors='ignore')
    code = stdout.channel.recv_exit_status()
    print(f"\n>>> {cmd}\n[exit={code}]")
    if out:
        print(out[:3000])
    if err:
        print('[STDERR]', err[:500])

ssh.close()
