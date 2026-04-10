# Signal Desk

A local-first personal intelligence dashboard for tracking AI safety, cybersecurity, and AI policy developments.

Paste in articles, links, or raw text → a locally-running LLM summarizes, tags, and categorizes them → build up a searchable library → generate weekly digests and ask questions across everything you've saved.

**Everything runs on your machine. No paid APIs. No cloud.**

---

## Stack

- **Next.js 14** (App Router) + TypeScript + Tailwind CSS
- **SQLite** via `better-sqlite3` for local persistence (`data/signal-desk.db`)
- **Ollama** for local LLM inference (`llama3.1:8b` default)

---

## Prerequisites

### 1. Install Ollama

```bash
# macOS
brew install ollama

# Linux
curl -fsSL https://ollama.com/install.sh | sh

# Windows: download from https://ollama.com/download
```

### 2. Start the Ollama server

```bash
ollama serve
```

Leave this running in a terminal. It listens on `http://localhost:11434`.

### 3. Pull the default model

```bash
ollama pull llama3.1:8b
```

This downloads ~4.7 GB. One-time only. Other good options:

| Model | Size | Notes |
|-------|------|-------|
| `llama3.1:8b` | 4.7 GB | Default. Good balance of quality and speed. |
| `qwen2.5:7b` | 4.5 GB | Fast, solid for structured outputs. |
| `mistral:7b` | 4.1 GB | Quick, good at following instructions. |
| `llama3.1:70b` | ~40 GB | High quality, needs significant VRAM. |

---

## Installation

### 4. Install Node.js dependencies

```bash
npm install
```

> **Requires Node.js ≥ 18.17.** Check with `node --version`.

### 5. Configure environment

```bash
cp .env.local.example .env.local
```

Edit `.env.local` if you want to change the model or Ollama URL:

```bash
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1:8b
```

### 6. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You'll land on the Inbox.

The SQLite database is created automatically at `data/signal-desk.db` on first run.

---

## Features

### Inbox
Paste an article, a URL with context, or raw notes. The model returns:
- **Title** and **source**
- **Summary** (3–5 sentences)
- **Key claims** (3–7 bullets)
- **Category**: AI Capability / AI Safety / Cybersecurity / Policy / Economic / Other
- **Tags** (3–8 lowercase topic tags)
- **Action relevance** (1–5 score)
- **Why it matters** (1 sentence)

All items are saved to SQLite automatically.

### Library
Filterable, searchable list of everything you've saved. Filter by category, minimum relevance, and free-text search. Sort by date or relevance. Expand any item to read the full summary and key claims. Delete items you no longer need.

### Digest
Click **Generate Digest** to send the last 7 days of items to the model for a synthesized weekly brief covering: themes, what changed, what you should do this week, and threads to watch. Output streams in real-time and is cached in SQLite.

### Ask
Chat interface backed by keyword retrieval + LLM synthesis. Type a question; the app searches your library for relevant items and asks the model to answer using them as context. Item citations appear inline as `[Item #N]`.

### Sources
A curated static list of trusted feeds (Anthropic, METR, CISA, Krebs, Platformer, Import AI, AISI, CSET, and more) with links and RSS URLs for reference.

---

## Keyboard shortcuts

When focus is not in a text field, press a single key to navigate:

| Key | Section |
|-----|---------|
| `I` | Inbox |
| `L` | Library |
| `D` | Digest |
| `A` | Ask |
| `S` | Sources |

---

## Ollama status indicator

The bottom of the left sidebar shows whether Ollama is reachable and which model is configured. It auto-checks every 30 seconds. If it shows **Ollama offline**, ensure `ollama serve` is running.

---

## Troubleshooting

**"Could not connect to Ollama"**
```bash
# Start Ollama
ollama serve

# In another terminal, verify it's running
curl http://localhost:11434/api/tags
```

**"Failed to parse JSON from model response"**
The model produced malformed JSON. Try a different model (`qwen2.5:7b` is often more reliable for structured outputs), or re-submit the article.

**Slow inference**
`llama3.1:8b` typically takes 10–60 seconds on CPU-only hardware. If it's too slow, try `qwen2.5:7b` or `mistral:7b`, or enable GPU offloading in Ollama's settings.

**Database issues**
```bash
# The DB lives here — safe to delete and start fresh:
rm data/signal-desk.db
```

---

## Project structure

```
signal-desk/
├── app/
│   ├── api/
│   │   ├── health/       # GET  — Ollama health check
│   │   ├── ingest/       # POST — analyze + save article
│   │   ├── items/        # GET  — list/filter items
│   │   │   └── [id]/     # DELETE — remove item
│   │   ├── digest/       # GET (cached) / POST (streaming)
│   │   └── ask/          # POST (streaming) — Q&A over library
│   ├── inbox/
│   ├── library/
│   ├── digest/
│   ├── ask/
│   └── sources/
├── components/
│   ├── nav.tsx            # Sidebar navigation
│   ├── ollama-status.tsx  # Health indicator
│   └── ui/
│       ├── button.tsx
│       └── badge.tsx
├── lib/
│   ├── db.ts              # SQLite singleton + schema
│   ├── llm.ts             # generateJSON + generateStream
│   ├── prompts.ts         # All LLM prompts
│   └── utils.ts           # cn() helper
├── data/                  # SQLite database (gitignored)
└── .env.local             # Local config (gitignored)
```

---

## Out of scope (intentional)

- RSS feed fetching / background polling
- Cloud deployment or sync
- Multi-user auth
- Automatic scheduled digests
