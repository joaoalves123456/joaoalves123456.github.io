#!/usr/bin/env python3
"""
health_check.py — Content Farm Health Monitor
Checks all services and system resources. Outputs JSON status.
Run via CRON every hour.

Usage:
  python3 health_check.py
  python3 health_check.py --quiet   # only print if issues found
  python3 health_check.py --fix     # auto-fix recoverable issues
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

import requests

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
N8N_URL = os.getenv("N8N_URL", "http://localhost:5678")
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OUTPUT_DIR = os.getenv("OUTPUT_DIR", "/opt/content-farm/output")
LOGS_DIR = os.getenv("LOGS_DIR", "/opt/content-farm/logs")
REQUIRED_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:8b")
MIN_FREE_GB = float(os.getenv("MIN_FREE_GB", "2"))
MAX_OUTPUT_GB = float(os.getenv("MAX_OUTPUT_GB", "10"))
VIDEO_MAX_AGE_DAYS = int(os.getenv("VIDEO_MAX_AGE_DAYS", "7"))


def log(msg: str) -> None:
    print(f"[health_check] {msg}", flush=True)


# ---------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------
def check_n8n() -> dict:
    try:
        resp = requests.get(f"{N8N_URL}/healthz", timeout=10)
        ok = resp.status_code in (200, 401)  # 401 = auth required = running
        return {"status": "ok" if ok else "fail", "code": resp.status_code, "url": N8N_URL}
    except requests.RequestException as e:
        return {"status": "fail", "error": str(e), "url": N8N_URL}


def check_ollama() -> dict:
    try:
        resp = requests.get(f"{OLLAMA_URL}/api/tags", timeout=15)
        resp.raise_for_status()
        data = resp.json()
        models = [m["name"] for m in data.get("models", [])]
        model_loaded = any(REQUIRED_MODEL in m for m in models)
        return {
            "status": "ok" if model_loaded else "warn",
            "models": models,
            "required_model": REQUIRED_MODEL,
            "model_loaded": model_loaded,
            "url": OLLAMA_URL,
        }
    except requests.RequestException as e:
        return {"status": "fail", "error": str(e), "url": OLLAMA_URL}


def check_disk_space() -> dict:
    total, used, free = shutil.disk_usage("/")
    free_gb = free / (1024 ** 3)
    total_gb = total / (1024 ** 3)
    used_pct = (used / total) * 100

    return {
        "status": "ok" if free_gb >= MIN_FREE_GB else "fail",
        "free_gb": round(free_gb, 2),
        "total_gb": round(total_gb, 2),
        "used_pct": round(used_pct, 1),
        "threshold_gb": MIN_FREE_GB,
    }


def check_output_dir(auto_fix: bool = False) -> dict:
    output_path = Path(OUTPUT_DIR)
    if not output_path.exists():
        output_path.mkdir(parents=True, exist_ok=True)
        return {"status": "ok", "note": "created output directory", "size_gb": 0}

    # Calculate size
    total_size = sum(f.stat().st_size for f in output_path.rglob("*") if f.is_file())
    size_gb = total_size / (1024 ** 3)

    deleted = []
    if size_gb > MAX_OUTPUT_GB and auto_fix:
        # Delete videos older than VIDEO_MAX_AGE_DAYS
        cutoff = time.time() - (VIDEO_MAX_AGE_DAYS * 86400)
        for f in sorted(output_path.glob("*.mp4"), key=lambda x: x.stat().st_mtime):
            if f.stat().st_mtime < cutoff:
                f.unlink()
                deleted.append(f.name)
                # Recalculate
                remaining = sum(
                    g.stat().st_size for g in output_path.rglob("*") if g.is_file()
                )
                if remaining / (1024 ** 3) <= MAX_OUTPUT_GB * 0.8:
                    break

    # Recount
    total_size = sum(f.stat().st_size for f in output_path.rglob("*") if f.is_file())
    size_gb = total_size / (1024 ** 3)
    video_count = len(list(output_path.glob("*.mp4")))

    status = "ok"
    if size_gb > MAX_OUTPUT_GB:
        status = "warn" if not auto_fix else "fixed"

    return {
        "status": status,
        "size_gb": round(size_gb, 2),
        "max_gb": MAX_OUTPUT_GB,
        "video_count": video_count,
        "deleted_files": deleted,
    }


def check_docker_services() -> dict:
    try:
        proc = subprocess.run(
            ["docker", "compose", "-f", "/opt/content-farm/docker-compose.yml", "ps", "--format", "json"],
            capture_output=True,
            text=True,
            timeout=15,
            cwd="/opt/content-farm",
        )
        if proc.returncode != 0:
            return {"status": "warn", "error": "docker compose not available or not in /opt/content-farm"}

        lines = [l for l in proc.stdout.strip().split("\n") if l.strip()]
        services = []
        for line in lines:
            try:
                svc = json.loads(line)
                services.append({
                    "name": svc.get("Name", svc.get("Service", "unknown")),
                    "state": svc.get("State", "unknown"),
                    "status": svc.get("Status", "unknown"),
                })
            except json.JSONDecodeError:
                pass

        all_running = all(s["state"] == "running" for s in services) if services else False
        return {
            "status": "ok" if all_running else "warn",
            "services": services,
        }
    except (subprocess.TimeoutExpired, FileNotFoundError) as e:
        return {"status": "warn", "error": str(e)}


# ---------------------------------------------------------------------------
# Auto-fix
# ---------------------------------------------------------------------------
def warmup_ollama_model(model: str) -> dict:
    """Load model into Ollama memory with a dummy request."""
    try:
        resp = requests.post(
            f"{OLLAMA_URL}/api/generate",
            json={"model": model, "prompt": "ping", "stream": False},
            timeout=60,
        )
        resp.raise_for_status()
        return {"status": "ok", "model": model}
    except requests.RequestException as e:
        return {"status": "fail", "error": str(e)}


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(description="Content Farm Health Check")
    parser.add_argument("--quiet", action="store_true",
                        help="Only print output if issues found")
    parser.add_argument("--fix", action="store_true",
                        help="Auto-fix recoverable issues (cleanup, warmup)")
    args = parser.parse_args()

    log("Running health check...")
    ts = datetime.utcnow().isoformat() + "Z"

    checks = {
        "timestamp": ts,
        "n8n": check_n8n(),
        "ollama": check_ollama(),
        "disk_space": check_disk_space(),
        "output_directory": check_output_dir(auto_fix=args.fix),
        "docker_services": check_docker_services(),
    }

    # Warmup model if requested and ollama is running
    if args.fix and checks["ollama"]["status"] in ("ok", "warn"):
        checks["ollama_warmup"] = warmup_ollama_model(REQUIRED_MODEL)

    # Overall status
    statuses = [v.get("status", "ok") for v in checks.values() if isinstance(v, dict)]
    if "fail" in statuses:
        overall = "FAIL"
    elif "warn" in statuses:
        overall = "WARN"
    else:
        overall = "OK"

    checks["overall"] = overall

    # Log to file
    Path(LOGS_DIR).mkdir(parents=True, exist_ok=True)
    log_path = os.path.join(LOGS_DIR, "health_latest.json")
    with open(log_path, "w") as f:
        json.dump(checks, f, indent=2)

    has_issues = overall != "OK"

    if not args.quiet or has_issues:
        print(json.dumps(checks, indent=2))

    if overall == "FAIL":
        sys.exit(1)


if __name__ == "__main__":
    main()
