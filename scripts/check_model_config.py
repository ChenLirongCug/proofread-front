import paramiko, json

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 查询 Dify 数据库中该 app 使用的模型配置
stdin, stdout, stderr = client.exec_command(
    """docker exec docker-db-1 psql -U postgres -d dify -c "
    SELECT a.name, a.mode, am.provider, am.model_id, am.model_type 
    FROM apps a 
    LEFT JOIN app_model_configs amc ON a.id = amc::text::uuid OR a.app_model_config_id = amc.id
    LEFT JOIN ai_models am ON amc.model = am.model_id
    WHERE a.id = '003aa258-1fec-438f-8196-305a32a0c7f1'
    LIMIT 5;
" 2>&1"""
)
print("=== App 模型信息 (方式1) ===")
print(stdout.read().decode()[:1000])

# 更简单：直接查 app_model_configs 表
stdin, stdout, stderr = client.exec_command(
    """docker exec docker-db-1 psql -U postgres -d dify -c "
    SELECT model_config->>'provider' as provider, model_config->>'model' as model 
    FROM app_model_configs 
    WHERE app_id = '003aa258-1fec-438f-8196-305a32a0c7f1' 
    ORDER BY created_at DESC LIMIT 1;
" 2>&1"""
)
print("=== App 模型信息 (方式2) ===")
print(stdout.read().decode()[:500])

# 直接查 app 表的 model 字段
stdin, stdout, stderr = client.exec_command(
    """docker exec docker-db-1 psql -U postgres -d dify -c "
    SELECT name, mode, created_at FROM apps WHERE id = '003aa258-1fec-438f-8196-305a32a0c7f1';
" 2>&1"""
)
print("=== App 基本信息 ===")
print(stdout.read().decode()[:500])

client.close()
