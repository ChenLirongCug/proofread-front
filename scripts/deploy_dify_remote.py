import sys
import traceback
import paramiko


def run(ssh: paramiko.SSHClient, cmd: str):
    stdin, stdout, stderr = ssh.exec_command(cmd, get_pty=True)
    out = stdout.read().decode("utf-8", errors="ignore")
    err = stderr.read().decode("utf-8", errors="ignore")
    code = stdout.channel.recv_exit_status()
    print(f"\n>>> $ {cmd}")
    if out:
        print(out.strip())
    if err:
        print(err.strip())
    print(f"[exit={code}]")
    return code, out, err


def main():
    if len(sys.argv) < 4:
        print("Usage: deploy_dify_remote.py <host> <user> <password>")
        sys.exit(2)

    host, user, password = sys.argv[1], sys.argv[2], sys.argv[3]

    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

    try:
        ssh.connect(hostname=host, username=user, password=password, timeout=15, look_for_keys=False, allow_agent=False)

        # 1) 基础检查
        for cmd in [
            "whoami",
            "hostname",
            "ls -lah /home | head -n 50",
            "test -f /home/dify.tar && echo DIFY_TAR_FOUND || echo DIFY_TAR_MISSING",
            "docker --version",
            "docker compose version || docker-compose --version",
        ]:
            code, *_ = run(ssh, cmd)
            if code != 0 and "compose" in cmd:
                print("[WARN] docker compose 命令未通过，请检查 Docker Compose 安装")

        # 2) 解包
        prep_cmds = [
            "mkdir -p /home/dify-deploy",
            "rm -rf /home/dify-deploy/current",
            "mkdir -p /home/dify-deploy/current",
            "tar -xf /home/dify.tar -C /home/dify-deploy/current",
            "find /home/dify-deploy/current -maxdepth 5 -type f | grep -E '/(docker-compose\\.yml|compose\\.ya?ml)$' | head -n 5",
        ]
        for cmd in prep_cmds:
            code, *_ = run(ssh, cmd)
            if code != 0:
                print("[ERROR] 解包阶段失败")
                sys.exit(1)

        # 3) 定位 compose 目录并启动
        find_compose = "find /home/dify-deploy/current -maxdepth 5 -type f | grep -E '/(docker-compose\\.yml|compose\\.ya?ml)$' | head -n 1"
        code, out, _ = run(ssh, find_compose)
        compose_file = ""
        if code == 0 and out.strip():
            compose_file = out.strip().splitlines()[-1].strip()

        # 回退：Dify 源码常见目录
        if not compose_file:
            fallback_compose = "/home/dify/docker/docker-compose.yaml"
            test_cmd = f"test -f {fallback_compose} && echo {fallback_compose}"
            t_code, t_out, _ = run(ssh, test_cmd)
            if t_code == 0 and t_out.strip():
                compose_file = t_out.strip().splitlines()[-1].strip()

        if not compose_file:
            print("[ERROR] 未找到 compose 文件，无法自动启动")
            sys.exit(1)

        compose_dir = compose_file.rsplit("/", 1)[0]
        print(f"[INFO] compose_file={compose_file}")
        print(f"[INFO] compose_dir={compose_dir}")

        up_cmd = f"cd {compose_dir} && docker compose -f {compose_file} up -d"
        code, *_ = run(ssh, up_cmd)
        if code != 0:
            # 兼容老命令
            up_cmd2 = f"cd {compose_dir} && docker-compose -f {compose_file} up -d"
            code, *_ = run(ssh, up_cmd2)
            if code != 0:
                print("[ERROR] 启动容器失败")
                sys.exit(1)

        # 4) 状态检查
        ps_cmd = f"cd {compose_dir} && (docker compose -f {compose_file} ps || docker-compose -f {compose_file} ps)"
        run(ssh, ps_cmd)

        # 尝试输出最近日志（便于诊断）
        logs_cmd = f"cd {compose_dir} && (docker compose -f {compose_file} logs --tail=50 || docker-compose -f {compose_file} logs --tail=50)"
        run(ssh, logs_cmd)

        print("\n[SUCCESS] 远程部署流程已执行完成。")

    except Exception as e:
        print("[FATAL] 部署异常:", e)
        traceback.print_exc()
        sys.exit(1)
    finally:
        try:
            ssh.close()
        except Exception:
            pass


if __name__ == "__main__":
    main()
