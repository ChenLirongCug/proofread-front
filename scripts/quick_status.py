import paramiko, time

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd, timeout=30)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

# 用grep直接过滤关键词，避免大量traceback
base = 'docker logs docker-plugin_daemon-1 --since "2026-03-23T12:07:00" 2>&1'

print('=== 已就绪的插件 (local runtime ready) ===')
print(run(f'{base} | grep "local runtime ready"'))

print('=== 启动失败的插件 ===')  
print(run(f'{base} | grep "local runtime start failed"'))

print('=== 插件实例scale up ===')
print(run(f'{base} | grep "scale up"'))

print('=== 当前仍在安装的插件 ===')
# 最后5分钟的安装日志
base2 = 'docker logs docker-plugin_daemon-1 --since "2026-03-23T12:15:00" 2>&1'
print(run(f'{base2} | grep -E "installing plugin|starting plugin|runtime starting" | tail -20'))

print('=== 最新10条 ERROR/WARN 日志（排除traceback）===')
print(run(f'docker logs docker-plugin_daemon-1 --tail 200 2>&1 | grep -E "^[0-9]{{4}}-" | grep -E "ERROR|WARN" | tail -10'))

ssh.close()
