import paramiko, sys

host = '123.56.67.218'
user = 'root'
pw = '4XzubuntuWqJxxd7QQB@b'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(hostname=host, username=user, password=pw, timeout=15, look_for_keys=False, allow_agent=False)

def run(cmd):
    _, o, e = ssh.exec_command(cmd)
    out = o.read().decode('utf-8', errors='ignore')
    err = e.read().decode('utf-8', errors='ignore')
    return out + err

print('=== iptables INPUT ===')
print(run('iptables -L INPUT -n --line-numbers 2>&1 | head -40'))

print('=== syslog filter entries ===')
print(run('grep -i "filter" /var/log/syslog 2>/dev/null | tail -10'))
print(run('grep -i "filter" /var/log/messages 2>/dev/null | tail -10'))

print('=== web logs ===')
print(run('docker logs docker-web-1 --tail 20 2>&1'))

print('=== curl signin ===')
print(run('curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://123.56.67.218:8080/signin'))

print('=== api recent errors ===')
print(run('docker logs docker-api-1 --tail 50 2>&1 | grep -i "filter\|error\|58.19" | head -20'))

ssh.close()
