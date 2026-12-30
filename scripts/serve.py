#!/usr/bin/env python3
"""Serve the local preview and save its personal snapshot for the next build."""
import argparse
import fcntl
import hashlib
import json
import re
import os
import tempfile
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


class PreviewHandler(SimpleHTTPRequestHandler):
    @contextmanager
    def snapshot_lock(self):
        # Both preview ports share the same snapshot directory.
        directory = self.server.state_file.parent
        directory.mkdir(parents=True, exist_ok=True)
        descriptor = os.open(directory, os.O_RDONLY)
        try:
            fcntl.flock(descriptor, fcntl.LOCK_EX)
            yield
        finally:
            os.close(descriptor)

    def snapshot_tag(self):
        path = self.server.state_file
        return '"' + hashlib.sha256(path.read_bytes() if path.exists() else b"").hexdigest() + '"'

    def reply(self, status, data, etag=None):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        if etag:
            self.send_header("ETag", etag)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def local_request(self):
        host = self.headers.get("Host", "")
        hostname = urlsplit("http://" + host).hostname
        origin = self.headers.get("Origin")
        return (hostname in ("localhost", "127.0.0.1", "::1")
                and self.headers.get("X-Game-Chase-Preview") == "1"
                and (not origin or origin == "http://" + host))

    def do_GET(self):
        request_path = urlsplit(self.path).path
        if re.fullmatch(r"/assets/reviews/[a-f0-9]{64}\.(png|jpg|webp)", request_path):
            image = self.server.state_file.parent.parent / request_path.lstrip("/")
            if not image.is_file():
                return self.reply(404, {"error": "Image not found"})
            body = image.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", {".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}[image.suffix])
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if request_path != "/api/personal":
            return super().do_GET()
        if not self.local_request():
            return self.reply(403, {"error": "Local preview only"})
        path = self.server.state_file
        try:
            with self.snapshot_lock():
                self.reply(200, json.loads(path.read_text()) if path.exists() else None, self.snapshot_tag())
        except (OSError, ValueError):
            self.reply(500, {"error": "Could not read the snapshot"})

    def do_POST(self):
        if urlsplit(self.path).path != "/api/review-image" or not self.local_request():
            return self.reply(403, {"error": "Local preview only"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 8_000_000:
                raise ValueError("Image must be under 8 MB")
            data = self.rfile.read(length)
            if len(data) != length:
                raise ValueError("Incomplete image")
            if data.startswith(b"\x89PNG\r\n\x1a\n"):
                extension = "png"
            elif data.startswith(b"\xff\xd8\xff"):
                extension = "jpg"
            elif data.startswith(b"RIFF") and data[8:12] == b"WEBP":
                extension = "webp"
            else:
                raise ValueError("Choose a PNG, JPEG or WebP image")
            name = hashlib.sha256(data).hexdigest() + "." + extension
            directory = self.server.state_file.parent.parent / "assets" / "reviews"
            directory.mkdir(parents=True, exist_ok=True)
            destination = directory / name
            if not destination.exists():
                with tempfile.NamedTemporaryFile(dir=directory, delete=False) as out:
                    temporary = out.name
                    out.write(data)
                os.replace(temporary, destination)
            self.reply(200, {"path": "assets/reviews/" + name})
        except ValueError as error:
            self.reply(400, {"error": str(error)})
        except OSError:
            self.reply(500, {"error": "Could not save the image"})

    def do_PUT(self):
        if urlsplit(self.path).path != "/api/personal" or not self.local_request():
            return self.reply(403, {"error": "Local preview only"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < length <= 2_000_000:
                raise ValueError("Invalid request")
            data = json.loads(self.rfile.read(length))
            if (not isinstance(data, dict) or data.get("version") != 1
                    or data.get("ratingScale") != 5
                    or any(not isinstance(data.get(key), list) for key in
                           ("watched", "upcoming", "rank", "dismissed",
                            "ratings", "imported", "custom"))):
                raise ValueError("Invalid snapshot")
            with self.snapshot_lock():
                if self.headers.get("If-Match") != self.snapshot_tag():
                    return self.reply(409, {"error": "Shared snapshot changed. Export your browser copy before reloading."})
                path = self.server.state_file
                path.parent.mkdir(parents=True, exist_ok=True)
                with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as out:
                    temporary = out.name
                    json.dump(data, out, indent=2, ensure_ascii=False)
                    out.write("\n")
                os.replace(temporary, path)
                self.reply(200, {"saved": True}, self.snapshot_tag())
        except ValueError:
            self.reply(400, {"error": "Invalid snapshot"})
        except OSError:
            self.reply(500, {"error": "Could not save the snapshot"})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--directory", required=True)
    parser.add_argument("--state-file", type=Path, required=True)
    args = parser.parse_args()
    handler = partial(PreviewHandler, directory=args.directory)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    server.state_file = args.state_file
    print(f"Game Chase preview at http://127.0.0.1:{args.port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
