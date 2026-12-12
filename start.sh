#!/usr/bin/env bash
# Starts Megabot: backend API on port 8000 and the web page on port 5500.
cd "$(dirname "$0")"
if [ ! -f .env ] && [ ! -f backend/.env ]; then
  echo "Please create a .env file with your Gemini API key first."; exit 1
fi
.venv/bin/python serve_frontend.py &
FRONTEND_PID=$!
trap 'kill $FRONTEND_PID' EXIT
echo "Open http://localhost:5500 in your browser once you see 'Megabot is ready.'"
cd backend && ../.venv/bin/python -m uvicorn agentic_rag:app --port 8000
