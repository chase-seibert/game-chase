#!/usr/bin/env python3
"""Validate the static catalog and local entry-point assets."""
import datetime
import json
import re
from pathlib import Path
from urllib.parse import urlparse

root = Path(__file__).resolve().parents[1]
site = root / "site"
data = json.loads((site / "data/catalog.json").read_text())
def date(s):
    assert isinstance(s, str)
    return datetime.date.fromisoformat(s)
def url(s):
    parsed = urlparse(s)
    assert parsed.scheme == "https" and parsed.netloc, f"Invalid external URL: {s}"
assert data["schemaVersion"] == 1
date(data["updatedAt"])
assert data["profile"]["annualGoal"] in (1, 2)
if data["profile"]["steamImportedAt"]: date(data["profile"]["steamImportedAt"])
ids = set()
for game in data["games"]:
    id_ = game["id"]
    assert re.fullmatch(r"[a-z0-9-]+", id_) and id_ not in ids, f"Invalid/duplicate game ID: {id_}"
    ids.add(id_)
    assert game["title"] and isinstance(game["genres"], list)
    assert game["kind"] in {"candidate", "played"}
    assert game["release"] in {"released", "upcoming"}
    if game.get("steamAppId"): assert id_ == f"steam-{game['steamAppId']}"
    if "steam" in game:
        steam = game["steam"]
        status = steam["status"]
        assert status in {"available", "upcoming", "unavailable", "unconfirmed"}
        if status in {"available", "upcoming"}:
            app = steam.get("appId", game.get("steamAppId"))
            assert isinstance(app, int) and app > 0
            assert (status == "upcoming") == (game["release"] == "upcoming")
        if status == "available":
            assert steam["deck"] in {"verified", "playable", "unsupported", "unknown"}
            assert steam["controller"] in {"full", "partial", "unlisted"}
            assert isinstance(steam["cloud"], bool) and isinstance(steam["achievements"], bool)
    if game["release"] == "upcoming": assert game.get("releaseWindow") and game.get("releaseSource")
    if game.get("hours") is not None: assert game["hours"] >= 0 and game["kind"] == "played"
    if "artwork" in game:
        art = (site / game["artwork"]).resolve()
        assert art.is_relative_to(site.resolve()) and art.is_file(), f"Missing artwork: {game['artwork']}"
    for field in ["storeUrl", "releaseSource", "videoUrl"]:
        if field in game: url(game[field])
    if "score" in game:
        score = game["score"]
        assert isinstance(score["value"], int) and 0 <= score["value"] <= 100 and score["platform"]
        url(score["source"]); date(score["asOf"])
    if "edition" in game:
        edition = game["edition"]
        assert edition["name"] and edition["reason"]
        url(edition["url"]); date(edition["asOf"])
    if "deal" in game:
        deal = game["deal"]
        assert deal["edition"] and deal["store"] and deal["currency"] == "USD"
        assert 0 <= deal["price"] < deal["regular"]
        url(deal["url"]); observed = date(deal["asOf"])
        if deal.get("expires"): assert date(deal["expires"]) >= observed
if "discover" in data["profile"]:
    discover = data["profile"]["discover"]
    assert discover["heading"].strip() and discover["paragraphs"]
    assert all(p.strip() for p in discover["paragraphs"])
    eligible = {g["id"] for g in data["games"] if g["kind"] == "candidate" and g["release"] == "released"}
    order = discover["order"]
    assert len(order) == len(set(order)) and set(order) <= eligible, "Invalid Discover order"
for key in ["defaultWatched", "defaultDismissed", "defaultUpcoming"]:
    choices=data["profile"].get(key,[])
    assert len(choices)==len(set(choices)) and set(choices)<=ids, f"Invalid default selections: {key}"
for name in ["index.html", "styles.css", "state.js", "app.js"]:
    assert (site / name).stat().st_size
print(f"Validated {len(ids)} catalog entries and required site assets.")
