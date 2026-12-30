import io
import json
import tempfile
import unittest
from email.message import Message
from pathlib import Path
from types import SimpleNamespace

from scripts.serve import PreviewHandler


class ReviewImageTests(unittest.TestCase):
    def upload(self, root, body):
        handler = PreviewHandler.__new__(PreviewHandler)
        handler.path = "/api/review-image"
        handler.headers = Message()
        handler.headers["Host"] = "localhost:8080"
        handler.headers["X-Game-Chase-Preview"] = "1"
        handler.headers["Content-Length"] = str(len(body))
        handler.rfile = io.BytesIO(body)
        handler.server = SimpleNamespace(state_file=Path(root) / "data" / "personal.json")
        replies = []
        handler.reply = lambda status, data: replies.append((status, data))
        handler.do_POST()
        return replies[0]

    def test_content_addressed_image(self):
        with tempfile.TemporaryDirectory() as root:
            image = b"\x89PNG\r\n\x1a\nexample"
            status, response = self.upload(root, image)
            self.assertEqual(status, 200)
            path = response["path"]
            self.assertEqual((Path(root) / path).read_bytes(), image)
            self.assertEqual(self.upload(root, image)[1]["path"], path)

    def test_rejects_non_image(self):
        with tempfile.TemporaryDirectory() as root:
            status, _ = self.upload(root, b"<svg>unsafe</svg>")
            self.assertEqual(status, 400)
            self.assertFalse((Path(root) / "assets").exists())


if __name__ == "__main__":
    unittest.main()
