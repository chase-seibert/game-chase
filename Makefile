.PHONY: help setup lint test build run clean steam-import
PYTHON ?= python3
PORT ?= 8080
JSC := /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc

help:
	@printf '%s\n' 'make setup        Check prerequisites' 'make run          Serve site at http://localhost:$(PORT)' 'make test         Validate catalog and state/import tests' 'make build        Create deployable dist/ directory' 'make steam-import Merge Steam played games (STEAM_ID + STEAM_API_KEY or STEAM_JSON)' 'make clean        Remove build output'

setup:
	@$(PYTHON) --version
	@echo "No package installation required."

lint:
	$(PYTHON) scripts/validate.py
	@if command -v node >/dev/null 2>&1; then node --check site/state.js && node --check site/app.js; elif [ -x "$(JSC)" ]; then "$(JSC)" -e 'checkSyntax("site/state.js"); checkSyntax("site/app.js"); print("JavaScript syntax validated.")'; else echo "No JavaScript runtime (Node or macOS JavaScriptCore) found." >&2; exit 1; fi

test: lint
	$(PYTHON) -m unittest discover -s tests
	@if command -v node >/dev/null 2>&1; then node tests/preview_sync.test.js; fi
	@if command -v node >/dev/null 2>&1; then node -e 'require("./site/state.js"); require("./tests/state.test.js")'; elif [ -x "$(JSC)" ]; then "$(JSC)" site/state.js tests/state.test.js; else exit 1; fi
	@if command -v node >/dev/null 2>&1; then node -e 'require("./tests/app.test.js"); require("./site/state.js"); require("./site/app.js"); require("./tests/app.assert.js")'; elif [ -x "$(JSC)" ]; then "$(JSC)" tests/app.test.js site/state.js site/app.js tests/app.assert.js; else exit 1; fi

build: test
	mkdir -p dist
	cp -R site/. dist/
	$(PYTHON) -c 'import json; from pathlib import Path; p=Path("dist/data"); (p/"catalog.js").write_text("window.GAME_CHASE_CATALOG = "+json.dumps(json.loads((p/"catalog.json").read_text()),ensure_ascii=True)+";\n")'
	$(PYTHON) -c 'import json; from pathlib import Path; p=Path("dist/data"); f=Path("site/data/personal.json"); (p/"personal.js").write_text("window.GAME_CHASE_PERSONAL = "+json.dumps(json.loads(f.read_text()) if f.exists() else None,ensure_ascii=True)+";\n")'
	rm -f dist/data/personal.json
	touch dist/.nojekyll
	@echo "Static build ready in dist/"

run: build
	$(PYTHON) scripts/serve.py --port $(PORT) --directory dist --state-file site/data/personal.json

steam-import:
	$(PYTHON) scripts/steam_import.py $(if $(STEAM_JSON),--from-json "$(STEAM_JSON)",)

clean:
	rm -rf dist
