"""
为 app 003aa258 创建 API key，并打印出来用于更新 .env
"""
import paramiko, json, base64

HOST = "123.56.67.218"
USER = "root"
PASS = "4XzubuntuWqJxxd7QQB@b"
BASE = "http://127.0.0.1:9090"
APP_ID = "003aa258-1fec-438f-8196-305a32a0c7f1"
EMAIL = "chenlirong_123@126.com"
PWD_B64 = base64.b64encode(b"CLR361nch").decode()

def run(ssh, cmd, timeout=30):
    _, o, e = ssh.exec_command(cmd, timeout=timeout)
    return o.read().decode(errors="replace"), e.read().decode(errors="replace")

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, 22, USER, PASS, timeout=15)

# 1. 登录获取 access_token
print("── 登录 Dify 控制台 ──")
login, _ = run(ssh, f"""curl -s -X POST {BASE}/console/api/login \
  -H 'Content-Type: application/json' \
  -c /tmp/cookie.txt \
  -d '{{"email":"{EMAIL}","password":"{PWD_B64}","language":"zh-Hans","remember_me":true}}'""", 20)
print(login[:200])

# 从 cookie 中提取 access_token
cookie_out, _ = run(ssh, "cat /tmp/cookie.txt")
access_token = ""
for line in cookie_out.splitlines():
    if "access_token" in line:
        parts = line.strip().split()
        if parts:
            access_token = parts[-1]
        break
print(f"access_token: {access_token[:40]}..." if access_token else "未找到 access_token，尝试从响应提取")

if not access_token:
    # 尝试从 JSON 响应提取
    try:
        d = json.loads(login)
        access_token = d.get("data", {}).get("access_token", "")
    except:
        pass

# 2. 用 cookie 为目标 app 创建 API key
print(f"\n── 为 app {APP_ID} 创建 API key ──")
create_key, _ = run(ssh, f"""curl -s -X POST {BASE}/console/api/apps/{APP_ID}/api-keys \
  -H 'Content-Type: application/json' \
  -b /tmp/cookie.txt \
  -H 'Authorization: Bearer {access_token}'""", 20)
print(f"创建结果: {create_key[:500]}")

try:
    result = json.loads(create_key)
    new_key = result.get("token", "")
    if new_key:
        print(f"\n✅ 新 API Key: {new_key}")
        print(f"\n请将 .env 中的 DIFY_API_KEY 改为：")
        print(f"DIFY_API_KEY={new_key}")
    else:
        print(f"未能提取 key，原始响应: {create_key}")
except Exception as e:
    print(f"解析失败: {e}")

# 3. 列出所有 API keys（验证）
print(f"\n── 列出 app {APP_ID} 的所有 API keys ──")
list_keys, _ = run(ssh, f"""curl -s {BASE}/console/api/apps/{APP_ID}/api-keys \
  -H 'Authorization: Bearer {access_token}' \
  -b /tmp/cookie.txt""", 20)
print(list_keys[:600])

ssh.close()
