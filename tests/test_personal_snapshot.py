import io
import json
import tempfile
import unittest
from email.message import Message
from pathlib import Path
from types import SimpleNamespace

from scripts.serve import PreviewHandler


class PersonalSnapshotTests(unittest.TestCase):
    def put(self, path, data, tag):
        body = json.dumps(data).encode()
        handler = PreviewHandler.__new__(PreviewHandler)
        handler.path = "/api/personal"
        handler.headers = Message()
        handler.headers["Host"] = "localhost:8080"
        handler.headers["X-Game-Chase-Preview"] = "1"
        handler.headers["Content-Type"] = "application/json"
        handler.headers["Content-Length"] = str(len(body))
        if tag is not None:
            handler.headers["If-Match"] = tag
        handler.rfile = io.BytesIO(body)
        handler.server = SimpleNamespace(state_file=path)
        replies = []
        handler.reply = lambda *args: replies.append(args)
        handler.do_PUT()
        return replies[0]

    def test_rejects_stale_and_missing_tags(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "personal.json"
            original = b'{"original":true}'
            path.write_bytes(original)
            data = dict(version=1, ratingScale=5, watched=[], upcoming=[], rank=[],
                        dismissed=[], ratings=[], imported=[], custom=[])
            self.assertEqual(self.put(path, data, None)[0], 409)
            self.assertEqual(self.put(path, data, '"stale"')[0], 409)
            self.assertEqual(path.read_bytes(), original)

    def test_saves_with_current_tag(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "personal.json"
            handler = PreviewHandler.__new__(PreviewHandler)
            handler.server = SimpleNamespace(state_file=path)
            tag = handler.snapshot_tag()
            data = dict(version=1, ratingScale=5, watched=[], upcoming=[], rank=[],
                        dismissed=[], ratings=[], imported=[], custom=[])
            status, _, new_tag = self.put(path, data, tag)
            self.assertEqual(status, 200)
            self.assertNotEqual(tag, new_tag)
            self.assertEqual(json.loads(path.read_text()), data)
            self.assertEqual(self.put(path, data, tag)[0], 409)


if __name__ == "__main__":
    unittest.main()
