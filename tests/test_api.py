import json
import unittest
from app import app


class TestTypingAppAPI(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_get_modes(self):
        response = self.client.get("/api/modes")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertTrue(data["success"])
        self.assertIn("easy", data["modes"])
        self.assertIn("medium", data["modes"])
        self.assertIn("hard", data["modes"])
        self.assertEqual(data["modes"]["easy"]["sentence_count"], 1)
        self.assertEqual(data["modes"]["medium"]["sentence_count"], 5)
        self.assertEqual(data["modes"]["hard"]["sentence_count"], 10)

    def test_start_test_easy(self):
        response = self.client.post("/api/start-test", json={"mode": "easy"})
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["sentence_count"], 1)
        self.assertEqual(len(data["sentences"]), 1)
        self.assertGreater(len(data["full_text"]), 10)

    def test_start_test_medium(self):
        response = self.client.post("/api/start-test", json={"mode": "medium"})
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["sentence_count"], 5)
        self.assertEqual(len(data["sentences"]), 5)

    def test_start_test_hard(self):
        response = self.client.post("/api/start-test", json={"mode": "hard"})
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["sentence_count"], 10)
        self.assertEqual(len(data["sentences"]), 10)

    def test_submit_test_workflow(self):
        # 1. Start test
        start_res = self.client.post("/api/start-test", json={"mode": "easy"})
        start_data = start_res.get_json()
        test_id = start_data["test_id"]
        full_text = start_data["full_text"]

        # 2. Submit matching text
        submit_res = self.client.post("/api/submit-test", json={
            "test_id": test_id,
            "typed_text": full_text,
            "client_time_seconds": 12.5
        })
        self.assertEqual(submit_res.status_code, 200)
        res_data = submit_res.get_json()
        self.assertTrue(res_data["success"])
        results = res_data["results"]
        self.assertEqual(results["accuracy"], 100.0)
        self.assertEqual(results["correct_characters"], len(full_text))
        self.assertEqual(results["incorrect_characters"], 0)
        self.assertGreater(results["wpm"], 0)
        self.assertIn("diff_chunks", results)
        self.assertIn("rating", results)

    def test_non_repeating_sentences(self):
        # Starting 2 consecutive easy tests should give different sentences when pool is available
        res1 = self.client.post("/api/start-test", json={"mode": "easy"}).get_json()
        res2 = self.client.post("/api/start-test", json={"mode": "easy"}).get_json()
        # Pool has 35 sentences, so they shouldn't immediately repeat
        self.assertNotEqual(res1["sentences"][0], res2["sentences"][0])

    def test_invalid_mode(self):
        res = self.client.post("/api/start-test", json={"mode": "expert_super_hard"})
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertFalse(data["success"])

    def test_partial_typing_error_analysis(self):
        start_res = self.client.post("/api/start-test", json={"mode": "easy"}).get_json()
        test_id = start_res["test_id"]
        full_text = start_res["full_text"]
        
        # Partially typed with a typo
        typed_text = full_text[:10] + "xyz"
        submit_res = self.client.post("/api/submit-test", json={
            "test_id": test_id,
            "typed_text": typed_text,
            "client_time_seconds": 5.0
        }).get_json()

        self.assertTrue(submit_res["success"])
        results = submit_res["results"]
        self.assertLess(results["accuracy"], 100.0)
        self.assertGreater(results["incorrect_characters"], 0)

    def test_html_render(self):
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        html = res.get_data(as_text=True)
        self.assertIn("CyberType", html)
        self.assertIn("view-mode-selection", html)
        self.assertIn("view-typing-test", html)
        self.assertIn("view-results", html)
        self.assertIn("typing-input", html)
        self.assertIn("btn-submit-test", html)



if __name__ == "__main__":
    unittest.main()
