import sys
import paramiko

host, user, pw = sys.argv[1], sys.argv[2], sys.argv[3]
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=15, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd)
    return o.read().decode('utf-8', errors='ignore'), e.read().decode('utf-8', errors='ignore')

# 用 -e 传入环境变量，用单独的-c参数传SQL，避免转义问题
# Step1: 写SQL到临时文件，然后执行
o, e = run("docker exec docker-db_postgres-1 bash -c 'PGPASSWORD=difyai123456 psql -U postgres -d dify << EOF\n\\\\d accounts\nEOF\n'")
print("=== Table structure ===")
print(o or e)

# Step2: 查账号
o2, e2 = run("docker exec docker-db_postgres-1 bash -c 'PGPASSWORD=difyai123456 psql -U postgres -d dify << EOF\nSELECT email, name, is_password_set FROM accounts ORDER BY created_at LIMIT 10;\nEOF\n'")
print("=== Accounts ===")
print(o2 or e2)

ssh.close()
