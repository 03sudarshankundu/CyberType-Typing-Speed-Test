"""
Flask backend for CyberType Typing Speed Test.
Serves the decoupled frontend and exposes JSON endpoints:
  - GET  /api/modes       -> Difficulty metadata
  - POST /api/start-test  -> Random non-repeating sentence generation
  - POST /api/submit-test -> WPM, accuracy, spelling & diff evaluation
"""

import json
import os
import random
import time
import uuid
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

from flask import Flask, jsonify, request, send_from_directory, session
from flask_cors import CORS

try:
    from backend.evaluator import evaluate_typing_test
except ImportError:
    from evaluator import evaluate_typing_test

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
FRONTEND_DIR = PROJECT_ROOT / "frontend"
SENTENCES_PATH = BACKEND_DIR / "sentences.json"

app = Flask(__name__, static_folder=str(FRONTEND_DIR / "static"), static_url_path="/static")
CORS(
    app,
    origins=[os.environ.get("FRONTEND_URL", "http://127.0.0.1:5000")],
    supports_credentials=True
)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "cybertype-dev-secret-key")

ACTIVE_TESTS: Dict[str, Dict[str, Any]] = {}

MODE_CONFIG: Dict[str, Dict[str, Any]] = {
    "easy": {
        "name": "Easy Mode",
        "sentence_count": 1,
        "description": "One straightforward English sentence with basic punctuation. Ideal for beginners and warm-ups.",
    },
    "medium": {
        "name": "Medium Mode",
        "sentence_count": 5,
        "description": "Five sentences packed with numbers (0-9), percentages, dates, and mixed punctuation.",
    },
    "hard": {
        "name": "Hard Mode",
        "sentence_count": 10,
        "description": "Ten complex sentences with code snippets, shell commands, and special symbols (@, #, $, %, &).",
    },
}


@lru_cache(maxsize=1)
def load_sentences() -> Dict[str, List[str]]:
    """Loads and caches sentences from backend/sentences.json."""
    try:
        with SENTENCES_PATH.open("r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError) as exc:
        app.logger.error("Failed to load sentences.json: %s", exc)
        return {"easy": [], "medium": [], "hard": []}


def pick_random_sentences(mode: str, count: int) -> List[str]:
    """Selects random non-repeating sentences for the requested difficulty mode."""
    pool = load_sentences().get(mode, [])
    if not pool:
        return ["The quick brown fox jumps over the lazy dog."]

    recent: List[str] = session.get(f"recent_{mode}", [])
    available = [s for s in pool if s not in recent]

    if len(available) < count:
        available = pool.copy()
        recent = []

    selected = random.sample(available, min(count, len(available)))
    session[f"recent_{mode}"] = (recent + selected)[-20:]
    return selected


@app.get("/")
def serve_frontend():
    """Serves the standalone frontend entry page."""
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/api/modes")
def get_modes():
    """Returns metadata for the three difficulty modes."""
    return jsonify({"success": True, "modes": MODE_CONFIG})


@app.post("/api/start-test")
def start_test():
    """Generates random sentences for a mode and starts a tracked test session."""
    data = request.get_json(silent=True) or {}
    mode = str(data.get("mode", "easy")).lower()

    if mode not in MODE_CONFIG:
        return jsonify({"success": False, "error": f"Invalid mode '{mode}'. Choose easy, medium, or hard."}), 400

    cfg = MODE_CONFIG[mode]
    sentences = pick_random_sentences(mode, cfg["sentence_count"])
    full_text = " ".join(sentences)
    test_id = uuid.uuid4().hex
    now = time.time()

    ACTIVE_TESTS[test_id] = {
        "mode": mode,
        "full_text": full_text,
        "start_time": now,
    }

    if len(ACTIVE_TESTS) > 200:
        oldest_keys = sorted(ACTIVE_TESTS, key=lambda key: ACTIVE_TESTS[key]["start_time"])[:50]
        for key in oldest_keys:
            ACTIVE_TESTS.pop(key, None)

    return jsonify({
        "success": True,
        "test_id": test_id,
        "mode": mode,
        "mode_title": cfg["name"],
        "sentence_count": len(sentences),
        "sentences": sentences,
        "full_text": full_text,
        "total_characters": len(full_text),
        "total_words": len(full_text.split()),
    })


@app.post("/api/submit-test")
def submit_test():
    """Evaluates the user's typed text and returns detailed performance metrics."""
    data = request.get_json(silent=True) or {}
    test_id = data.get("test_id")
    typed_text = str(data.get("typed_text", ""))
    client_time = data.get("client_time_seconds")

    test_data = ACTIVE_TESTS.pop(test_id, None) if test_id else None

    if test_data:
        original_text = test_data["full_text"]
        mode = test_data["mode"]
        server_elapsed = time.time() - test_data["start_time"]
    else:
        original_text = data.get("original_text")
        if not original_text:
            return jsonify({"success": False, "error": "Test session expired or not found. Please restart."}), 404
        mode = str(data.get("mode", "easy")).lower()
        server_elapsed = 10.0

    if isinstance(client_time, (int, float)) and client_time > 0.1:
        time_taken = float(client_time)
    else:
        time_taken = max(0.5, server_elapsed)

    result = evaluate_typing_test(original_text, typed_text, time_taken)
    result["mode"] = mode
    result["mode_title"] = MODE_CONFIG.get(mode, {}).get("name", "Typing Test")

    return jsonify({"success": True, "results": result})


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    use_reloader = os.environ.get("VSCODE_DEBUG") != "1"
    print(f"CyberType backend running at http://{host}:{port}")
    app.run(host=host, port=port, debug=True, use_reloader=use_reloader)
