#!/usr/bin/env python3
"""Сборщик показателей сервера для админ-панели.

Запускается на самом сервере (systemd-таймер), а не в контейнере приложения. Пишет один JSON-файл,
который бэкенд читает только для чтения. Команды фиксированы, аргументы извне не принимаются.
В файл не попадают переменные окружения, аргументы процессов и содержимое логов - только числа,
имена контейнеров и их состояния.

    python3 collect.py /root/ChristApp/metrics/host.json
"""
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone

PROJECT = os.environ.get("COMPOSE_PROJECT", "christapp-prod")
DEPLOY_SHA_FILE = os.environ.get("DEPLOY_SHA_FILE", "/root/.christapp-deploy/current-sha")


def run(*args):
    try:
        return subprocess.run(args, capture_output=True, text=True, timeout=30, check=True).stdout
    except (OSError, subprocess.SubprocessError):
        return ""


def cpu_times():
    with open("/proc/stat") as f:
        v = [int(x) for x in f.readline().split()[1:]]
    return v[3] + v[4], sum(v[:8])


def cpu_pct():
    try:
        idle1, total1 = cpu_times()
        time.sleep(1)
        idle2, total2 = cpu_times()
        return round(100 * (1 - (idle2 - idle1) / (total2 - total1)), 1)
    except (OSError, ValueError, ZeroDivisionError, IndexError):
        return None


def memory():
    try:
        with open("/proc/meminfo") as f:
            info = {k: int(v.split()[0]) for k, v in (line.split(":", 1) for line in f)}
        total = info["MemTotal"]
        return {"usedMb": round((total - info["MemAvailable"]) / 1024), "totalMb": round(total / 1024)}
    except (OSError, ValueError, KeyError):
        return None


def disk():
    u = shutil.disk_usage("/")
    return {"usedGb": round(u.used / 1024**3, 1), "totalGb": round(u.total / 1024**3, 1)}


def uptime():
    try:
        with open("/proc/uptime") as f:
            return int(float(f.read().split()[0]))
    except (OSError, ValueError):
        return None


def to_mb(text):
    m = re.match(r"\s*([\d.]+)\s*([kKMGT]?)i?B", text or "")
    if not m:
        return None
    factor = {"": 1 / 1e6, "K": 1 / 1e3, "M": 1, "G": 1e3, "T": 1e6}[m.group(2).upper()]
    return round(float(m.group(1)) * factor, 1)


def containers():
    ids = run("docker", "ps", "-aq", "--filter", f"label=com.docker.compose.project={PROJECT}").split()
    if not ids:
        return [], []
    fmt = "{{.Name}}|{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{end}}|{{.RestartCount}}|{{.LogPath}}"
    out, logs = [], []
    for line in run("docker", "inspect", "--format", fmt, *ids).splitlines():
        parts = line.split("|")
        if len(parts) != 5:
            continue
        name, state, health, restarts, log_path = parts
        out.append({"name": name.lstrip("/"), "state": state, "health": health or None, "restarts": int(restarts or 0)})
        logs.append(log_path)
    return out, logs


def docker_usage():
    sizes = {}
    for line in run("docker", "system", "df", "--format", "{{.Type}}|{{.Size}}").splitlines():
        kind, _, size = line.partition("|")
        sizes[kind] = to_mb(size)
    return {
        "imagesMb": sizes.get("Images"),
        "containersMb": sizes.get("Containers"),
        "volumesMb": sizes.get("Local Volumes"),
        "buildCacheMb": sizes.get("Build Cache"),
    }


def logs_mb(paths):
    total, found = 0, False
    for path in paths:
        for f in glob.glob(glob.escape(path) + "*") if path else []:
            try:
                total += os.path.getsize(f)
                found = True
            except OSError:
                pass
    return round(total / 1e6, 1) if found else None


def deploy():
    try:
        with open(DEPLOY_SHA_FILE) as f:
            sha = f.read().strip()[:40]
        at = datetime.fromtimestamp(os.path.getmtime(DEPLOY_SHA_FILE), timezone.utc).isoformat()
        return {"sha": sha, "at": at}
    except OSError:
        return {"sha": None, "at": None}


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: collect.py OUTPUT.json")
    target = os.path.abspath(sys.argv[1])
    found, log_paths = containers()
    data = {
        "collectedAt": datetime.now(timezone.utc).isoformat(),
        "cpuPct": cpu_pct(),
        "memory": memory(),
        "disk": disk(),
        "uptimeSec": uptime(),
        "containers": found,
        "docker": {**docker_usage(), "logsMb": logs_mb(log_paths)},
        "deploy": deploy(),
    }
    os.makedirs(os.path.dirname(target), exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(target))
    with os.fdopen(fd, "w") as f:
        json.dump(data, f)
    os.chmod(tmp, 0o644)
    os.replace(tmp, target)  # приложение никогда не увидит недописанный файл


if __name__ == "__main__":
    main()
