import paramiko
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect('123.56.67.218', 22, 'root', '4XzubuntuWqJxxd7QQB@b', timeout=15)
cmds = [
    'free -m | grep Mem',
    'nproc',
    'docker stats --no-stream --format "{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}"',
]
for c in cmds:
    print(f'\n=== {c} ===')
    _, o, _ = ssh.exec_command(c)
    print(o.read().decode())
ssh.close()
