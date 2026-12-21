import unittest
from unittest.mock import patch

import summaries


class SummaryTests(unittest.TestCase):
    def setUp(self):
        summaries.cached_summary.cache_clear()

    def test_method_cannot_be_selected_as_finding(self):
        text = "<h4>Methods</h4>We compared two sets.<h4>Results</h4>Both changed."
        sentences, groups = summaries.split_source(text)
        self.assertEqual(sentences, ["We compared two sets.", "Both changed."])
        self.assertEqual(groups["study"], [1])
        self.assertEqual(groups["findings"], [2])

    def test_preserve_number_and_negative_result(self):
        sentences = ["We compared groups.", "A marker changed.",
                     "We did not confirm a survival benefit and the endpoint was 19.5%."]
        result = summaries.select_sentences("Paper abstract", sentences,
                                           dict(study=1, findings=2, advance=3))
        self.assertEqual(result["findings"], sentences[2])
        self.assertNotIn("advance", result)

    def test_background_result_cannot_replace_current_finding(self):
        text = ("<h4>Background</h4>Previous work saw no significant difference."
                "<h4>Methods</h4>We compared two sets.<h4>Results</h4>Both changed.")
        sentences, groups = summaries.split_source(text)
        result = summaries.select_sentences("Paper abstract", sentences,
                                           dict(study=2, findings=3, advance=0), groups)
        self.assertEqual(result["findings"], "Both changed.")

    def test_registry_never_displays_generated_results(self):
        result = summaries.select_sentences("Registry plan", ["Study plan.", "Other text."],
                                           dict(study=1, findings=2, advance=0))
        self.assertEqual(result, {"study": "Study plan."})

    def test_out_of_range_and_generated_prose_are_rejected(self):
        for choice in [-1, 2, True, "A new cure."]:
            with self.subTest(choice=choice), self.assertRaises(summaries.Unavailable):
                summaries.select_sentences("Paper abstract", ["Study."],
                                           dict(study=choice, findings=0, advance=0))

    @patch("summaries.generate")
    @patch("summaries.fetch_json")
    def test_source_mismatch_short_abstract_and_retraction_block_model(self, fetch, generate):
        for identifier, title, text in [("123", "Retraction notice", "a" * 100),
                                        ("123", "Paper", ""), ("456", "Paper", "b" * 100)]:
            record = dict(source="MED", pmid=identifier, title=title, abstractText=text)
            fetch.return_value = {"resultList": {"result": [record]}}
            with self.assertRaises(summaries.Unavailable):
                summaries.summarize("123")
        generate.assert_not_called()

    @patch("summaries.generate", return_value=dict(study=1, findings=2, advance=0))
    @patch("summaries.get_source")
    def test_repeat_open_uses_cached_result(self, source, generate):
        source.return_value = ("Paper abstract", "Title",
                               "We studied synthetic images in two groups. We observed different patterns.")
        first = summaries.cached_summary("42", 1)
        self.assertEqual(first["evidence"]["findings"], "We observed different patterns.")
        self.assertEqual(first, summaries.cached_summary("42", 1))
        generate.assert_called_once()
        summaries.cached_summary("42", 2)
        self.assertEqual(generate.call_count, 2)
