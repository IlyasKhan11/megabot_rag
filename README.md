# Megabot – Agentic RAG Chatbot

Megabot is a chatbot that answers questions about **your own PDF files**.
Upload lecture slides or notes, ask a question in plain language, and Megabot
finds the relevant passages and writes an answer, with the file name and page
number it came from.

It is **agentic**: for each question the AI decides by itself whether to search
your PDFs, search Wikipedia, or answer from general knowledge. If the answer is
not in your documents, it says so instead of making one up.

## Team

| Name | Roll No. |
|---|---|
| Muhammad Ilyas Khan | 23-cs-115 |
| Junaid Ahmed | 23-cs-125 |
| Mudassir Khan | 23-cs-122 |
| Saad | 23-cs-128 |

## Features

- Question answering over uploaded PDFs, with source file and page
- Hybrid search: meaning-based (FAISS embeddings) + keyword-based (BM25), merged with Reciprocal Rank Fusion
- LangGraph agent that chooses between PDF search, Wikipedia and general knowledge
- Wikipedia Search ON/OFF switch, with article links in answers
- Upload PDFs at any time (button or drag-and-drop)
- Conversation memory per chat, and chat history saved in the browser
- Formatted answers (Markdown, sanitized with DOMPurify), typing effect, Copy button
- Animated 3D robot (Three.js) and a phone-friendly layout

## Tech stack

| Part | Tools |
|---|---|
| Backend | Python, FastAPI, Uvicorn, LangChain, LangGraph |
| AI model | Google Gemini (`gemini-3.5-flash-lite`) |
| Search | sentence-transformers `all-MiniLM-L6-v2`, FAISS, BM25 |
| PDF reading | pypdf |
| Frontend | HTML, CSS, JavaScript, Three.js, marked.js, DOMPurify |

## How it works

```
Browser ──POST /askMegabot──► FastAPI ──► LangGraph agent
                                            │  chat step (Gemini) decides:
                                            │   answer now, or call a tool?
                                            ▼
                                     tools step
                          search_uploaded_documents (FAISS + BM25)
                          search_wikipedia (only if switch is ON)
                                            │
                                            ▼
                          Gemini writes the answer with sources
```

1. **Indexing** – PDFs are read page by page, cleaned, split into ~1000-character
   chunks (200 overlap), turned into embeddings and stored in a FAISS index.
2. **Searching** – each question is searched by meaning and by keywords; the two
   ranked lists are merged and weak matches are filtered out (top 8 kept).
3. **Answering** – the agent reads the results and writes an answer that cites
   the file and page, following strict "never invent" rules.

## Project structure

```
backend/agentic_rag.py   The whole server: indexing, search tools, agent, API
backend/docs/            Uploaded PDFs are saved here (created automatically)
backend/faiss_index/     Saved search index (created automatically)
frontend/index.html      Welcome page + chat page
frontend/script.js       Chat, upload and history logic
frontend/bot3d.js        3D robot
frontend/style.css       Styling
frontend/app.py          Older Streamlit interface (kept for reference)
serve_frontend.py        Serves the frontend on port 5500
start.sh                 Starts backend and frontend together
```

## Setup

Requirements: Python 3.10+, a Google Gemini API key, internet connection.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env        # then put your Gemini API key in .env
```

## Run

```bash
./start.sh
```

Or by hand, in two terminals:

```bash
cd backend && ../.venv/bin/python -m uvicorn agentic_rag:app --port 8000
```

```bash
.venv/bin/python serve_frontend.py
```

When the backend prints `Megabot is ready.`, open <http://localhost:5500>,
click **Get Started**, upload your PDFs and start asking questions.

## API

| Method | URL | Purpose |
|---|---|---|
| GET | `/health` | Check the server is running |
| POST | `/askMegabot` | `{"question": "...", "thread_id": "optional", "allow_web_search": false}` → `{"answer": "...", "thread_id": "..."}` |
| POST | `/uploadDocuments` | Multipart form with one or more `files` (PDF) → lists of uploaded / skipped / failed files |

Interactive API docs: <http://localhost:8000/docs>

## Configuration (`.env`)

| Setting | Default | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | required | Your Gemini API key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model to use |
| `PDF_PATH` | `docs` | Folder for PDFs |
| `INDEX_DIR` | `faiss_index` | Folder for the search index |
| `REBUILD_INDEX` | `false` | Rebuild the index from all PDFs at start-up |
| `MIN_RELEVANCE_SCORE` | `0.20` | Lowest similarity score for a chunk to count |
| `CORS_ORIGINS` | `*` | Websites allowed to call the API |

## Limitations

- Chat memory lives in server RAM, so it resets when the backend restarts
- Scanned (image-only) PDFs cannot be read (no OCR)
- All users share one document library; no accounts or login
