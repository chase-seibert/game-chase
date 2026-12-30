#!/usr/bin/env python3
"""Merge played titles from Steam GetOwnedGames into the shared catalog."""
import argparse
import datetime
import json
import os
from pathlib import Path
import sys
import urllib.parse
import urllib.request

CATALOG = Path(__file__).resolve().parents[1] / "site/data/catalog.json"

def rows_from(payload):
    if not isinstance(payload, dict):
        raise ValueError("Steam response must be an object")
    response = payload.get("response", payload)
    rows = response.get("games") if isinstance(response, dict) else None
    if not isinstance(rows, list) or not rows:
        raise ValueError("No Steam games returned; verify game-details visibility and account access")
    for row in rows:
        if not isinstance(row, dict) or type(row.get("appid")) is not int or row["appid"] <= 0 or not isinstance(row.get("name"), str) or not row["name"].strip() or type(row.get("playtime_forever")) is not int or row["playtime_forever"] < 0:
            raise ValueError("Each game needs appid, name and playtime_forever (minutes)")
    return rows

def merge(catalog, payload, stamp):
    by_id = {g["id"]: g for g in catalog["games"]}
    played = set()
    for row in rows_from(payload):
        if row["playtime_forever"] == 0:
            continue
        app = row["appid"]
        game_id = f"steam-{app}"
        played.add(game_id)
        game = by_id.get(game_id, {"id": game_id, "genres": [], "year": None})
        game.pop("playtimeLabel", None)
        game.update(title=row["name"], steamAppId=app, kind="played", release="released",
                    hours=round(row["playtime_forever"] / 60, 2), platform="Steam",
                    playedSource="Steam GetOwnedGames", storeUrl=f"https://store.steampowered.com/app/{app}/")
        by_id[game_id] = game
    result = {**catalog, "games": list(by_id.values()), "profile": {**catalog["profile"], "steamImportedAt": stamp}}
    return result, len(played)

def fetch():
    key = os.environ.get("STEAM_API_KEY")
    steam_id = os.environ.get("STEAM_ID")
    if not key or not steam_id or not steam_id.isdigit() or len(steam_id) != 17:
        raise ValueError("Set STEAM_API_KEY and STEAM_ID (17 digits) in your local shell, or use --from-json")
    args = urllib.parse.urlencode({"key": key, "steamid": steam_id, "include_appinfo": "true", "include_played_free_games": "true"})
    try:
        with urllib.request.urlopen("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?" + args, timeout=35) as response:
            return json.load(response)
    except Exception:
        # Do not print request URLs containing credentials.
        raise ValueError("Steam request failed; verify network, API key, and profile access") from None

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-json", type=Path, help="Import a previously obtained GetOwnedGames response")
    parser.add_argument("--catalog", type=Path, default=CATALOG)
    args = parser.parse_args()
    try:
        payload = json.loads(args.from_json.read_text()) if args.from_json else fetch()
        data = json.loads(args.catalog.read_text())
        updated, count = merge(data, payload, datetime.date.today().isoformat())
        tmp = args.catalog.with_suffix(".tmp")
        tmp.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n")
        tmp.replace(args.catalog)
        print(f"Merged {count} played Steam titles into {args.catalog}.")
    except (ValueError, OSError, KeyError) as error:
        print(f"Import failed: {error}", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
