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

# 1. 查向量数据库容器状态
print('=== container status ===')
print(run('docker ps -a --format "{{.Names}}: {{.Status}}" | grep -E "weaviate|qdrant|milvus|pgvector|sandbox"'))

# 2. 查weaviate日志
print('=== weaviate logs ===')
print(run('docker logs docker-weaviate-1 --tail 20 2>&1'))

# 3. 查api日志里的知识库/向量库相关错误
print('=== api error logs (vector/dataset) ===')
print(run('docker logs docker-api-1 --tail 100 2>&1 | grep -iE "error|weaviate|vector|dataset|unavail" | tail -30'))

# 4. 查.env 中向量数据库配置
print('=== vector db config ===')
print(run('grep -E "VECTOR_STORE|WEAVIATE|QDRANT|EMBEDDING" /home/dify/docker/.env 2>/dev/null | grep -v "^#" | head -20'))

ssh.close()
