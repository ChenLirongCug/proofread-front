import sys
import paramiko

host, user, password = sys.argv[1], sys.argv[2], sys.argv[3]
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=password, timeout=15, look_for_keys=False, allow_agent=False)

for cmd in [
    "tar -tf /home/dify.tar | head -n 80",
    "tar -tf /home/dify.tar | grep -Ei 'docker-compose|compose\\.ya?ml' | head -n 50",
    "ls -lah /home/dify | head -n 80",
    "find /home/dify -maxdepth 6 -type f | grep -Ei 'docker-compose|compose\\.ya?ml|\\.env' | head -n 80",
]:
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
