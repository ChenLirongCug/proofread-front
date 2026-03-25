import paramiko, time, re

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=30, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd, timeout=120)
    return o.read().decode('utf-8', errors='ignore') + e.read().decode('utf-8', errors='ignore')

# 获取自重启以来的完整日志（从12:08开始）
print('=== 获取自重启以来的完整日志 ===')
logs = run('docker logs docker-plugin_daemon-1 --since "2026-03-23T12:07:00" 2>&1')

lines = logs.splitlines()

# 把插件状态分类
ready_plugins = set()
failed_plugins = set()
installing_plugins = {}  # plugin -> last install log
starting_plugins = set()

for l in lines:
    plugin_match = re.search(r'plugin=(\S+)', l)
    if not plugin_match:
        continue
    plugin = plugin_match.group(1)
    
    if 'local runtime ready' in l.lower():
        ready_plugins.add(plugin)
    elif 'local runtime start failed' in l.lower():
        failed_plugins.add(plugin)
    elif 'local runtime starting' in l.lower():
        starting_plugins.add(plugin)
    elif 'installing plugin' in l.lower() or 'pre-compiling' in l.lower():
        installing_plugins[plugin] = l[-100:]

print(f'\n✅ 已就绪插件 ({len(ready_plugins)}):')
for p in sorted(ready_plugins):
    print(f'  ✅ {p}')

print(f'\n❌ 失败插件 ({len(failed_plugins)}):')
for p in sorted(failed_plugins):
    print(f'  ❌ {p}')

# 正在安装的插件（不在ready或failed中的）
actually_installing = {p: v for p, v in installing_plugins.items() 
                        if p not in ready_plugins and p not in failed_plugins}
print(f'\n⏳ 正在安装中 ({len(actually_installing)}):')
for p in sorted(actually_installing.keys()):
    print(f'  ⏳ {p}')

# 还没开始安装的插件
target_plugins = [
    'langgenius/anthropic', 'langgenius/dify_extractor', 'langgenius/firecrawl_datasource',
    'langgenius/general_chunker', 'langgenius/google_drive', 'langgenius/jina',
    'langgenius/jina_datasource', 'langgenius/notion_datasource',
    'langgenius/parentchild_chunker', 'langgenius/qa_chunk',
    'langgenius/volcengine', 'langgenius/volcengine_maas',
    'bowenliang123/md_exporter', 'xyy/txtgenarator', 'abesticode/knowledge_pro'
]

all_mentioned = ready_plugins | failed_plugins | set(installing_plugins.keys()) | starting_plugins
not_started = []
for p in target_plugins:
    found = False
    for m in all_mentioned:
        if p.split('/')[-1] in m:
            found = True
            break
    if not found:
        not_started.append(p)

if not_started:
    print(f'\n⌛ 未开始的插件:')
    for p in not_started:
        print(f'  ⌛ {p}')

# 最后几行日志
print('\n=== 最新日志（最后20行）===')
for l in lines[-20:]:
    if 'INFO' in l or 'WARN' in l or 'ERROR' in l:
        # 提取关键信息
        if 'plugin=' in l:
            print(l[-150:])

ssh.close()
