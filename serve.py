#!/usr/bin/env python3
"""Local server for the Client Billing app.

Serves the static app files and exposes a small JSON read/write API for the
data/ folder sitting next to this script — that folder is the app's entire
database. Put this whole project folder (including data/) inside a OneDrive
folder to sync it between computers; run this script from whichever computer
you're using at the time.

Binds to 127.0.0.1 only (not your network) since the /api/data/ endpoints
allow writing files under data/ — this keeps it a single-machine tool unless
you deliberately change HOST below.
"""

import http.server
import json
import os
import socketserver
import sys
import webbrowser

# When launched via pythonw.exe (no console attached, e.g. from the silent
# app launcher) stdout/stderr are None, which would crash print()/log calls
# mid-request. Redirect them somewhere harmless so logging is a no-op instead.
if sys.stdout is None:
    sys.stdout = open(os.devnull, "w")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w")

HOST = "127.0.0.1"
PORT = 8787

APP_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(APP_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=APP_DIR, **kwargs)

    def log_message(self, format, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), format % args))

    def _data_path(self, filename):
        # Only allow plain filenames directly under data/ — no traversal.
        safe_name = os.path.basename(filename)
        if safe_name != filename or not filename.endswith(".json"):
            return None
        return os.path.join(DATA_DIR, safe_name)

    def do_GET(self):
        if self.path.startswith("/api/data/"):
            filename = self.path[len("/api/data/"):]
            path = self._data_path(filename)
            if path is None:
                self.send_error(400, "Invalid filename")
                return
            if not os.path.isfile(path):
                self.send_response(404)
                self.end_headers()
                return
            with open(path, "rb") as f:
                body = f.read()
            mtime = str(os.path.getmtime(path))
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-File-Mtime", mtime)
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def do_PUT(self):
        if not self.path.startswith("/api/data/"):
            self.send_error(404)
            return
        filename = self.path[len("/api/data/"):]
        path = self._data_path(filename)
        if path is None:
            self.send_error(400, "Invalid filename")
            return

        expected_mtime = self.headers.get("X-If-Mtime")
        if os.path.isfile(path):
            current_mtime = str(os.path.getmtime(path))
            if expected_mtime and expected_mtime != current_mtime:
                self.send_response(409)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return

        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        try:
            json.loads(body)  # validate it's actually JSON before writing
        except ValueError:
            self.send_error(400, "Body is not valid JSON")
            return

        tmp_path = path + ".tmp"
        with open(tmp_path, "wb") as f:
            f.write(body)
        os.replace(tmp_path, path)  # atomic on both Windows and POSIX

        new_mtime = str(os.path.getmtime(path))
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.send_header("X-File-Mtime", new_mtime)
        self.end_headers()


def main():
    try:
        httpd = socketserver.TCPServer((HOST, PORT), Handler)
    except OSError:
        print(f"Port {PORT} is already in use — assuming the app is already running.")
        webbrowser.open(f"http://{HOST}:{PORT}/")
        return

    url = f"http://{HOST}:{PORT}/"
    print(f"Client Billing app running at {url}")
    print(f"Data folder: {DATA_DIR}")
    print("Close this window (or Ctrl+C) to stop the app.")
    if "--no-browser" not in sys.argv:
        webbrowser.open(url)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
