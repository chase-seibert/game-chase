import unittest
from scripts.steam_import import merge

class SteamImportTest(unittest.TestCase):
    def test_merge(self):
        catalog = {"profile": {}, "games": [{"id": "steam-1", "title": "Old name", "genres": ["RPG"], "score": {"value": 93}}, {"id": "other", "title": "Other"}]}
        data = {"response": {"games": [{"appid": 1, "name": "Game", "playtime_forever": 90}, {"appid": 2, "name": "New", "playtime_forever": 5}, {"appid": 3, "name": "Never played", "playtime_forever": 0}]}}
        result, count = merge(catalog, data, "2026-12-30")
        self.assertEqual(count, 2)
        self.assertEqual(len(result["games"]), 3)
        self.assertEqual(result["games"][0]["hours"], 1.5)
        self.assertEqual(result["games"][0]["score"]["value"], 93)
        self.assertEqual(result["games"][2]["hours"], .08)
        self.assertEqual(result["profile"]["steamImportedAt"], "2026-12-30")
    def test_private_or_invalid(self):
        for payload in ({"response": {}}, {"games": [{"appid": 1, "playtime_forever": 20}]}, []):
            with self.assertRaises(ValueError): merge({"profile": {}, "games": []}, payload, "2026-12-30")

if __name__ == "__main__":
    unittest.main()
