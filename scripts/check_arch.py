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

cwd = '/app/storage/cwd'

# 在container内检查每个插件的python binary架构
print('=== 检查cwd中所有python binary的架构 ===')
cmd = (
    'docker exec docker-plugin_daemon-1 sh -c '
    r'''"find /app/storage/cwd -name python -type f 2>/dev/null | head -30 | while read f; do echo \"$f:\"; file \"$f\" 2>/dev/null; done"'''
)
print(run(cmd))

print('=== 服务器架构 ===')
print(run('uname -m'))

print('=== container内架构 ===')
print(run('docker exec docker-plugin_daemon-1 uname -m'))

print('=== cwd目录结构 ===')
print(run('docker exec docker-plugin_daemon-1 ls /app/storage/cwd/langgenius/ 2>/dev/null | head -20'))

print('=== 某个失败插件是否有requirements.txt ===')
# 查firecrawl_datasource的目录内容
print(run('docker exec docker-plugin_daemon-1 sh -c "ls /app/storage/cwd/langgenius/" 2>&1'))

ssh.close()
