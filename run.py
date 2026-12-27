"""Runs Claude Music on this computer only and opens it in the browser. Stop it to close the site."""
import os
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8000


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")  # a refresh always shows the latest changes
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    allow_reuse_address = False  # on Windows, reuse would let two copies share the port


if __name__ == "__main__":
    folder = os.path.dirname(os.path.abspath(__file__))
    address = f"http://localhost:{PORT}"
    try:
        server = Server(("127.0.0.1", PORT), partial(Handler, directory=folder))
    except OSError:
        raise SystemExit(f"Port {PORT} is busy. Is Claude Music already running? Try {address}")
    print(f"Claude Music is running at {address}")
    webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopped.")
