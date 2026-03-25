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

print('=== container status ===')
print(run('docker ps -a --format "{{.Names}}: {{.Status}}"'))

print('=== VECTOR_STORE setting ===')
print(run('grep "VECTOR_STORE" /home/dify/docker/.env | grep -v "^#"'))

print('=== weaviate health ===')
print(run('curl -s --max-time 5 http://127.0.0.1:8080/v1/.well-known/ready 2>&1 || echo "weaviate not reachable on 8080"'))
print(run('docker exec docker-weaviate-1 curl -s http://localhost:8080/v1/.well-known/ready 2>&1'))

print('=== weaviate logs (last 20) ===')
print(run('docker logs docker-weaviate-1 --tail 20 2>&1'))

print('=== api logs errors ===')
print(run('docker logs docker-api-1 2>&1 | tail -50'))

ssh.close()
