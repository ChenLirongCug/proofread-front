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

print('=== 等待5分钟... ===')
time.sleep(300)

# 检查运行中的python进程
print('=== 当前运行中的Python进程 ===')
print(run('docker exec docker-plugin_daemon-1 sh -c "ps aux | grep \'python -m main\' | grep -v grep"'))

# 检查cwd中有哪些插件目录
print('=== cwd 中的插件目录 ===')
dirs = run('docker exec docker-plugin_daemon-1 sh -c "find /app/storage/cwd -mindepth 2 -maxdepth 2 -type d | sort"')
print(dirs)

# 总结关键插件状态
key_plugins = ['volcengine_maas', 'volcengine', 'jina', 'qa_chunk', 'firecrawl', 'parentchild', 'google_drive', 'dify_extractor']
print('\n=== 关键插件状态 ===')
for p in key_plugins:
    in_cwd = p in dirs
    in_proc = p in run(f'docker exec docker-plugin_daemon-1 sh -c "ps aux | grep {p} | grep -v grep"')
    status = '✅ 运行中' if in_proc else ('📦 在cwd中' if in_cwd else '❌ 未安装')
    print(f'{p}: {status}')

# 最新error日志
print('\n=== 最新 ERROR 日志（最后10条）===')
errors = run('docker logs docker-plugin_daemon-1 --tail 200 2>&1 | grep -E "^2026" | grep ERROR | tail -10')
print(errors if errors.strip() else '无 ERROR')

ssh.close()
