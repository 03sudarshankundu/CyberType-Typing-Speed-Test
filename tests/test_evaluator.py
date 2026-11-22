import unittest
from evaluator import evaluate_typing_test, format_duration


class TestEvaluator(unittest.TestCase):
    def test_perfect_match(self):
        text = "The quick brown fox jumps over the lazy dog."
        res = evaluate_typing_test(text, text, 10.0)
        self.assertEqual(res["total_characters"], len(text))
        self.assertEqual(res["correct_characters"], len(text))
        self.assertEqual(res["incorrect_characters"], 0)
        self.assertEqual(res["accuracy"], 100.0)
        self.assertEqual(res["spelling_error_count"], 0)
        self.assertGreater(res["wpm"], 0)
        self.assertEqual(res["time_formatted"], "10.0s")

    def test_empty_typed(self):
        text = "Hello world"
        res = evaluate_typing_test(text, "", 5.0)
        self.assertEqual(res["typed_characters"], 0)
        self.assertEqual(res["correct_characters"], 0)
        self.assertEqual(res["accuracy"], 0.0)
        self.assertEqual(res["wpm"], 0.0)
        self.assertEqual(res["incorrect_characters"], len(text))

    def test_spelling_mistakes(self):
        orig = "The quick brown fox"
        typed = "Teh quik brown fox"
        res = evaluate_typing_test(orig, typed, 5.0)
        self.assertLess(res["accuracy"], 100.0)
        self.assertGreater(res["spelling_error_count"], 0)
        errors = [e["expected"] for e in res["spelling_errors"]]
        self.assertIn("The", errors)
        self.assertIn("quick", errors)

    def test_format_duration(self):
        self.assertEqual(format_duration(45.2), "45.2s")
        self.assertEqual(format_duration(65.0), "1m 05s")
        self.assertEqual(format_duration(125.4), "2m 05s")


if __name__ == "__main__":
    unittest.main()
