import paramiko, time

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=15, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

print('=== restarting plugin_daemon ===')
print(run('cd /home/dify/docker && docker compose restart plugin_daemon 2>&1'))

time.sleep(8)

print('=== plugin_daemon logs after restart ===')
print(run('docker logs docker-plugin_daemon-1 --tail 20 2>&1'))
