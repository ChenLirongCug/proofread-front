import paramiko

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect('123.56.67.218', 22, 'root', '4XzubuntuWqJxxd7QQB@b', timeout=15)
key = 'app-mcXcXOWcWwgvB7zidykl7mzX'
body = '{"query":"test","inputs":{},"response_mode":"blocking","user":"test"}'
cmd = f'curl -s -w "\\n%{{http_code}}" -X POST http://127.0.0.1:9090/v1/chat-messages -H "Authorization: Bearer {key}" -H "Content-Type: application/json" -d \'{body}\''
_, o, _ = ssh.exec_command(cmd, timeout=60)
out = o.read().decode(errors='replace')
lines = out.strip().split('\n')
status = lines[-1]
body_resp = '\n'.join(lines[:-1])[:300]
print(f'HTTP状态: {status}')
print(f'响应: {body_resp}')
ssh.close()
