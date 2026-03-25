import paramiko, time

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd, timeout=60)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

print('=== 等待插件安装完成（60秒）... ===')
time.sleep(60)

# 检查最近的日志（最后100行）
print('=== plugin_daemon 最新日志（最后100行）===')
logs = run('docker logs docker-plugin_daemon-1 --tail 100 2>&1')
print(logs)

# 统计错误
errors = [l for l in logs.splitlines() if 'ERROR' in l]
warns = [l for l in logs.splitlines() if 'WARN' in l and 'exec format' in l.lower()]
errors += warns

if errors:
    print('\n!!! 发现错误:')
    for e in errors:
        print(e)
else:
    print('\n✅ 日志中无错误')

# 检查哪些插件已加载
loaded = [l for l in logs.splitlines() if 'scale up' in l.lower() or 'launched' in l.lower() or 'started' in l.lower()]
print(f'\n已启动/加载的插件相关日志: {len(loaded)} 条')
for l in loaded[:20]:
    print(l)

# 检查是否还在安装
installing = [l for l in logs.splitlines() if 'installing' in l.lower() or 'pre-compiling' in l.lower()]
if installing:
    print(f'\n⏳ 仍在安装中: {len(installing)} 条日志')
    for l in installing[-5:]:
        print(l)
else:
    print('\n✅ 没有正在安装的插件')

ssh.close()
