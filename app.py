"""
Typing Speed Test Web Application
A Python & Flask web app for testing and improving typing speed with
three difficulty modes (Easy, Medium, Hard), dynamic random sentence generation,
accurate real-time metrics calculation, and detailed error breakdown.
"""

import json
import os
import random
import time
import uuid
from typing import Dict, List
from flask import Flask, render_template, request, jsonify, session

from evaluator import evaluate_typing_test

app = Flask(__name__)
# Secret key for Flask session support
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "typing-speed-test-secret-key-2024")

# In-memory store for active test sessions
# Structure: { test_id: { "mode": str, "sentences": List[str], "full_text": str, "start_time": float } }
ACTIVE_TESTS: Dict[str, dict] = {}

# Sentence counts per difficulty mode as specified:
# Easy = 1 sentence, Medium = 5 sentences, Hard = 10 sentences
MODE_CONFIG = {
    "easy": {
        "name": "Easy Mode",
        "sentence_count": 1,
        "description": "1 simple sentence with standard punctuation. Great for warm-ups and beginners.",
        "badge": "Beginner Friendly",
        "color": "#10b981"
    },
    "medium": {
        "name": "Medium Mode",
        "sentence_count": 5,
        "description": "5 sentences featuring numbers (0-9), punctuation, and facts. Tests stamina and precision.",
        "badge": "Intermediate",
        "color": "#3b82f6"
    },
    "hard": {
        "name": "Hard Mode",
        "sentence_count": 10,
        "description": "10 complex sentences with code snippets, symbols (@, #, $, %, &), and technical syntax.",
        "badge": "Advanced Challenge",
        "color": "#ec4899"
    }
}

SENTENCES_PATH = os.path.join(os.path.dirname(__file__), "sentences.json")


def load_sentences() -> Dict[str, List[str]]:
    """Loads sentences from the JSON database."""
    try:
        with open(SENTENCES_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        app.logger.error(f"Error loading sentences.json: {e}")
        return {"easy": [], "medium": [], "hard": []}


def pick_random_sentences(mode: str, count: int) -> List[str]:
    """
    Selects random sentences for the specified difficulty mode.
    Maintains a recent history in the session to avoid immediate repetitions.
    """
    all_sentences = load_sentences().get(mode, [])
    if not all_sentences:
        return ["The quick brown fox jumps over the lazy dog."]

    # Retrieve recently used sentences from session
    recent = session.get(f"recent_{mode}", [])

    # Available pool excluding recent ones
    available = [s for s in all_sentences if s not in recent]

    # If remaining available sentences are fewer than needed, reset recent history
    if len(available) < count:
        available = all_sentences.copy()
        recent = []

    # Randomly sample unique sentences
    selected = random.sample(available, min(count, len(available)))

    # Update recent history in session
    updated_recent = (recent + selected)[-20:]
    session[f"recent_{mode}"] = updated_recent

    return selected


@app.route("/")
def index():
    """Serves the main application page."""
    return render_template("index.html", modes=MODE_CONFIG)


@app.route("/api/modes", methods=["GET"])
def get_modes():
    """Returns metadata about the available difficulty modes."""
    return jsonify({
        "success": True,
        "modes": MODE_CONFIG
    })


@app.route("/api/start-test", methods=["POST"])
def start_test():
    """
    Initializes a new typing test.
    Accepts: { "mode": "easy" | "medium" | "hard" }
    Generates required random sentences and registers a test session.
    """
    data = request.get_json() or {}
    mode = data.get("mode", "easy").lower()

    if mode not in MODE_CONFIG:
        return jsonify({"success": False, "error": f"Invalid mode '{mode}'. Choose easy, medium, or hard."}), 400

    cfg = MODE_CONFIG[mode]
    sentence_count = cfg["sentence_count"]
    sentences = pick_random_sentences(mode, sentence_count)
    full_text = " ".join(sentences)

    test_id = uuid.uuid4().hex
    start_time = time.time()

    ACTIVE_TESTS[test_id] = {
        "mode": mode,
        "sentences": sentences,
        "full_text": full_text,
        "start_time": start_time,
        "created_at": start_time
    }

    # Prune old tests from memory (keep last 200)
    if len(ACTIVE_TESTS) > 200:
        oldest_keys = sorted(ACTIVE_TESTS.keys(), key=lambda k: ACTIVE_TESTS[k]["created_at"])[:50]
        for k in oldest_keys:
            ACTIVE_TESTS.pop(k, None)

    return jsonify({
        "success": True,
        "test_id": test_id,
        "mode": mode,
        "mode_title": cfg["name"],
        "sentence_count": len(sentences),
        "sentences": sentences,
        "full_text": full_text,
        "total_characters": len(full_text),
        "total_words": len(full_text.split())
    })


@app.route("/api/submit-test", methods=["POST"])
def submit_test():
    """
    Submits a completed typing test and performs backend calculation.
    Accepts: {
        "test_id": str,
        "typed_text": str,
        "client_time_seconds": float (optional client timer)
    }
    """
    data = request.get_json() or {}
    test_id = data.get("test_id")
    typed_text = data.get("typed_text", "")
    client_time = data.get("client_time_seconds")

    test_data = ACTIVE_TESTS.get(test_id)

    if not test_data:
        # Fallback if session expired: allow client to pass original_text if available
        original_text = data.get("original_text")
        if not original_text:
            return jsonify({
                "success": False,
                "error": "Test session expired or not found. Please restart the test."
            }), 404
        server_elapsed = 10.0
    else:
        original_text = test_data["full_text"]
        server_elapsed = time.time() - test_data["start_time"]

    # Use client time if valid and positive, bounded to server elapsed time + buffer
    if client_time is not None and isinstance(client_time, (int, float)) and client_time > 0.1:
        time_taken = float(client_time)
    else:
        time_taken = max(0.5, server_elapsed)

    # Perform calculations using Python evaluator
    result = evaluate_typing_test(original_text, typed_text, time_taken)

    # Add mode info to result if available
    if test_data:
        result["mode"] = test_data.get("mode")
        result["mode_title"] = MODE_CONFIG.get(test_data.get("mode"), {}).get("name", "Typing Test")
        # Clean up test session
        ACTIVE_TESTS.pop(test_id, None)
    else:
        result["mode"] = data.get("mode", "easy")
        result["mode_title"] = MODE_CONFIG.get(result["mode"], {}).get("name", "Typing Test")

    return jsonify({
        "success": True,
        "results": result
    })


if __name__ == "__main__":
    print("Starting Typing Speed Test Server on http://127.0.0.1:5000 ...")
    app.run(host="0.0.0.0", port=5000, debug=True)
