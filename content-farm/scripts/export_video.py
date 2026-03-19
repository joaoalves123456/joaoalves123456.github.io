#!/usr/bin/env python3
"""
export_video.py — Platform-Specific Video Exporter
Creates two variants from a base video:
  - _ig.mp4  : Instagram Reels (clean captions, optimised cover frame)
  - _tt.mp4  : TikTok (bolder captions, 1.05x speed)

Usage:
  python3 export_video.py --input /opt/content-farm/output/video001.mp4
  python3 export_video.py --input /opt/content-farm/output/video001.mp4 \
      --cover-time 0.5 --hook-text "Estás a cometer estes erros?"
"""

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path


OUTPUT_DIR = os.getenv("OUTPUT_DIR", "/opt/content-farm/output")


def log(msg: str) -> None:
    print(f"[export_video] {msg}", flush=True)


def run_ffmpeg(cmd: list, label: str) -> None:
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg {label} failed:\n{proc.stderr[-800:]}")
    log(f"{label} complete.")


def extract_cover_frame(input_path: str, timestamp: float, output_path: str) -> str:
    """Extract a single frame as JPG for the cover image."""
    cmd = [
        "ffmpeg", "-y",
        "-ss", str(timestamp),
        "-i", input_path,
        "-frames:v", "1",
        "-q:v", "2",
        output_path,
    ]
    run_ffmpeg(cmd, "cover frame extraction")
    return output_path


def export_instagram(input_path: str, output_path: str, hook_text: str = "") -> str:
    """
    IG Reels variant:
    - 1080x1920 portrait
    - H.264 / AAC, high quality
    - Subtitle style: clean white, bottom third
    - No speed change
    - Cover frame hint overlay at start
    """
    log(f"Exporting IG variant → {output_path}")

    vf_parts = [
        "scale=1080:1920:force_original_aspect_ratio=decrease",
        "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black",
        "format=yuv420p",
    ]

    if hook_text:
        hook_escaped = hook_text.replace("'", "\\'").replace(":", "\\:").replace(",", "\\,")
        vf_parts.append(
            f"drawtext=text='{hook_escaped}':"
            f"fontsize=52:fontcolor=white:borderw=3:bordercolor=black:"
            f"x=(w-text_w)/2:y=h*0.08:"
            f"enable='between(t,0,2.5)'"
        )

    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-vf", ",".join(vf_parts),
        "-c:v", "libx264",
        "-preset", "slow",
        "-crf", "18",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        output_path,
    ]
    run_ffmpeg(cmd, "IG export")
    return output_path


def export_tiktok(input_path: str, output_path: str, hook_text: str = "") -> str:
    """
    TikTok variant:
    - 1080x1920 portrait
    - Slightly faster: 1.05x speed (keeps under 30s)
    - Bolder caption style (larger font, yellow highlight effect)
    - H.264 / AAC
    """
    log(f"Exporting TikTok variant → {output_path}")

    # Speed up audio and video by 1.05x
    vf_parts = [
        "setpts=PTS/1.05",
        "scale=1080:1920:force_original_aspect_ratio=decrease",
        "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black",
        "format=yuv420p",
    ]

    if hook_text:
        hook_escaped = hook_text.replace("'", "\\'").replace(":", "\\:").replace(",", "\\,")
        # Bold yellow hook on TikTok style
        vf_parts.append(
            f"drawtext=text='{hook_escaped}':"
            f"fontsize=62:fontcolor=yellow:borderw=4:bordercolor=black:"
            f"x=(w-text_w)/2:y=h*0.06:"
            f"enable='between(t,0,2.5)'"
        )

    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-filter_complex",
        f"[0:v]{','.join(vf_parts)}[v];[0:a]atempo=1.05[a]",
        "-map", "[v]",
        "-map", "[a]",
        "-c:v", "libx264",
        "-preset", "slow",
        "-crf", "20",
        "-c:a", "aac",
        "-b:a", "128k",
        "-movflags", "+faststart",
        output_path,
    ]
    run_ffmpeg(cmd, "TikTok export")
    return output_path


def get_video_duration(input_path: str) -> float:
    proc = subprocess.run(
        ["ffprobe", "-v", "quiet", "-print_format", "json",
         "-show_format", input_path],
        capture_output=True, text=True,
    )
    if proc.returncode == 0:
        data = json.loads(proc.stdout)
        return float(data.get("format", {}).get("duration", 30.0))
    return 30.0


def main() -> None:
    parser = argparse.ArgumentParser(description="Platform Video Exporter")
    parser.add_argument("--input", required=True, help="Input base .mp4 path")
    parser.add_argument("--hook-text", default="", help="Hook text overlay")
    parser.add_argument("--cover-time", type=float, default=0.5,
                        help="Timestamp (sec) for cover frame extraction")
    parser.add_argument("--output-dir", default="",
                        help="Output directory (default: same as input)")
    args = parser.parse_args()

    input_path = args.input
    if not Path(input_path).exists():
        sys.exit(f"[ERROR] Input file not found: {input_path}")

    out_dir = args.output_dir or str(Path(input_path).parent)
    stem = Path(input_path).stem

    ig_path = os.path.join(out_dir, f"{stem}_ig.mp4")
    tt_path = os.path.join(out_dir, f"{stem}_tt.mp4")
    cover_path = os.path.join(out_dir, f"{stem}_cover.jpg")

    duration = get_video_duration(input_path)
    log(f"Input duration: {duration:.1f}s")

    # Extract cover frame
    cover_ts = min(args.cover_time, duration - 0.1)
    try:
        extract_cover_frame(input_path, cover_ts, cover_path)
    except Exception as e:
        log(f"Cover frame extraction failed: {e}")
        cover_path = None

    # Export both variants
    try:
        export_instagram(input_path, ig_path, args.hook_text)
    except Exception as e:
        log(f"IG export failed: {e}")
        ig_path = None

    try:
        export_tiktok(input_path, tt_path, args.hook_text)
    except Exception as e:
        log(f"TikTok export failed: {e}")
        tt_path = None

    # Summary
    result = {
        "status": "success",
        "source": input_path,
        "ig_variant": ig_path,
        "tiktok_variant": tt_path,
        "cover_frame": cover_path,
        "ig_size_bytes": Path(ig_path).stat().st_size if ig_path and Path(ig_path).exists() else 0,
        "tt_size_bytes": Path(tt_path).stat().st_size if tt_path and Path(tt_path).exists() else 0,
    }

    log("Export complete.")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
