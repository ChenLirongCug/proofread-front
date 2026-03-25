import sys
import paramiko

host, user, password = sys.argv[1], sys.argv[2], sys.argv[3]
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=password, timeout=15, look_for_keys=False, allow_agent=False)

cmds = [
    # 检查是否已初始化（有无 owner 账号）
    "docker exec docker-db_postgres-1 psql -U postgres -d dify -c \"SELECT email, name, is_password_set, last_login_at FROM accounts WHERE role='owner' LIMIT 3;\" 2>/dev/null || echo 'DB_QUERY_FAILED'",
    # 检查初始化状态
    "curl -s http://127.0.0.1:8080/console/api/setup | head -c 500",
    # 检查是否有 signin 页
    "curl -sv -o /dev/null http://127.0.0.1:8080/ 2>&1 | grep -E 'Location|< HTTP'",
]

for cmd in cmds:
    stdin, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='ignore')
    err = stderr.read().decode('utf-8', errors='ignore')
    code = stdout.channel.recv_exit_status()
    print(f"\n>>> {cmd[:80]}\n[exit={code}]")
    print((out + err)[:2000])

ssh.close()
