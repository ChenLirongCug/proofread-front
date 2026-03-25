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

cwd_dir = '/home/dify/docker/volumes/plugin_daemon/cwd'

# 1. 先看一下cwd目录结构
print('=== cwd contents ===')
print(run(f'ls {cwd_dir}'))

# 2. 修复所有.venv/bin下的可执行权限
print('=== fixing permissions ===')
# 给整个cwd目录所有者rwx递归
print(run(f'chmod -R 755 {cwd_dir}'))
# 特别确保所有python解释器有执行权限
print(run(f'find {cwd_dir} -name "python*" -exec chmod +x {{}} \\;'))
print(run(f'find {cwd_dir} -name "*.sh" -exec chmod +x {{}} \\;'))
print(run(f'find {cwd_dir} -path "*/.venv/bin/*" -exec chmod +x {{}} \\;'))
print('permissions fixed')

# 3. 重启plugin_daemon
print('=== restarting plugin_daemon ===')
print(run('cd /home/dify/docker && docker compose restart plugin_daemon 2>&1'))

time.sleep(10)

# 4. 查日志确认
print('=== plugin_daemon logs after fix ===')
logs = run('docker logs docker-plugin_daemon-1 --tail 30 2>&1')
print(logs)

# 5. 有没有"permission denied"还在报？
if 'permission denied' in logs.lower():
    print('\n!!! permission denied still present')
elif 'error' in logs.lower():
    err_lines = [l for l in logs.splitlines() if 'ERROR' in l]
    print('\nRemaining errors:')
    print('\n'.join(err_lines[:10]))
else:
    print('\n=== All plugins loaded successfully! ===')

ssh.close()
