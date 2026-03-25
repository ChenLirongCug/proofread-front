#!/usr/bin/env python3
import urllib.request, json, socket
key = "app-LiHCB1XM1GgV3JFPUPozHcBo"
# Test through nginx (same path as Node.js proxy)
body = json.dumps({"inputs":{},"query":"test","response_mode":"blocking","user":"t"}).encode()
req = urllib.request.Request("http://127.0.0.1:8080/v1/chat-messages", data=body, method="POST")
req.add_header("Authorization", "Bearer " + key)
req.add_header("Content-Type", "application/json")
print("Sending request via nginx (127.0.0.1:8080)...")
try:
    with urllib.request.urlopen(req, timeout=120) as r:
        print("STATUS:", r.status)
        data = r.read(2000)
        print(data.decode()[:500])
except urllib.error.HTTPError as e:
    print("STATUS:", e.code)
    print(e.read(300).decode())
except socket.timeout:
    print("TIMEOUT after 120 seconds")
