#!/usr/bin/env python3
"""
generate_video.py — Content Farm Video Generation Wrapper
Calls Ollama for image prompts, then Text-To-Video-AI for the final MP4.

Usage:
  python3 generate_video.py \
      --topic "3 erros comuns na alimentação" \
      --hook-text "Estás a cometer estes erros?" \
      --voiceover-text "Primeiro erro: saltar o pequeno-almoço..." \
      --visual-notes "Cozinha portuguesa moderna, luz natural" \
      --voice female \
      --output-path /opt/content-farm/output/video001.mp4
"""

import argparse
import json
import os
import subprocess
import sys
import time
import uuid
from pathlib import Path
import requests

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://ollama:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:8b")
TEXT_VIDEO_DIR = os.getenv("TEXT_VIDEO_DIR", "/opt/text-to-video-ai")
OUTPUT_DIR = os.getenv("OUTPUT_DIR", "/opt/content-farm/output")
VOICE_FEMALE = "pt-PT-RaquelNeural"
VOICE_MALE = "pt-PT-DuarteNeural"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def log(msg: str) -> None:
    print(f"[generate_video] {msg}", flush=True)


def ollama_generate(prompt: str) -> str:
    """Call Ollama REST API and return the response text."""
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
    }
    try:
        resp = requests.post(
            f"{OLLAMA_URL}/api/generate",
            json=payload,
            timeout=120,
        )
        resp.raise_for_status()
        return resp.json().get("response", "").strip()
    except requests.RequestException as e:
        log(f"Ollama error: {e}")
        raise


def build_image_prompt(topic: str, visual_notes: str) -> str:
    """Ask Ollama to generate a Stable Diffusion / stock-photo prompt."""
    system = (
        "You are a visual art director. Generate a concise English image prompt "
        "suitable for AI image generation (Stable Diffusion / DALL-E). "
        "The image will be used as a background for a Portuguese short-form video. "
        "Portrait orientation 9:16. Photorealistic, vibrant, modern. "
        "No text in the image. Return ONLY the prompt, no explanation."
    )
    user = (
        f"Video topic: {topic}\n"
        f"Visual notes from script: {visual_notes}\n\n"
        f"Generate the image prompt:"
    )
    return ollama_generate(f"{system}\n\n{user}")


def generate_tts_audio(text: str, voice: str, output_path: str) -> str:
    """Use edge-tts to generate voiceover audio."""
    import asyncio

    async def _run():
        try:
            import edge_tts
            communicate = edge_tts.Communicate(text, voice)
            await communicate.save(output_path)
        except ImportError:
            # Fallback to CLI
            proc = subprocess.run(
                ["edge-tts", "--voice", voice, "--text", text, "--write-media", output_path],
                capture_output=True,
                text=True,
            )
            if proc.returncode != 0:
                raise RuntimeError(f"edge-tts CLI failed: {proc.stderr}")

    asyncio.run(_run())
    return output_path


def generate_subtitles_whisper(audio_path: str, output_srt: str) -> str:
    """Transcribe audio with Whisper to generate subtitle SRT."""
    try:
        import whisper
        model = whisper.load_model("base")
        result = model.transcribe(audio_path, language="pt", word_timestamps=True)

        lines = []
        idx = 1
        for segment in result.get("segments", []):
            start = format_srt_time(segment["start"])
            end = format_srt_time(segment["end"])
            text = segment["text"].strip()
            lines.append(f"{idx}\n{start} --> {end}\n{text}\n")
            idx += 1

        with open(output_srt, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))
        return output_srt

    except ImportError:
        log("Whisper not available — generating empty SRT.")
        with open(output_srt, "w") as f:
            f.write("")
        return output_srt


def format_srt_time(seconds: float) -> str:
    ms = int((seconds % 1) * 1000)
    s = int(seconds) % 60
    m = int(seconds) // 60 % 60
    h = int(seconds) // 3600
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def burn_subtitles_ffmpeg(
    video_path: str, srt_path: str, hook_text: str, output_path: str
) -> str:
    """Burn karaoke-style subtitles and hook text overlay onto video."""
    # Hook text overlay (first 2 seconds)
    hook_escaped = hook_text.replace("'", "\\'").replace(":", "\\:")

    filter_complex = (
        # Subtitle burn-in (karaoke style)
        f"subtitles='{srt_path}':force_style='FontName=Arial,FontSize=24,"
        f"PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=2,"
        f"Bold=1,Alignment=2',"
        # Hook text overlay: large, centered, first 2 seconds
        f"drawtext=text='{hook_escaped}':fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:"
        f"fontsize=60:fontcolor=white:borderw=3:bordercolor=black:"
        f"x=(w-text_w)/2:y=(h-text_h)/2:enable='between(t,0,2.5)'"
    )

    cmd = [
        "ffmpeg", "-y",
        "-i", video_path,
        "-vf", filter_complex,
        "-c:v", "libx264",
        "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg subtitle burn failed:\n{proc.stderr}")
    return output_path


