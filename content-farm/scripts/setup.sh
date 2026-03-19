#!/usr/bin/env bash
# =============================================================================
# Content Farm — Full Setup Script
# Run as root on Ubuntu VPS with Docker already installed
# =============================================================================

set -euo pipefail

FARM_DIR="/opt/content-farm"
TEXT_VIDEO_DIR="/opt/text-to-video-ai"
OLLAMA_URL="http://localhost:11434"
MODEL="qwen3:8b"

GREEN="\033[0;32m"
YELLOW="\033[1;33m"
RED="\033[0;31m"
NC="\033[0m"

log()  { echo -e "${GREEN}[SETUP]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC}  $*"; }
fail() { echo -e "${RED}[FAIL]${NC}  $*"; exit 1; }

# ---------------------------------------------------------------------------
# 1. Create directory structure
# ---------------------------------------------------------------------------
log "Creating directory structure under ${FARM_DIR}..."
mkdir -p \
  "${FARM_DIR}/output" \
  "${FARM_DIR}/topics" \
  "${FARM_DIR}/logs" \
  "${FARM_DIR}/funnel/link-in-bio" \
  "${FARM_DIR}/funnel/sales-page" \
  "${FARM_DIR}/funnel/thank-you" \
  "${FARM_DIR}/products" \
  "${FARM_DIR}/prompts" \
  "${FARM_DIR}/scripts" \
  "${FARM_DIR}/nginx/certs"

log "Directories created."

# ---------------------------------------------------------------------------
# 2. Copy project files from repo to /opt (if running from repo)
# ---------------------------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

log "Syncing project files to ${FARM_DIR}..."
rsync -av --exclude 'output/' --exclude 'logs/' \
  "${REPO_ROOT}/" "${FARM_DIR}/" 2>/dev/null || true

# ---------------------------------------------------------------------------
# 3. Start Docker Compose
# ---------------------------------------------------------------------------
log "Starting Docker services..."
cd "${FARM_DIR}"

if [ ! -f docker-compose.yml ]; then
  fail "docker-compose.yml not found in ${FARM_DIR}. Run this script from the repo directory."
fi

docker compose up -d --build
log "Docker services started."

# ---------------------------------------------------------------------------
# 4. Wait for Ollama to be healthy
# ---------------------------------------------------------------------------
log "Waiting for Ollama to become healthy..."
MAX_WAIT=120
ELAPSED=0
until curl -sf "${OLLAMA_URL}/api/tags" > /dev/null 2>&1; do
  if [ "$ELAPSED" -ge "$MAX_WAIT" ]; then
    fail "Ollama did not start within ${MAX_WAIT}s. Check: docker logs ollama"
  fi
  echo -n "."
  sleep 3
  ELAPSED=$((ELAPSED + 3))
done
echo ""
log "Ollama is healthy."

# ---------------------------------------------------------------------------
# 5. Pull qwen3:8b model
# ---------------------------------------------------------------------------
log "Pulling model: ${MODEL} (this may take several minutes)..."
docker exec ollama ollama pull "${MODEL}"
log "Model ${MODEL} ready."

# ---------------------------------------------------------------------------
# 6. Clone Text-To-Video-AI
# ---------------------------------------------------------------------------
if [ -d "${TEXT_VIDEO_DIR}/.git" ]; then
  log "Text-To-Video-AI already cloned. Pulling latest..."
  git -C "${TEXT_VIDEO_DIR}" pull --ff-only || warn "Could not update repo."
else
  log "Cloning Text-To-Video-AI..."
  git clone https://github.com/SamurAIGPT/Text-To-Video-AI.git "${TEXT_VIDEO_DIR}"
fi

# ---------------------------------------------------------------------------
# 7. Install Python dependencies
# ---------------------------------------------------------------------------
log "Installing Python dependencies for Text-To-Video-AI..."
pip3 install --break-system-packages -r "${TEXT_VIDEO_DIR}/requirements.txt" || \
  warn "Some packages may have failed. Check manually if video generation fails."

# Install additional dependencies needed by our wrapper scripts
pip3 install --break-system-packages \
  requests \
  edge-tts \
  openai-whisper \
  reportlab \
  Pillow 2>/dev/null || warn "Some extra packages failed — non-critical."

# ---------------------------------------------------------------------------
# 8. Configure Text-To-Video-AI .env
# ---------------------------------------------------------------------------
log "Configuring Text-To-Video-AI .env..."
cat > "${TEXT_VIDEO_DIR}/.env" <<'DOTENV'
LLM_PROVIDER=ollama
OLLAMA_MODEL=qwen3:8b
OLLAMA_BASE_URL=http://localhost:11434

TTS_PROVIDER=edgetts
EDGE_TTS_VOICE_FEMALE=pt-PT-RaquelNeural
EDGE_TTS_VOICE_MALE=pt-PT-DuarteNeural

STT_PROVIDER=whisper
WHISPER_MODEL=base

VIDEO_ORIENTATION=portrait
VIDEO_WIDTH=1080
VIDEO_HEIGHT=1920

CAPTIONS_ENABLED=true
CAPTIONS_STYLE=karaoke

OUTPUT_DIR=/opt/content-farm/output
DOTENV
log ".env configured."

# ---------------------------------------------------------------------------
# 9. Install system packages
# ---------------------------------------------------------------------------
log "Installing imagemagick and ffmpeg..."
apt-get update -qq
apt-get install -y --no-install-recommends imagemagick ffmpeg rsync
log "System packages installed."

# ---------------------------------------------------------------------------
# 10. Set permissions
# ---------------------------------------------------------------------------
chmod +x "${FARM_DIR}/scripts/"*.sh 2>/dev/null || true
chmod +x "${FARM_DIR}/scripts/"*.py 2>/dev/null || true

# ---------------------------------------------------------------------------
# Done
# ---------------------------------------------------------------------------
N8N_IP=$(hostname -I | awk '{print $1}')
echo ""
echo "============================================================"
echo -e "${GREEN}  CONTENT FARM SETUP COMPLETE${NC}"
echo "============================================================"
echo ""
echo "  n8n dashboard : http://${N8N_IP}:5678"
echo "  Ollama API    : http://${N8N_IP}:11434"
echo "  Funnel        : http://${N8N_IP}  (after DNS configured)"
echo ""
echo "  NEXT STEPS:"
echo "  1. Point your domain DNS A record to ${N8N_IP}"
echo "  2. Run certbot for SSL (see nginx/nginx.conf)"
echo "  3. Open n8n and import workflows from /opt/content-farm/n8n/"
echo "  4. Create Gumroad account + upload products"
echo "  5. Create IG + TikTok accounts and link them"
echo "  6. Run: python3 /opt/content-farm/scripts/generate_video.py --help"
echo "  7. Run: python3 /opt/content-farm/scripts/health_check.py"
echo "  8. Run: bash /opt/content-farm/scripts/setup_cron.sh"
echo ""
echo "  Change n8n password in docker-compose.yml before going live!"
echo "============================================================"
