import sys
import paramiko

host, user, password = sys.argv[1], sys.argv[2], sys.argv[3]
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=password, timeout=15, look_for_keys=False, allow_agent=False)

commands = [
    "curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/apps",
    "docker compose -f /home/dify/docker/docker-compose.yaml ps",
]

for cmd in commands:
    stdin, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='ignore')
    err = stderr.read().decode('utf-8', errors='ignore')
    code = stdout.channel.recv_exit_status()
    print(f"\n>>> {cmd}\n[exit={code}]")
    if out:
        print(out)
    if err:
        print(err)

ssh.close()
