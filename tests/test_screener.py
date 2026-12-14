import unittest
from resume_screener import SAMPLES, compare, signals


class ScreenerTest(unittest.TestCase):
    def test_analytics_example(self):
        sample = SAMPLES["analytics"]
        result = compare(sample["resume"], sample["job"])
        self.assertEqual(result["coverage"], 75)
        self.assertEqual(result["not_mentioned"], ["Power BI"])

    def test_skills_are_matched_as_terms(self):
        self.assertEqual(signals("pythonista and SQLite"), {})
        self.assertEqual(signals("PowerBI and t-sql"), {"SQL": "t-sql", "Power BI": "PowerBI"})

    def test_no_requirements(self):
        self.assertIsNone(compare("SQL", "No recognized tools.")["coverage"])


if __name__ == "__main__":
    unittest.main()
