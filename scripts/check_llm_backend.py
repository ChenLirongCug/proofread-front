import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect('123.56.67.218', username='root', password='4XzubuntuWqJxxd7QQB@b', timeout=10)

# 查看 Dify 的模型提供商配置
stdin, stdout, stderr = client.exec_command(
    "cd /home/dify/docker && cat .env | grep -iE 'OPENAI|ANTHROPIC|ZHIPU|QWEN|DEEPSEEK|OLLAMA|MODEL|LLM|API_KEY' | grep -v PASSWORD | head -30"
)
print("=== Dify 模型配置 ===")
print(stdout.read().decode())

# 查看是否有 Ollama
stdin, stdout, stderr = client.exec_command("docker ps --format '{{.Names}}' | grep -iE 'ollama|vllm|lm-studio'")
print("=== 本地模型服务 ===")
out = stdout.read().decode().strip()
print(out if out else "(无本地模型容器)")

# 查看 Nginx upstream 配置实际指向哪些端口
stdin, stdout, stderr = client.exec_command("cat /etc/nginx/conf.d/*.conf 2>/dev/null || cat /etc/nginx/nginx.conf | grep -A5 upstream")
print("=== Nginx upstream ===")
print(stdout.read().decode()[:800])

client.close()
