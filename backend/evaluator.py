"""
Typing evaluation engine for CyberType.
Computes Net/Gross WPM, CPM, accuracy, character counts,
word-level spelling mistakes, and character-level diff analysis.
"""

import difflib
from typing import Any, Dict, List


def format_duration(seconds: float) -> str:
    """Formats seconds into a readable duration string (e.g. '12.4s' or '1m 05s')."""
    seconds = max(0.0, float(seconds))
    if seconds < 60:
        return f"{seconds:.1f}s"
    minutes = int(seconds // 60)
    rem_seconds = int(seconds % 60)
    return f"{minutes}m {rem_seconds:02d}s"


def _get_rating(net_wpm: float, accuracy: float) -> tuple[str, str]:
    """Returns a (rating_label, hex_color) pair based on WPM and accuracy."""
    if net_wpm >= 70 and accuracy >= 95:
        return "Master Typist", "#10b981"
    if net_wpm >= 50 and accuracy >= 90:
        return "Pro Typist", "#3b82f6"
    if net_wpm >= 35 and accuracy >= 85:
        return "Intermediate Typist", "#8b5cf6"
    if net_wpm >= 20:
        return "Developing Typist", "#f59e0b"
    return "Novice Typist", "#ec4899"


def _collect_spelling_errors(orig_words: List[str], typed_words: List[str]) -> List[Dict[str, str]]:
    """Compares word lists and returns misspelled, omitted, and extra word entries."""
    matcher = difflib.SequenceMatcher(None, orig_words, typed_words)
    errors: List[Dict[str, str]] = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "replace":
            orig_slice = orig_words[i1:i2]
            typed_slice = typed_words[j1:j2]
            for k in range(max(len(orig_slice), len(typed_slice))):
                expected = orig_slice[k] if k < len(orig_slice) else ""
                typed = typed_slice[k] if k < len(typed_slice) else ""
                if expected and typed:
                    errors.append({
                        "type": "misspelled",
                        "expected": expected,
                        "typed": typed,
                        "description": f"Typed '{typed}' instead of '{expected}'",
                    })
                elif expected:
                    errors.append({
                        "type": "omitted",
                        "expected": expected,
                        "typed": "",
                        "description": f"Omitted word '{expected}'",
                    })
                else:
                    errors.append({
                        "type": "extra",
                        "expected": "",
                        "typed": typed,
                        "description": f"Unexpected extra word '{typed}'",
                    })
        elif tag == "delete":
            for expected in orig_words[i1:i2]:
                errors.append({
                    "type": "omitted",
                    "expected": expected,
                    "typed": "",
                    "description": f"Missed word '{expected}'",
                })
        elif tag == "insert":
            for typed in typed_words[j1:j2]:
                errors.append({
                    "type": "extra",
                    "expected": "",
                    "typed": typed,
                    "description": f"Extra word '{typed}'",
                })

    return errors


def _build_diff_chunks(char_matcher: difflib.SequenceMatcher, original: str, typed: str) -> List[Dict[str, str]]:
    """Builds character-level diff chunks for the Error Analysis panel."""
    chunks: List[Dict[str, str]] = []
    for tag, i1, i2, j1, j2 in char_matcher.get_opcodes():
        if tag == "equal":
            chunks.append({"type": "correct", "text": original[i1:i2]})
        elif tag == "replace":
            chunks.append({"type": "mismatch", "expected": original[i1:i2], "typed": typed[j1:j2]})
        elif tag == "delete":
            chunks.append({"type": "missing", "text": original[i1:i2]})
        elif tag == "insert":
            chunks.append({"type": "extra", "text": typed[j1:j2]})
    return chunks


def evaluate_typing_test(original_text: str, typed_text: str, time_taken_seconds: float) -> Dict[str, Any]:
    """Evaluates typed text against original text and returns performance metrics."""
    original_text = original_text.strip()
    typed_text = typed_text.strip()

    time_taken_seconds = max(0.5, float(time_taken_seconds))
    time_minutes = time_taken_seconds / 60.0

    total_target_chars = len(original_text)
    total_typed_chars = len(typed_text)

    char_matcher = difflib.SequenceMatcher(None, original_text, typed_text)
    correct_chars = sum(block.size for block in char_matcher.get_matching_blocks())
    extra_chars = max(0, total_typed_chars - correct_chars)
    missing_chars = max(0, total_target_chars - correct_chars)
    incorrect_chars = extra_chars + missing_chars

    comparison_base = max(total_target_chars, total_typed_chars, 1)
    accuracy = round((correct_chars / comparison_base) * 100.0, 1) if total_typed_chars > 0 else 0.0

    gross_wpm = round((total_typed_chars / 5.0) / time_minutes, 1)
    net_wpm = max(0.0, round(((correct_chars - extra_chars) / 5.0) / time_minutes, 1))
    cpm = round(total_typed_chars / time_minutes, 1)

    spelling_errors = _collect_spelling_errors(original_text.split(), typed_text.split())
    diff_chunks = _build_diff_chunks(char_matcher, original_text, typed_text)
    rating, rating_color = _get_rating(net_wpm, accuracy)

    return {
        "wpm": net_wpm,
        "gross_wpm": gross_wpm,
        "cpm": cpm,
        "accuracy": accuracy,
        "time_taken": time_taken_seconds,
        "time_formatted": format_duration(time_taken_seconds),
        "total_characters": total_target_chars,
        "typed_characters": total_typed_chars,
        "correct_characters": correct_chars,
        "incorrect_characters": incorrect_chars,
        "spelling_errors": spelling_errors,
        "spelling_error_count": len(spelling_errors),
        "diff_chunks": diff_chunks,
        "rating": rating,
        "rating_color": rating_color,
        "original_text": original_text,
        "typed_text": typed_text,
    }
