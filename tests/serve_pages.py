# ruff: noqa: E501  (long lines are embedded JavaScript and URL tables)
"""Serve a built docs/ folder the way GitHub Pages does: dir/ -> dir/index.html,
dir -> 301 dir/, a missing path -> 404.html with status 404, path case matters.
Run: python3 -I tests/serve_pages.py docs 4310    (standard library only)
"""

import http.server
import os
import sys

root, port = sys.argv[1], int(sys.argv[2])


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=root, **k)

    def log_message(self, *a):
        pass

    def send_head(self):
        # GitHub Pages is case-sensitive; macOS's default file system is not. Without
        # this, /institutions/Calstrs/ would serve CalSTRS's page here and 404 there.
        base = os.path.abspath(root)
        here = base
        rel = os.path.relpath(self.translate_path(self.path), base)
        for part in [p for p in rel.split(os.sep) if p not in ("", ".")]:
            if not os.path.isdir(here) or part not in os.listdir(here):
                self.send_error(404)
                return None
            here = os.path.join(here, part)
        return super().send_head()

    def send_error(self, code, message=None, explain=None):
        page = os.path.join(root, "404.html")
        if code != 404 or not os.path.exists(page):
            return super().send_error(code, message, explain)
        body = open(page, "rb").read()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
