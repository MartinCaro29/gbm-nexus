"""Run the GBM Nexus dashboard on this computer only."""

import json
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from time import monotonic

import research

WEB = Path(__file__).parent / "web"
ASSETS = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
          "/app.js": ("app.js", "text/javascript"), "/viewer.js": ("viewer.js", "text/javascript")}
ADDRESS = ("127.0.0.1", 8765)
ORIGIN = f"http://{ADDRESS[0]}:{ADDRESS[1]}"
refresh_lock = Lock()
last_refresh = 0
cached = None


def load_recent():
    """Share a successful response across tabs for one minute."""
    global last_refresh, cached
    with refresh_lock:
        if cached is None or monotonic() - last_refresh >= 60:
            result = research.refresh()
            if result["failures"]:
                return result
            cached = result
            last_refresh = monotonic()
        return cached


class Dashboard(BaseHTTPRequestHandler):
    def respond(self, content, media_type):
        self.send_response(200)
        self.send_header("Content-Type", media_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        if self.path == "/examples":
            self.respond(json.dumps(research.EXAMPLES).encode(), "application/json")
        elif self.path in ASSETS:
            filename, media_type = ASSETS[self.path]
            self.respond((WEB / filename).read_bytes(), media_type)
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path != "/refresh":
            return self.send_error(404)
        if self.headers.get("Origin") != ORIGIN or self.headers.get("Host") != ORIGIN[7:]:
            return self.send_error(403)
        self.respond(json.dumps(load_recent()).encode(), "application/json")


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer(ADDRESS, Dashboard)
    except OSError:
        sys.exit(f"Could not start on {ORIGIN}. Check whether GBM Nexus is already running.")
    with server:
        print(f"GBM Nexus is running at {ORIGIN}. Press Ctrl+C to stop.", flush=True)
        if "--no-browser" not in sys.argv:
            webbrowser.open(ORIGIN)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Dashboard stopped.")
