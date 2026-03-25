import sys
import paramiko

host, user, password = sys.argv[1], sys.argv[2], sys.argv[3]
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=password, timeout=15, look_for_keys=False, allow_agent=False)

cmds = [
    # 查看 docker compose 的 db 服务配置
    "docker inspect docker-db_postgres-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -Ei 'POSTGRES|USER|PASS|DB'",
    # 用正确的用户和数据库名查询
    "docker exec docker-db_postgres-1 sh -c 'PGPASSWORD=difyai123456 psql -U dify -d dify -c \"SELECT email, name, is_password_set FROM accounts ORDER BY created_at LIMIT 5;\"' 2>&1 || true",
    # 备用：检查 .env 中的 DB_USERNAME/DB_PASSWORD
    "grep -E '^(DB_|POSTGRES)' /home/dify/docker/.env | head -20",
    # 检查 / 重定向目标
    "curl -s -o /dev/null -w '%{redirect_url}' http://127.0.0.1:8080/",
]

for cmd in cmds:
    stdin, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='ignore')
    err = stderr.read().decode('utf-8', errors='ignore')
    code = stdout.channel.recv_exit_status()
    print(f"\n>>> {cmd[:80]}\n[exit={code}]")
    print((out + err)[:1500])

ssh.close()
