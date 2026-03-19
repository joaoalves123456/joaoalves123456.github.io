#!/usr/bin/env python3
"""
pull_analytics.py — Analytics Collector
Fetches performance data from Gumroad sales API and saves to logs/.
Can be called by n8n via Execute Command node.

Usage:
  python3 pull_analytics.py
  python3 pull_analytics.py --days 7
  python3 pull_analytics.py --platform gumroad

Required env vars:
  GUMROAD_ACCESS_TOKEN  — from https://app.gumroad.com/settings/advanced
  (Optional) IG_ACCESS_TOKEN, TT_ACCESS_TOKEN — for future use
"""

import argparse
import json
import os
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path

import requests

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
LOGS_DIR = os.getenv("LOGS_DIR", "/opt/content-farm/logs")
GUMROAD_TOKEN = os.getenv("GUMROAD_ACCESS_TOKEN", "")
GUMROAD_API = "https://api.gumroad.com/v2"


def log(msg: str) -> None:
    print(f"[pull_analytics] {msg}", flush=True)


# ---------------------------------------------------------------------------
# Gumroad
# ---------------------------------------------------------------------------
def fetch_gumroad_sales(days: int = 7) -> dict:
    """Fetch recent sales from Gumroad API."""
    if not GUMROAD_TOKEN:
        log("GUMROAD_ACCESS_TOKEN not set. Skipping Gumroad fetch.")
        return {"error": "no_token", "sales": []}

    after = (datetime.utcnow() - timedelta(days=days)).strftime("%Y-%m-%d")

    try:
        resp = requests.get(
            f"{GUMROAD_API}/sales",
            params={"access_token": GUMROAD_TOKEN, "after": after},
            timeout=30,
        )
        resp.raise_for_status()
        data = resp.json()
        sales = data.get("sales", [])
        log(f"Gumroad: fetched {len(sales)} sales in last {days} days.")
        return {
            "platform": "gumroad",
            "period_days": days,
            "total_sales": len(sales),
            "revenue_eur": sum(float(s.get("price", 0)) / 100 for s in sales),
            "sales": [
                {
                    "id": s.get("id"),
                    "product_name": s.get("product_name"),
                    "price": s.get("price"),
                    "created_at": s.get("created_at"),
                    "country": s.get("country"),
                }
                for s in sales
            ],
        }
    except requests.RequestException as e:
        log(f"Gumroad API error: {e}")
        return {"error": str(e), "sales": []}


def fetch_gumroad_products() -> dict:
    """Fetch product list from Gumroad."""
    if not GUMROAD_TOKEN:
        return {"error": "no_token", "products": []}
    try:
        resp = requests.get(
            f"{GUMROAD_API}/products",
            params={"access_token": GUMROAD_TOKEN},
            timeout=30,
        )
        resp.raise_for_status()
        products = resp.json().get("products", [])
        log(f"Gumroad: {len(products)} products found.")
        return {
            "platform": "gumroad",
            "products": [
                {
                    "id": p.get("id"),
                    "name": p.get("name"),
                    "price": p.get("price"),
                    "sales_count": p.get("sales_count"),
                    "revenue": p.get("revenue"),
                    "url": p.get("short_url"),
                }
                for p in products
            ],
        }
    except requests.RequestException as e:
        log(f"Gumroad products error: {e}")
        return {"error": str(e), "products": []}


# ---------------------------------------------------------------------------
# Video metrics (placeholder — replace with IG/TT API when available)
# ---------------------------------------------------------------------------
def fetch_local_video_stats() -> dict:
    """
    Read any locally saved analytics JSON files and aggregate.
    Placeholder for when IG/TT API tokens are configured.
    """
    output_dir = os.getenv("OUTPUT_DIR", "/opt/content-farm/output")
    videos = list(Path(output_dir).glob("*.mp4"))

    stats = []
    for v in videos:
        stat = v.stat()
        stats.append({
            "filename": v.name,
            "size_mb": round(stat.st_size / 1024 / 1024, 2),
            "created": datetime.fromtimestamp(stat.st_ctime).isoformat(),
        })

    return {
        "platform": "local",
        "total_videos": len(videos),
        "videos": sorted(stats, key=lambda x: x["created"], reverse=True)[:20],
    }


# ---------------------------------------------------------------------------
# Save
# ---------------------------------------------------------------------------
def save_analytics(data: dict, date_str: str) -> str:
    Path(LOGS_DIR).mkdir(parents=True, exist_ok=True)
    out_path = os.path.join(LOGS_DIR, f"analytics_{date_str}.json")

    # Merge with existing file if it exists
    existing = {}
    if Path(out_path).exists():
        with open(out_path) as f:
            existing = json.load(f)

    existing.update(data)
    existing["last_updated"] = datetime.utcnow().isoformat() + "Z"

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(existing, f, ensure_ascii=False, indent=2)

    log(f"Analytics saved → {out_path}")
    return out_path


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(description="Pull analytics from all platforms")
    parser.add_argument("--days", type=int, default=7, help="Days to look back")
    parser.add_argument("--platform", default="all",
                        choices=["all", "gumroad", "local"])
    args = parser.parse_args()

    date_str = datetime.utcnow().strftime("%Y-%m-%d")
    results = {"date": date_str, "collected_at": datetime.utcnow().isoformat() + "Z"}

    if args.platform in ("all", "gumroad"):
        results["gumroad_sales"] = fetch_gumroad_sales(args.days)
        results["gumroad_products"] = fetch_gumroad_products()

    if args.platform in ("all", "local"):
        results["local_videos"] = fetch_local_video_stats()

    out_path = save_analytics(results, date_str)

    # n8n-friendly output
    print(json.dumps({
        "status": "success",
        "output_file": out_path,
        "summary": {
            "date": date_str,
            "gumroad_sales": results.get("gumroad_sales", {}).get("total_sales", 0),
            "gumroad_revenue_eur": results.get("gumroad_sales", {}).get("revenue_eur", 0),
            "local_videos": results.get("local_videos", {}).get("total_videos", 0),
        },
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
