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

since = '2026-03-23T12:08:00'
base = f'docker logs docker-plugin_daemon-1 --since {since} 2>&1'

print('=== scale up (post 12:08) ===')
print(run(f'{base} | grep "scale up"'))

print('=== local runtime ready (post 12:08) ===')
print(run(f'{base} | grep "local runtime ready"'))

print('=== start failed (post 12:08) ===')
print(run(f'{base} | grep "start failed"'))

ssh.close()
