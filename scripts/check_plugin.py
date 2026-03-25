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

# 1. 查plugin_daemon最新日志
print('=== plugin_daemon logs ===')
print(run('docker logs docker-plugin_daemon-1 --tail 30 2>&1'))

# 2. 查已安装的插件列表（通过API）
print('=== installed plugins (DB) ===')
print(run('''docker exec docker-db_postgres-1 bash -c 'PGPASSWORD=difyai123456 psql -U postgres -d dify << EOF
SELECT id, name, plugin_id, status FROM plugins ORDER BY created_at LIMIT 20;
EOF
' '''))

# 3. 查插件安装目录
print('=== plugin files ===')
print(run('ls -la /home/dify/docker/volumes/plugin_daemon/ 2>/dev/null || echo "dir not found"'))

# 4. 查plugin_daemon进程状态
print('=== plugin_daemon container detail ===')
print(run('docker inspect docker-plugin_daemon-1 2>&1 | grep -A5 "Status\|Error\|ExitCode" | head -20'))

ssh.close()
