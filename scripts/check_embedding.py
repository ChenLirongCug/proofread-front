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

# 1. 查数据库里的模型配置（嵌入模型）
print('=== embedding model providers (DB) ===')
print(run(r"""docker exec docker-db_postgres-1 bash -c 'PGPASSWORD=difyai123456 psql -U postgres -d dify << EOF
SELECT id, tenant_id, provider_name, model_name, model_type, status FROM provider_models WHERE model_type='"'"'text-embedding'"'"' LIMIT 20;
EOF
'"""))

# 2. 查provider配置
print('=== provider configs ===')
print(run(r"""docker exec docker-db_postgres-1 bash -c 'PGPASSWORD=difyai123456 psql -U postgres -d dify << EOF
SELECT provider_name, is_valid, token_is_set FROM provider_model_settings LIMIT 20;
EOF
'"""))

# 3. 查已安装的插件（哪些是模型插件）
print('=== installed model plugins ===')
print(run('ls /home/dify/docker/volumes/plugin_daemon/plugin/langgenius/'))

# 4. 查plugin_daemon最新日志，看是否有插件加载成功
print('=== plugin_daemon recent logs ===')
print(run('docker logs docker-plugin_daemon-1 --tail 30 2>&1'))

ssh.close()
