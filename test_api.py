#!/usr/bin/env python3
import urllib.request, json
key = "app-LiHCB1XM1GgV3JFPUPozHcBo"
body = json.dumps({"inputs":{},"query":"test","response_mode":"blocking","user":"t"}).encode()
req = urllib.request.Request("http://127.0.0.1:5001/v1/chat-messages", data=body, method="POST")
req.add_header("Authorization", "Bearer " + key)
req.add_header("Content-Type", "application/json")
try:
    with urllib.request.urlopen(req, timeout=15) as r:
        print("STATUS:", r.status)
        print(r.read(300).decode())
except urllib.error.HTTPError as e:
    print("STATUS:", e.code)
    print(e.read(300).decode())
