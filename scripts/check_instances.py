import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

stdin, stdout, stderr = client.exec_command(
    "docker ps --filter name=api --format '{{.Names}}\t{{.Status}}' | sort"
)
output = stdout.read().decode()
print(output)
lines = [l for l in output.strip().splitlines() if l]
print(f"==> 共 {len(lines)} 个 API 实例")
client.close()
