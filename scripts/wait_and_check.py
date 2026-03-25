import paramiko, time

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd, timeout=120)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

print('=== 等待2分钟，让所有插件完成安装... ===')
time.sleep(120)

# 检查最近的日志（最后150行）
print('=== plugin_daemon 日志（最后150行）===')
logs = run('docker logs docker-plugin_daemon-1 --tail 150 2>&1')
print(logs)

# 统计关键状态
lines = logs.splitlines()
errors = [l for l in lines if 'ERROR' in l]
ready = [l for l in lines if 'runtime ready' in l.lower() or 'local runtime ready' in l.lower()]
scale_up = [l for l in lines if 'scale up' in l.lower()]
still_installing = [l for l in lines if 'installing plugin' in l.lower() or 'pre-compiling' in l.lower()]

print('\n=== 摘要 ===')
print(f'错误数: {len(errors)}')
print(f'已就绪插件: {len(ready)}')
print(f'已启动实例: {len(scale_up)}')
print(f'仍在安装: {len(still_installing)}')

if errors:
    print('\n错误详情:')
    for e in errors:
        print(e)

if ready:
    print('\n已就绪的插件:')
    for r in ready:
        # 提取插件名
        import re
        m = re.search(r'plugin=(\S+)', r)
        if m:
            print(f'  ✅ {m.group(1)}')

if still_installing:
    print('\n最新安装日志:')
    # 只显示每个插件的最后一条
    last_per_plugin = {}
    for l in still_installing:
        import re
        m = re.search(r'plugin=(\S+)', l)
        if m:
            last_per_plugin[m.group(1)] = l
    for plugin, l in last_per_plugin.items():
        print(f'  ⏳ {plugin}')

ssh.close()
