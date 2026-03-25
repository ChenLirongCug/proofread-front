import paramiko

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd, timeout=60)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

# 1. 列出cwd所有子目录（一级）
print('=== /app/storage/cwd 所有子目录 ===')
print(run('docker exec docker-plugin_daemon-1 sh -c "find /app/storage/cwd -mindepth 2 -maxdepth 2 -type d | sort"'))

# 2. 每个有python的插件，检查其架构
print('=== cwd中所有python3/python binary文件 ===')
print(run('docker exec docker-plugin_daemon-1 sh -c "find /app/storage/cwd -name \'python3\' -o -name \'python\' | head -30" 2>&1'))

# 3. 检查架构
print('=== 检查python binary类型 ===')
script = '''
for f in $(docker exec docker-plugin_daemon-1 sh -c "find /app/storage/cwd -name \'python3\' -o -name \'python\' -type f -o -name \'python\' -type l" 2>/dev/null); do
  echo "$f: $(docker exec docker-plugin_daemon-1 file $f)"
done
'''
# 更简单的方式：一次命令
print(run('docker exec docker-plugin_daemon-1 sh -c "find /app/storage/cwd -name python3 -o -name python 2>/dev/null | xargs -I{} file {}"'))

# 4. 检查每个插件是否有requirements.txt或pyproject.toml
print('=== 每个插件目录中的依赖文件 ===')
print(run('docker exec docker-plugin_daemon-1 sh -c "find /app/storage/cwd -maxdepth 3 -name requirements.txt -o -name pyproject.toml 2>/dev/null"'))

# 5. 检查当前plugin daemon进程中正在运行的python进程
print('=== plugin_daemon容器内的python进程 ===')
print(run('docker exec docker-plugin_daemon-1 sh -c "ps aux | grep python | head -20" 2>&1'))

ssh.close()
