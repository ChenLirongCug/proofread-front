import paramiko
import time

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

print('等待 api 容器完成初始化 (50s)...')
time.sleep(50)

# 测试 API
cmd = (
    'curl -s -o /dev/null -w "%{http_code}" '
    '-X POST http://localhost:9090/v1/chat-messages '
    '-H "Authorization: Bearer app-YrWaHkIYDmMjJ6I6tgG4SFxX" '
    '-H "Content-Type: application/json" '
    '-d \'{"inputs":{},"query":"test","response_mode":"blocking","user":"health-check"}\' '
    '--max-time 15 2>&1'
)
stdin, stdout, stderr = client.exec_command(cmd, timeout=20)
code = stdout.read().decode().strip()
print(f'HTTP 状态码: {code}')

if code == '200':
    print('✅ API 正常，502 已修复')
elif code == '502':
    print('❌ 仍然 502，api 容器还未就绪')
    # 查 api-2 日志
    stdin, stdout, stderr = client.exec_command('docker logs docker-api-2 --tail 5 2>&1')
    print('api-2 日志:', stdout.read().decode())
else:
    print(f'状态码 {code}，服务已响应（非 502）')

client.close()
