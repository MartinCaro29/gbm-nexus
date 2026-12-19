"""Offline checks for data that could otherwise mislead the reader."""

import unittest
from unittest.mock import patch

import research


class ResearchTests(unittest.TestCase):
    def test_examples_have_unique_canonical_links(self):
        records = research.EXAMPLES
        self.assertEqual(len(records), 5)
        self.assertEqual(len({row["id"] for row in records}), 5)
        for row in records:
            self.assertTrue(row["url"].endswith("/" + row["id"]))

    def test_invalid_identifiers_are_rejected(self):
        for identifier in ("NCT123", "https://example.org", "../123", "NCTabcdefgh", ""):
            with self.subTest(identifier=identifier), self.assertRaises(ValueError):
                research.card(identifier, "Example")

    @patch("research.fetch_json")
    def test_mismatched_paper_is_rejected(self, fetch):
        paper = dict(source="MED", id="1", pmid="2", title="Unrelated")
        fetch.return_value = {"resultList": {"result": [paper]}}
        with self.assertRaises(ValueError):
            research.recent_papers()

    @patch("research.fetch_json")
    def test_merge_and_deduplicate(self, fetch):
        paper = dict(source="MED", id="42", pmid="42", title="Sample", firstPublicationDate="2024-01-01")
        protocol = {
            "identificationModule": {"nctId": "NCT00000001", "briefTitle": "Example trial"},
            "statusModule": {"lastUpdatePostDateStruct": {"date": "2025-01-02"}},
        }
        fetch.side_effect = [
            {"resultList": {"result": [paper, paper]}},
            {"dataTimestamp": "2025-01-03T12:00:00"},
            {"studies": [{"protocolSection": protocol}]},
        ]
        result = research.refresh()
        self.assertEqual(result["failures"], [])
        self.assertEqual(result["processed"], "2025-01-03T12:00:00")
        self.assertEqual([row["id"] for row in result["records"]], ["NCT00000001", "42"])

    @patch("research.fetch_json")
    def test_partial_outage_preserves_undated_paper(self, fetch):
        paper = dict(source="MED", id="42", pmid="42", title="Sample")
        fetch.side_effect = [{"resultList": {"result": [paper]}}, TimeoutError()]
        result = research.refresh()
        self.assertEqual(result["failures"], ["ClinicalTrials.gov"])
        self.assertEqual(result["records"][0]["date"], "")

    @patch("research.fetch_json")
    def test_empty_search_is_distinct_from_failure(self, fetch):
        fetch.side_effect = [{"resultList": {"result": []}}, {"dataTimestamp": "2025-01-01"}, {"studies": []}]
        self.assertEqual(research.refresh()["failures"], [])
        fetch.side_effect = [TimeoutError(), TimeoutError()]
        self.assertEqual(research.refresh()["failures"], ["Europe PMC", "ClinicalTrials.gov"])
