"""Serves the frontend folder on port 5500.

Same as `python -m http.server`, but tells the browser not to keep
old copies of the files, so changes always show up after a refresh.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

FRONTEND_DIR = Path(__file__).parent / "frontend"
PORT = 5500


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format, *args):
        pass  # keep the terminal quiet


if __name__ == "__main__":
    handler = partial(NoCacheHandler, directory=str(FRONTEND_DIR))
    ThreadingHTTPServer(("", PORT), handler).serve_forever()
