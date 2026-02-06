#!/usr/bin/env python3
"""
本機 proxy：把 /v1/* 轉發到 Ollama，並去掉 Origin 以避開 403。
執行：python3 ollama-proxy.py [port] [ollama主機]
  例（本機 Ollama）：python3 ollama-proxy.py 11435
  例（遠端 Ollama）：python3 ollama-proxy.py 11435 192.168.0.254
再把擴充功能的 Ollama URL 設成 http://127.0.0.1:11435/v1
"""
import sys
import urllib.request
import urllib.error
from http.server import HTTPServer, BaseHTTPRequestHandler

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 11435
OLLAMA_HOST = sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1"
OLLAMA = "http://%s:11434" % OLLAMA_HOST


class Proxy(BaseHTTPRequestHandler):
    def do_GET(self):
        self._forward()

    def do_POST(self):
        self._forward()

    def _forward(self):
        path = self.path
        url = OLLAMA + path
        headers = {k: v for k, v in self.headers.items() if k.lower() not in ("origin", "referer", "host")}
        headers["Host"] = "%s:11434" % OLLAMA_HOST
        try:
            body = self.rfile.read(int(self.headers.get("Content-Length", 0) or 0))
        except Exception:
            body = b""
        req = urllib.request.Request(url, data=body if body else None, headers=headers, method=self.command)
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                self.send_response(r.status)
                for k, v in r.headers.items():
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(r.read())
        except urllib.error.HTTPError as e:
            self.send_response(e.code)
            self.end_headers()
            self.wfile.write(e.read() if e.fp else b"")
        except Exception as e:
            self.send_response(502)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(("Proxy error: " + str(e)).encode("utf-8"))

    def log_message(self, format, *args):
        print("[%s] %s" % (self.log_date_time_string(), format % args))


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", PORT), Proxy)
    print("Ollama proxy: http://127.0.0.1:%s -> %s (已去掉 Origin，可避開 403)" % (PORT, OLLAMA))
    print("擴充功能 Ollama URL 請設成: http://127.0.0.1:%s/v1" % PORT)
    print("(此終端請保持開啟)")
    server.serve_forever()
