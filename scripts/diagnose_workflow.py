"""
诊断 Dify Workflow 应用接口
目标 app: 003aa258-1fec-438f-8196-305a32a0c7f1 (workflow 类型)
"""
import paramiko
import json

HOST = "123.56.67.218"
USER = "root"
PASS = "4XzubuntuWqJxxd7QQB@b"

# 从 .env 读取
API_KEY = "app-LiHCB1XM1GgV3JFPUPozHcBo"
APP_ID  = "003aa258-1fec-438f-8196-305a32a0c7f1"
BASE    = "http://127.0.0.1:9090"

def run(ssh, cmd, timeout=30):
    _, o, e = ssh.exec_command(cmd, timeout=timeout)
    out = o.read().decode(errors="replace")
    err = e.read().decode(errors="replace")
    return out, err

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, 22, USER, PASS, timeout=15)

print("=== 1. 登录 Dify 控制台，获取 app 信息 ===")
login_cmd = f"""curl -s -X POST {BASE}/console/api/login \
  -H 'Content-Type: application/json' \
  -d '{{"email":"chenlirong_123@126.com","password":"Q0xSMzYxbmNo","language":"zh-Hans","remember_me":true}}' \
  -c /tmp/dify_cookie.txt | python3 -c "import sys,json; d=json.load(sys.stdin); print('result:', d.get('result'), '| token_in_cookie:', 'set-cookie' in str(d))"
"""
# password is base64 of CLR361nch
import base64
pwd_b64 = base64.b64encode(b"CLR361nch").decode()
login_cmd2 = f"""curl -s -X POST {BASE}/console/api/login \
  -H 'Content-Type: application/json' \
  -d '{{"email":"chenlirong_123@126.com","password":"{pwd_b64}","language":"zh-Hans","remember_me":true}}' \
  -c /tmp/dify_cookie.txt -b /tmp/dify_cookie.txt"""
out, _ = run(ssh, login_cmd2)
print(out[:500])

print("\n=== 2. 用当前 API Key 测试 /v1/chat-messages (chatbot 接口) ===")
chat_cmd = f"""curl -s -o /dev/null -w '%{{http_code}}' -X POST {BASE}/v1/chat-messages \
  -H 'Authorization: Bearer {API_KEY}' \
  -H 'Content-Type: application/json' \
  -d '{{"query":"test","inputs":{{}},"response_mode":"blocking","user":"test"}}' """
out, _ = run(ssh, chat_cmd, 60)
print(f"  /v1/chat-messages HTTP状态: {out.strip()}")

print("\n=== 3. 用当前 API Key 测试 /v1/workflows/run (workflow 接口) ===")
wf_cmd = f"""curl -s -w '\\n%{{http_code}}' -X POST {BASE}/v1/workflows/run \
  -H 'Authorization: Bearer {API_KEY}' \
  -H 'Content-Type: application/json' \
  -d '{{"inputs":{{"text":"测试"}},"response_mode":"blocking","user":"test"}}'"""
out, _ = run(ssh, wf_cmd, 60)
lines = out.strip().split("\n")
status = lines[-1] if lines else "?"
body   = "\n".join(lines[:-1])[:400]
print(f"  /v1/workflows/run HTTP状态: {status}")
print(f"  响应: {body}")

print("\n=== 4. 查询 Dify 数据库，找 app 003aa258 的类型和 API key ===")
db_cmd = """docker exec docker-db_postgres-1 psql -U postgres -d dify -t -c \
  "SELECT id, name, mode, api_rph, api_rpm FROM apps WHERE id='003aa258-1fec-438f-8196-305a32a0c7f1';" 2>/dev/null"""
out, _ = run(ssh, db_cmd)
print(f"  app 信息: {out.strip()}")

print("\n=== 5. 找该 app 的 API Key ===")
key_cmd = """docker exec docker-db_postgres-1 psql -U postgres -d dify -t -c \
  "SELECT token, type FROM api_tokens WHERE app_id='003aa258-1fec-438f-8196-305a32a0c7f1' LIMIT 3;" 2>/dev/null"""
out, _ = run(ssh, key_cmd)
print(f"  API keys: {out.strip()}")

print("\n=== 6. 当前 API Key 对应的 app ===")
cur_key_cmd = f"""docker exec docker-db_postgres-1 psql -U postgres -d dify -t -c \
  "SELECT a.id, a.name, a.mode, t.token FROM api_tokens t JOIN apps a ON t.app_id=a.id WHERE t.token='{API_KEY}';" 2>/dev/null"""
out, _ = run(ssh, cur_key_cmd)
print(f"  当前 key 对应 app: {out.strip()}")

ssh.close()
