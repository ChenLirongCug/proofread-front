"""
为 app 003aa258 创建 API key（带 CSRF token）
"""
import paramiko, json, base64, re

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

# 登录，保存所有 cookie（含 access_token 和 csrf_token）
print("── 登录 ──")
login_out, _ = run(ssh, f"""curl -sv -X POST {BASE}/console/api/login \
  -H 'Content-Type: application/json' \
  -c /tmp/cookie.txt -b /tmp/cookie.txt \
  -d '{{"email":"{EMAIL}","password":"{PWD_B64}","language":"zh-Hans","remember_me":true}}' 2>&1""", 20)

# 从 -v 输出提取 set-cookie
access_token = ""
csrf_token = ""
for line in login_out.splitlines():
    m = re.search(r'access_token=([^;]+)', line, re.I)
    if m: access_token = m.group(1)
    m = re.search(r'csrf_token=([^;]+)', line, re.I)
    if m: csrf_token = m.group(1)

# 也从 cookie 文件读取
cookie_out, _ = run(ssh, "cat /tmp/cookie.txt")
for line in cookie_out.splitlines():
    if "access_token" in line and not access_token:
        access_token = line.strip().split()[-1]
    if "csrf_token" in line and not csrf_token:
        csrf_token = line.strip().split()[-1]

print(f"access_token: {access_token[:30]}...")
print(f"csrf_token:   {csrf_token[:30]}..." if csrf_token else "csrf_token: 未找到")

# 列出现有 keys（GET，不需要 CSRF）
print(f"\n── 列出现有 API keys ──")
list_out, _ = run(ssh, f"""curl -s "{BASE}/console/api/apps/{APP_ID}/api-keys" \
  -H "Authorization: Bearer {access_token}" \
  -b /tmp/cookie.txt""", 20)
print(list_out[:600])

try:
    existing = json.loads(list_out)
    if isinstance(existing, dict) and existing.get("data"):
        keys = existing["data"]
        if keys:
            print(f"\n✅ 已有 {len(keys)} 个 key:")
            for k in keys:
                print(f"   {k.get('token','?')}")
            print(f"\n请将 .env 中 DIFY_API_KEY 改为：\nDIFY_API_KEY={keys[0]['token']}")
            ssh.close()
            exit(0)
except:
    pass

# 创建新 key（POST，需要 CSRF）
print(f"\n── 创建新 API key ──")
create_out, _ = run(ssh, f"""curl -s -X POST "{BASE}/console/api/apps/{APP_ID}/api-keys" \
  -H "Authorization: Bearer {access_token}" \
  -H "X-Csrf-Token: {csrf_token}" \
  -H "Content-Type: application/json" \
  -b /tmp/cookie.txt \
  -d '{{}}'""", 20)
print(f"响应: {create_out[:500]}")

try:
    result = json.loads(create_out)
    new_key = result.get("token", "")
    if new_key:
        print(f"\n✅ 新 API Key: {new_key}")
        print(f"\n请将 .env 中 DIFY_API_KEY 改为：\nDIFY_API_KEY={new_key}")
    else:
        print(f"未能提取 key")
except Exception as e:
    print(f"解析失败: {e}, 原始: {create_out}")

ssh.close()
