import paramiko, time

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

# 确认服务器架构
print('=== server arch ===')
print(run('uname -m'))

# 确认cwd下Python二进制格式
print('=== python binary arch in cwd ===')
print(run('file /home/dify/docker/volumes/plugin_daemon/cwd/langgenius/volcengine_maas-0.0.45*/.venv/bin/python 2>/dev/null | head -5'))

# 停止plugin_daemon
print('=== stopping plugin_daemon ===')
print(run('cd /home/dify/docker && docker compose stop plugin_daemon 2>&1'))

# 备份并清空cwd目录（保留目录结构）
print('=== clearing cwd (backup first) ===')
print(run('cp -r /home/dify/docker/volumes/plugin_daemon/cwd /home/dify/docker/volumes/plugin_daemon/cwd_backup_$(date +%Y%m%d%H%M%S) 2>&1'))
print(run('rm -rf /home/dify/docker/volumes/plugin_daemon/cwd/* 2>&1'))
print(run('ls /home/dify/docker/volumes/plugin_daemon/cwd/'))

# 重启plugin_daemon（会重新解压构建virtualenv）
print('=== starting plugin_daemon ===')
print(run('cd /home/dify/docker && docker compose start plugin_daemon 2>&1'))

time.sleep(15)

print('=== plugin_daemon logs (rebuilding) ===')
print(run('docker logs docker-plugin_daemon-1 --tail 30 2>&1'))

ssh.close()
