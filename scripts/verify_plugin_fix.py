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

time.sleep(5)

# 检查是否还有error日志
print('=== plugin_daemon errors after fix ===')
logs = run('docker logs docker-plugin_daemon-1 --tail 40 2>&1')
error_lines = [l for l in logs.splitlines() if 'ERROR' in l or 'error' in l.lower()]
if error_lines:
    print('\n'.join(error_lines[:20]))
else:
    print('No errors found!')

# 检查INFO日志（加载成功的插件）
print('\n=== loaded plugins ===')
info_lines = [l for l in logs.splitlines() if 'launch' in l.lower() or 'loaded' in l.lower() or 'started' in l.lower() or 'plugin' in l.lower()]
print('\n'.join(info_lines[:20]))

ssh.close()