def create_video_from_image_audio(
    image_path: str, audio_path: str, duration: float, output_path: str
) -> str:
    """Compose image + audio into a portrait video with ffmpeg."""
    cmd = [
        "ffmpeg", "-y",
        "-loop", "1",
        "-i", image_path,
        "-i", audio_path,
        "-c:v", "libx264",
        "-tune", "stillimage",
        "-c:a", "aac",
        "-b:a", "128k",
        "-pix_fmt", "yuv420p",
        "-shortest",
        "-vf", "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black",
        output_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg image+audio compose failed:\n{proc.stderr}")
    return output_path


def try_text_to_video_ai(
    topic: str, voiceover_text: str, image_prompt: str, voice: str, output_path: str
) -> bool:
    """Attempt to call Text-To-Video-AI pipeline. Returns True on success."""
    tv_script = Path(TEXT_VIDEO_DIR) / "main.py"
    if not tv_script.exists():
        log("Text-To-Video-AI main.py not found. Using fallback pipeline.")
        return False

    env = os.environ.copy()
    env.update({
        "TOPIC": topic,
        "SCRIPT": voiceover_text,
        "IMAGE_PROMPT": image_prompt,
        "VOICE": voice,
        "OUTPUT_PATH": output_path,
    })

    proc = subprocess.run(
        [sys.executable, str(tv_script)],
        capture_output=True,
        text=True,
        cwd=TEXT_VIDEO_DIR,
        env=env,
        timeout=300,
    )

    if proc.returncode == 0:
        log("Text-To-Video-AI pipeline succeeded.")
        return True
    else:
        log(f"Text-To-Video-AI failed: {proc.stderr[-500:]}")
        return False


def fallback_pipeline(
    topic: str,
    hook_text: str,
    voiceover_text: str,
    image_prompt: str,
    voice: str,
    output_path: str,
    tmp_dir: str,
) -> str:
    """Fallback: TTS → Whisper → ffmpeg image+audio → burn subtitles."""
    log("Using fallback pipeline: edge-tts + ffmpeg")

    audio_path = os.path.join(tmp_dir, "voiceover.mp3")
    srt_path = os.path.join(tmp_dir, "subtitles.srt")
    raw_video = os.path.join(tmp_dir, "raw_video.mp4")

    # Step 1: TTS
    log("Generating voiceover with edge-tts...")
    generate_tts_audio(voiceover_text, voice, audio_path)

    # Step 2: Get audio duration
    probe = subprocess.run(
        [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_streams", audio_path,
        ],
        capture_output=True, text=True,
    )
    duration = 30.0
    if probe.returncode == 0:
        info = json.loads(probe.stdout)
        for stream in info.get("streams", []):
            if "duration" in stream:
                duration = float(stream["duration"])
                break

    # Step 3: Create a black background image (placeholder)
    # In production replace with actual AI-generated image
    bg_image = os.path.join(tmp_dir, "background.jpg")
    subprocess.run(
        [
            "ffmpeg", "-y", "-f", "lavfi",
            "-i", "color=c=0x1a1a2e:size=1080x1920:rate=30",
            "-frames:v", "1", bg_image,
        ],
        capture_output=True,
    )

    # Step 4: Compose image + audio
    log("Composing video...")
    create_video_from_image_audio(bg_image, audio_path, duration, raw_video)

    # Step 5: Whisper subtitles
    log("Generating subtitles with Whisper...")
    generate_subtitles_whisper(audio_path, srt_path)

    # Step 6: Burn subtitles
    log("Burning subtitles and hook overlay...")
    try:
        burn_subtitles_ffmpeg(raw_video, srt_path, hook_text, output_path)
    except Exception as e:
        log(f"Subtitle burn failed ({e}), using raw video.")
        import shutil
        shutil.copy(raw_video, output_path)

    return output_path


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(description="Content Farm Video Generator")
    parser.add_argument("--topic", required=True, help="Video topic")
    parser.add_argument("--hook-text", required=True, help="Hook text for screen overlay")
    parser.add_argument("--voiceover-text", default="", help="Full voiceover script")
    parser.add_argument("--visual-notes", default="", help="Visual direction notes")
    parser.add_argument("--voice", default="female", choices=["female", "male"],
                        help="TTS voice gender")
    parser.add_argument("--output-path", default="", help="Output .mp4 path")
    args = parser.parse_args()

    # Resolve output path
    output_path = args.output_path
    if not output_path:
        os.makedirs(OUTPUT_DIR, exist_ok=True)
        slug = args.topic[:30].lower().replace(" ", "_").replace("/", "-")
        uid = uuid.uuid4().hex[:6]
        output_path = os.path.join(OUTPUT_DIR, f"{slug}_{uid}.mp4")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    voice = VOICE_FEMALE if args.voice == "female" else VOICE_MALE

    # Tmp dir
    tmp_dir = os.path.join("/tmp", f"cfarm_{uuid.uuid4().hex[:8]}")
    os.makedirs(tmp_dir, exist_ok=True)

    log(f"Topic     : {args.topic}")
    log(f"Hook      : {args.hook_text}")
    log(f"Output    : {output_path}")
    log(f"Voice     : {voice}")

    # 1. Generate image prompt via Ollama
    log("Generating image prompt via Ollama...")
    try:
        image_prompt = build_image_prompt(args.topic, args.visual_notes or args.hook_text)
        log(f"Image prompt: {image_prompt[:100]}...")
    except Exception as e:
        log(f"Ollama unavailable ({e}). Using generic image prompt.")
        image_prompt = "Modern clean Portuguese kitchen, natural light, healthy food, portrait orientation"

    # 2. Compose voiceover text
    voiceover = args.voiceover_text or args.topic

    # 3. Try Text-To-Video-AI first, then fall back
    success = try_text_to_video_ai(
        args.topic, voiceover, image_prompt, voice, output_path
    )

    if not success:
        fallback_pipeline(
            args.topic,
            args.hook_text,
            voiceover,
            image_prompt,
            voice,
            output_path,
            tmp_dir,
        )

    # 4. Verify output
    if not Path(output_path).exists():
        sys.exit(f"[ERROR] Output file not created: {output_path}")

    file_size = Path(output_path).stat().st_size

    result = {
        "status": "success",
        "output_path": output_path,
        "file_size_bytes": file_size,
        "topic": args.topic,
        "hook_text": args.hook_text,
        "voice": voice,
        "image_prompt": image_prompt,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }

    log("Done.")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
