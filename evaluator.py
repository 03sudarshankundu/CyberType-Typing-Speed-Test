"""
Evaluation engine for Typing Speed Test.
Computes WPM, CPM, accuracy, character counts, word-level errors,
and tokenized diffs for detailed error analysis.
"""

import difflib
import re
from typing import Dict, Any, List


def format_duration(seconds: float) -> str:
    """Formats seconds into readable string (e.g. '12.4s' or '1m 24s')."""
    if seconds < 0:
        seconds = 0.0
    if seconds < 60:
        return f"{seconds:.1f}s"
    minutes = int(seconds // 60)
    rem_seconds = int(seconds % 60)
    return f"{minutes}m {rem_seconds:02d}s"


def evaluate_typing_test(original_text: str, typed_text: str, time_taken_seconds: float) -> Dict[str, Any]:
    """
    Evaluates typed text against original text.
    Returns detailed metrics, spelling errors, and visual diff breakdown.
    """
    original_text = original_text.strip()
    typed_text = typed_text.strip()
    
    # Safe guard on time taken to avoid zero division
    time_taken_seconds = max(0.5, float(time_taken_seconds))
    time_minutes = time_taken_seconds / 60.0

    total_target_chars = len(original_text)
    total_typed_chars = len(typed_text)

    # 1. Character-level matching using SequenceMatcher
    char_matcher = difflib.SequenceMatcher(None, original_text, typed_text)
    matching_blocks = char_matcher.get_matching_blocks()
    correct_chars_count = sum(block.size for block in matching_blocks)

    # Extra characters typed beyond matches
    extra_chars = max(0, total_typed_chars - correct_chars_count)
    missing_chars = max(0, total_target_chars - correct_chars_count)
    incorrect_chars_count = extra_chars + missing_chars

    # 2. Accuracy Calculation
    # Based on standard typing accuracy: (correct characters / total characters considered) * 100
    comparison_base = max(total_target_chars, total_typed_chars, 1)
    accuracy = round((correct_chars_count / comparison_base) * 100.0, 1) if total_typed_chars > 0 else 0.0

    # 3. Speed Calculation
    # Standard: 1 word = 5 characters
    standard_words_typed = total_typed_chars / 5.0
    standard_words_correct = correct_chars_count / 5.0
    standard_words_incorrect = extra_chars / 5.0

    gross_wpm = round(standard_words_typed / time_minutes, 1)
    # Net WPM = (Correct Words - Incorrect Words) / Time in Minutes (clamped to 0)
    net_wpm = max(0.0, round((standard_words_correct - standard_words_incorrect) / time_minutes, 1))
    cpm = round(total_typed_chars / time_minutes, 1)

    # 4. Word-level comparison and Spelling Errors
    # Split into words keeping punctuation attached or as tokens
    orig_words = original_text.split()
    typed_words = typed_text.split()

    word_matcher = difflib.SequenceMatcher(None, orig_words, typed_words)
    spelling_errors: List[Dict[str, Any]] = []

    for tag, i1, i2, j1, j2 in word_matcher.get_opcodes():
        if tag == "replace":
            # Words were substituted / misspelled
            orig_slice = orig_words[i1:i2]
            typed_slice = typed_words[j1:j2]
            max_len = max(len(orig_slice), len(typed_slice))
            for k in range(max_len):
                o_w = orig_slice[k] if k < len(orig_slice) else ""
                t_w = typed_slice[k] if k < len(typed_slice) else ""
                if o_w and t_w:
                    spelling_errors.append({
                        "type": "misspelled",
                        "expected": o_w,
                        "typed": t_w,
                        "description": f"Typed '{t_w}' instead of '{o_w}'"
                    })
                elif o_w and not t_w:
                    spelling_errors.append({
                        "type": "omitted",
                        "expected": o_w,
                        "typed": "",
                        "description": f"Omitted word '{o_w}'"
                    })
                elif t_w and not o_w:
                    spelling_errors.append({
                        "type": "extra",
                        "expected": "",
                        "typed": t_w,
                        "description": f"Unexpected extra word '{t_w}'"
                    })
        elif tag == "delete":
            # Target words were completely missed
            for o_w in orig_words[i1:i2]:
                spelling_errors.append({
                    "type": "omitted",
                    "expected": o_w,
                    "typed": "",
                    "description": f"Missed word '{o_w}'"
                })
        elif tag == "insert":
            # Extra words typed
            for t_w in typed_words[j1:j2]:
                spelling_errors.append({
                    "type": "extra",
                    "expected": "",
                    "typed": t_w,
                    "description": f"Extra word '{t_w}'"
                })

    # 5. Visual Character Diff for UI Error Analysis
    # We produce visual diff chunks showing original characters and what was done
    diff_chunks: List[Dict[str, str]] = []
    for tag, i1, i2, j1, j2 in char_matcher.get_opcodes():
        if tag == "equal":
            diff_chunks.append({
                "type": "correct",
                "text": original_text[i1:i2]
            })
        elif tag == "replace":
            diff_chunks.append({
                "type": "mismatch",
                "expected": original_text[i1:i2],
                "typed": typed_text[j1:j2]
            })
        elif tag == "delete":
            diff_chunks.append({
                "type": "missing",
                "text": original_text[i1:i2]
            })
        elif tag == "insert":
            diff_chunks.append({
                "type": "extra",
                "text": typed_text[j1:j2]
            })

    # Summary performance rating
    if net_wpm >= 70 and accuracy >= 95:
        rating = "Master Typist 🚀"
        rating_color = "#10b981"  # Emerald
    elif net_wpm >= 50 and accuracy >= 90:
        rating = "Pro Typist ⚡"
        rating_color = "#3b82f6"  # Blue
    elif net_wpm >= 35 and accuracy >= 85:
        rating = "Intermediate Typist 💻"
        rating_color = "#8b5cf6"  # Purple
    elif net_wpm >= 20:
        rating = "Developing Typist 🌱"
        rating_color = "#f59e0b"  # Amber
    else:
        rating = "Novice Typist 🎯"
        rating_color = "#ec4899"  # Pink

    return {
        "wpm": net_wpm,
        "gross_wpm": gross_wpm,
        "cpm": cpm,
        "accuracy": accuracy,
        "time_taken": time_taken_seconds,
        "time_formatted": format_duration(time_taken_seconds),
        "total_characters": total_target_chars,
        "typed_characters": total_typed_chars,
        "correct_characters": correct_chars_count,
        "incorrect_characters": incorrect_chars_count,
        "spelling_errors": spelling_errors,
        "spelling_error_count": len(spelling_errors),
        "diff_chunks": diff_chunks,
        "rating": rating,
        "rating_color": rating_color,
        "original_text": original_text,
        "typed_text": typed_text
    }
