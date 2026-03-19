# Content Farm — Autonomous Short-Form Video System

Generates, renders, and publishes short-form video content in **Portuguese PT-PT** to Instagram Reels and TikTok, with an integrated digital product sales funnel.

## Stack

| Service | Role |
|---|---|
| **n8n** | Workflow orchestration & scheduling |
| **Ollama + qwen3:8b** | Local LLM for scripts, topics, image prompts |
| **Text-To-Video-AI** | Video rendering pipeline |
| **EdgeTTS** | Portuguese voiceover (pt-PT-RaquelNeural) |
| **Whisper** | Subtitle alignment |
| **ffmpeg** | Video composition & encoding |
| **nginx** | Static funnel hosting |
| **Gumroad** | Payment processing (external) |

## Quick Start (on VPS)

```bash
# Clone to VPS
git clone <this-repo> /opt/content-farm-repo
cd /opt/content-farm-repo/content-farm

# Run setup (as root)
bash scripts/setup.sh
```

## Project Layout

```
content-farm/
├── docker-compose.yml        # n8n + Ollama + nginx
├── nginx/nginx.conf          # Funnel routing
├── prompts/                  # LLM system prompts
│   ├── research_agent.txt    # Single topic generator
│   ├── script_agent.txt      # Full video script (HVCA structure)
│   ├── topic_generator.txt   # Batch 30-topic planner
│   └── feedback_loop.txt     # Performance → next video
├── scripts/
│   ├── setup.sh              # One-shot VPS setup
│   ├── generate_video.py     # Video pipeline wrapper
│   ├── export_video.py       # IG + TikTok platform exports
│   ├── pull_analytics.py     # Gumroad sales + video stats
│   ├── health_check.py       # Service health monitor
│   ├── setup_cron.sh         # Install cron jobs
│   └── generate_pdf_product.py  # PDF digital product
├── funnel/
│   ├── link-in-bio/index.html   # Mobile link page
│   ├── sales-page/index.html    # Product sales page
│   └── thank-you/index.html     # Post-purchase + upsell
└── products/                 # Generated digital products
```

## Funnel Routes

| URL | Page |
|---|---|
| `yourdomain.pt/` | Link-in-bio |
| `yourdomain.pt/produto` | Low-ticket sales page (€9) |
| `yourdomain.pt/programa` | Mid-ticket sales page (€39) |
| `yourdomain.pt/obrigado` | Thank-you + upsell |

## Generate a Test Video

```bash
python3 /opt/content-farm/scripts/generate_video.py \
  --topic "3 erros comuns na alimentação" \
  --hook-text "Estás a cometer estes erros?" \
  --voiceover-text "Primeiro erro: saltar o pequeno-almoço faz o teu metabolismo abrandar. Segundo erro: comer depressa sem mastigar aumenta o volume que comes. Terceiro erro: não beberes água antes das refeições confunde fome com sede." \
  --visual-notes "Cozinha portuguesa moderna, luz natural, alimentos saudáveis" \
  --output-path /opt/content-farm/output/test.mp4
```

## Generate PDF Product

```bash
pip3 install reportlab
python3 /opt/content-farm/scripts/generate_pdf_product.py
# → /opt/content-farm/products/7_refeicoes_rapidas.pdf
```

## Health Check

```bash
python3 /opt/content-farm/scripts/health_check.py
```

## Manual Steps After Setup

1. **Domain** — Point DNS A record to your VPS IP
2. **SSL** — `certbot certonly --webroot -w /opt/content-farm/funnel -d yourdomain.pt`
3. **Gumroad** — Create account at gumroad.com, upload PDF, copy product URL into `funnel/sales-page/index.html`
4. **MailerLite** — Create free lead magnet form, copy embed URL into `funnel/link-in-bio/index.html`
5. **n8n** — Open `http://YOUR_IP:5678`, import workflows, configure Instagram/TikTok credentials
6. **IG/TikTok** — Create accounts, set link in bio to `yourdomain.pt`
7. **Customise** — Replace all `{{VARIABLE}}` placeholders in funnel HTML files
8. **Cron** — `bash /opt/content-farm/scripts/setup_cron.sh`

## Prompt Variables

All prompt files use `{{VARIABLE}}` placeholders. Replace via n8n Set node or sed:

```bash
sed -e 's/{{NICHE}}/nutrição e saúde/g' \
    -e 's/{{TARGET_AUDIENCE}}/adultos 25-45 que trabalham muito/g' \
    prompts/research_agent.txt
```
