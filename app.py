"""Run the GBM Nexus dashboard on this computer only."""

import json
import re
import subprocess
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from time import monotonic

import research
import summaries
from setup_local import ROOT

WEB = Path(__file__).parent / "web"
ASSETS = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
          "/app.js": ("app.js", "text/javascript"), "/viewer.js": ("viewer.js", "text/javascript")}
ASSETS["/learning.js"] = ("learning.js", "text/javascript")
ASSETS["/briefing.mjs"] = ("briefing.mjs", "text/javascript")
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
    def respond(self, content, media_type, compressed=False):
        self.send_response(200)
        self.send_header("Content-Type", media_type)
        if compressed:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        if self.headers.get("Host") != ORIGIN[7:]:
            return self.send_error(403)
        if self.path == "/volume":
            try:
                payload = (ROOT / "volume.gz").read_bytes()
            except FileNotFoundError:
                return self.send_error(404)
            self.respond(payload, "application/octet-stream", compressed=True)
        elif self.path == "/examples":
            # Supply the hand-written starter notes even when the local model is offline.
            examples = [
                dict(row, tutorial=dict(zip(summaries.FIELDS, summaries.TUTORIAL[row["id"]])))
                for row in research.EXAMPLES
            ]
            self.respond(json.dumps(examples).encode(), "application/json")
        elif self.path in ASSETS:
            filename, media_type = ASSETS[self.path]
            self.respond((WEB / filename).read_bytes(), media_type)
        else:
            self.send_error(404)

    def do_POST(self):
        if self.headers.get("Origin") != ORIGIN or self.headers.get("Host") != ORIGIN[7:]:
            return self.send_error(403)
        match = re.fullmatch(r"/summary/(NCT[0-9]{8}|[1-9][0-9]{0,8})", self.path)
        if match:
            try:
                result = summaries.summarize(match[1])
            except summaries.Unavailable as error:
                result = {"error": str(error)}
            except (subprocess.SubprocessError, ValueError):
                result = {"error": "The model could not complete this summary. Retry or open the original."}
            except (OSError, KeyError, TypeError, AttributeError):
                result = {"error": "Could not read the source or local model. Check your connection and setup."}
        elif self.path == "/refresh":
            result = load_recent()
        else:
            return self.send_error(404)
        self.respond(json.dumps(result).encode(), "application/json")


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
