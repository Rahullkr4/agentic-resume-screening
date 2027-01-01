"""Keep the offline Expo vocabulary aligned with the FastAPI service."""
import json
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from main import app


class MobileContract(unittest.TestCase):
    def test_mobile_vocabulary_matches_api(self):
        path = Path(__file__).resolve().parents[1] / "mobile" / "skills.json"
        with TestClient(app) as client:
            self.assertEqual(client.get("/api/skills").json(), json.loads(path.read_text()))
            self.assertEqual(client.get("/healthz").json(), {"status": "ok"})
            self.assertEqual(client.post("/api/compare/analytics").json()["coverage"], 75)
