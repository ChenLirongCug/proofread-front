import paramiko

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=15, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

# 先看一下 plugin_packages 目录里的文件
print('=== plugin_packages files ===')
print(run('ls /home/dify/docker/volumes/plugin_daemon/plugin_packages/'))

print('=== plugin dir ===')
print(run('ls /home/dify/docker/volumes/plugin_daemon/plugin/'))

# 用Python在服务器上找包含非ASCII冒号的文件并重命名
fix_script = r"""
import os, sys

base_dirs = [
    '/home/dify/docker/volumes/plugin_daemon/plugin_packages',
    '/home/dify/docker/volumes/plugin_daemon/plugin',
]

BAD_CHARS = ['\uf03a', '\uff1a', '\u003a']  # fullwidth colon variants + literal colon check

renamed = []

for base in base_dirs:
    if not os.path.exists(base):
        continue
    for fname in os.listdir(base):
        new_name = fname
        for bad in ['\uf03a', '\uff1a']:
            new_name = new_name.replace(bad, ':')
        if new_name != fname:
            src = os.path.join(base, fname)
            dst = os.path.join(base, new_name)
            print(f'RENAME: {src!r} -> {dst!r}')
            os.rename(src, dst)
            renamed.append((src, dst))

if not renamed:
    print('No files needed renaming (no bad chars found)')
else:
    print(f'Total renamed: {len(renamed)}')

# also check subdirs one level deep
for base in base_dirs:
    if not os.path.exists(base):
        continue
    for subdir in os.listdir(base):
        subpath = os.path.join(base, subdir)
        if not os.path.isdir(subpath):
            continue
        for fname in os.listdir(subpath):
            new_name = fname
            for bad in ['\uf03a', '\uff1a']:
                new_name = new_name.replace(bad, ':')
            if new_name != fname:
                src = os.path.join(subpath, fname)
                dst = os.path.join(subpath, new_name)
                print(f'RENAME subdir: {src!r} -> {dst!r}')
                os.rename(src, dst)
"""

# 写到远程临时文件并执行
run('cat > /tmp/fix_plugins.py << \'PYEOF\'\n' + fix_script + '\nPYEOF')
print('=== running fix script ===')
print(run('python3 /tmp/fix_plugins.py'))

ssh.close()
