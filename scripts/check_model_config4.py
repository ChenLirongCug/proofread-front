import paramiko, json

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

db = "docker-db_postgres-1"

# 查 model 和 provider 字段
stdin, stdout, stderr = client.exec_command(
    f"""docker exec {db} psql -U postgres -d dify -c "
SELECT provider, model_id, model FROM app_model_configs 
WHERE app_id = '003aa258-1fec-438f-8196-305a32a0c7f1' 
ORDER BY created_at DESC LIMIT 1;
" 2>&1"""
)
print("=== 模型提供商 ===")
print(stdout.read().decode())

# 查 workflow 节点中用的模型（更可靠）
stdin, stdout, stderr = client.exec_command(
    f"""docker exec {db} psql -U postgres -d dify -c "
SELECT name, graph::text FROM workflows 
WHERE app_id = '003aa258-1fec-438f-8196-305a32a0c7f1' 
ORDER BY created_at DESC LIMIT 1;
" 2>&1"""
)
raw = stdout.read().decode()
print("=== Workflow 信息 ===")
# 只截取 graph 中的模型相关部分
import re
models = re.findall(r'"provider_name":\s*"([^"]+)"|"model":\s*"([^"]+)"', raw)
providers = re.findall(r'"provider":\s*"([^"]+)"', raw)
print("发现的 provider:", list(set(providers))[:10])
print("发现的 models:", list(set([m[0] or m[1] for m in models]))[:10])

client.close()
