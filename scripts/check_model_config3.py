import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

db = "docker-db_postgres-1"

# 查 app_model_configs 表结构
stdin, stdout, stderr = client.exec_command(
    f"""docker exec {db} psql -U postgres -d dify -c "\\d app_model_configs" 2>&1 | head -30"""
)
print("=== app_model_configs 表结构 ===")
print(stdout.read().decode())

# 查该 app 的配置内容（关键字段）
stdin, stdout, stderr = client.exec_command(
    f"""docker exec {db} psql -U postgres -d dify -c "
SELECT configs::text FROM app_model_configs 
WHERE app_id = '003aa258-1fec-438f-8196-305a32a0c7f1' 
ORDER BY created_at DESC LIMIT 1;
" 2>&1"""
)
print("=== configs 字段 ===")
print(stdout.read().decode()[:600])

client.close()
