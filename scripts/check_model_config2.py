import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 先找 postgres 容器名
stdin, stdout, stderr = client.exec_command("docker ps --format '{{.Names}}' | grep -iE 'db|postgres|pg'")
print("=== 数据库容器 ===")
db_containers = stdout.read().decode().strip()
print(db_containers)

# 找到容器名后查模型
db_name = db_containers.splitlines()[0] if db_containers else None
if db_name:
    stdin, stdout, stderr = client.exec_command(
        f"""docker exec {db_name} psql -U postgres -d dify -c "
SELECT model_config->>'model' as model, model_config->>'provider' as provider
FROM app_model_configs 
WHERE app_id = '003aa258-1fec-438f-8196-305a32a0c7f1' 
ORDER BY created_at DESC LIMIT 1;
" 2>&1"""
    )
    print(f"=== {db_name} 中的模型配置 ===")
    print(stdout.read().decode()[:500])

client.close()
