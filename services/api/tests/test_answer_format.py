import unittest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from echo_api.answer_format import (
    UNAVAILABLE_ANSWER,
    compact_answer,
    collect_source_references,
    is_unavailable_answer,
)


class CompactAnswerTests(unittest.TestCase):
    def test_keeps_a_clean_direct_answer(self):
        self.assertEqual(
            compact_answer("We use PostgreSQL for ECHO's application data."),
            "We use PostgreSQL for ECHO's application data.",
        )

    def test_extracts_final_answer_and_discards_thinking_section(self):
        raw = (
            "Thinking Process:\nI searched retrieved memory and compared sources.\n"
            "Final Answer: ECHO uses PostgreSQL for application data.\n"
            "Sources: Meeting 1"
        )
        self.assertEqual(
            compact_answer(raw),
            "ECHO uses PostgreSQL for application data.",
        )

    def test_fails_closed_when_internal_notes_have_no_final_answer(self):
        self.assertEqual(
            compact_answer("Analyze the Request: First, inspect the source."),
            "",
        )

    def test_preserves_two_short_conflicting_claims(self):
        answer = (
            "The meeting confirms PostgreSQL is used company-wide. "
            "The project document allows teams to choose another database."
        )
        self.assertEqual(compact_answer(answer), answer)

    def test_extracts_answer_from_json(self):
        self.assertEqual(
            compact_answer('{"answer":"ECHO uses PostgreSQL."}'),
            "ECHO uses PostgreSQL.",
        )

    def test_extracts_answer_from_provider_xml_without_analysis(self):
        raw = (
            "<analysis>Compare the transcript and document.</analysis>"
            "<final_answer>The meeting confirms PostgreSQL.</final_answer>"
        )
        self.assertEqual(
            compact_answer(raw),
            "The meeting confirms PostgreSQL.",
        )

    def test_rejects_provider_xml_analysis_without_final_answer(self):
        self.assertEqual(compact_answer("<analysis>Private notes</analysis>"), "")

    def test_extracts_answer_without_analysis_of_sources_section(self):
        raw = (
            "Final Answer: PostgreSQL is used.\n"
            "Analysis of Sources: I compared the meeting and document."
        )
        self.assertEqual(compact_answer(raw), "PostgreSQL is used.")

    def test_rejects_numbered_reasoning(self):
        self.assertEqual(compact_answer("1. Search sources. 2. Compare results."), "")

    def test_rejects_long_answers_instead_of_truncating(self):
        long_answer = " ".join(["detail"] * 45) + "."
        self.assertEqual(compact_answer(long_answer), "")

    def test_empty_provider_output_uses_shared_unavailable_response(self):
        self.assertEqual(UNAVAILABLE_ANSWER, "I couldn't find a reliable answer in ECHO memory.")
        self.assertTrue(is_unavailable_answer(UNAVAILABLE_ANSWER))

    def test_answer_and_source_sections_stay_separate(self):
        self.assertEqual(
            compact_answer("ANSWER: PostgreSQL is used.\nSOURCE: Meeting · Database Discussion"),
            "PostgreSQL is used.",
        )

    def test_source_metadata_keeps_real_titles_and_deduplicates(self):
        sources = collect_source_references([
            {"kind": "meeting", "id": "m1", "title": "Database Discussion"},
            {"kind": "meeting", "meeting_id": "m1", "title": "Database Discussion"},
            {"source_kind": "document", "source_id": "d1", "source_title": "PROJECT ECHO.pdf"},
            {"kind": "knowledge", "id": "k1", "title": "Unlinked memory"},
        ])
        self.assertEqual(
            [(item["kind"], item["title"]) for item in sources],
            [("meeting", "Database Discussion"), ("document", "PROJECT ECHO.pdf")],
        )


if __name__ == "__main__":
    unittest.main()
