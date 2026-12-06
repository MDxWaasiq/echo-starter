import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from echo_api.retrieval_utils import (
    diversify_memories,
    expand_query_terms,
    expanded_relevance_score,
    extract_relevant_excerpt,
    query_terms,
)


class MemoryRetrievalTests(unittest.TestCase):
    transcript = "So in our company, we are using post Postgres SQL. Okay. Thank you."

    def test_exact_sql_question_matches_saved_meeting_wording(self):
        terms = query_terms("What SQL are we using?")
        self.assertIn("sql", terms)
        self.assertIn("using", terms)
        self.assertGreater(expanded_relevance_score(self.transcript, terms), 0)

    def test_database_wording_expands_to_postgres_variants(self):
        terms = query_terms("Which database does our company use?")
        variants = expand_query_terms(terms)
        self.assertIn("company", terms)
        self.assertIn("postgres", variants)
        self.assertIn("postgresql", variants)
        self.assertGreater(expanded_relevance_score(self.transcript, terms), 0)

    def test_natural_language_memory_question_matches(self):
        terms = query_terms("Do you remember what database we discussed?")
        self.assertGreater(expanded_relevance_score(self.transcript, terms), 0)

    def test_document_and_meeting_chunks_do_not_crowd_each_other_out(self):
        memories = [
            {"kind": "document", "id": "d1", "title": "PROJECT ECHO.pdf", "content": "database options", "score": 20},
            {"kind": "document", "id": "d1", "title": "PROJECT ECHO.pdf", "content": "database storage choices", "score": 18},
            {"kind": "document", "id": "d1", "title": "PROJECT ECHO.pdf", "content": "SQL storage details", "score": 17},
            {"kind": "meeting", "id": "m1", "title": "Team meeting", "content": self.transcript, "score": 16},
        ]
        retrieved = diversify_memories(memories, limit=4)
        self.assertEqual([(item["kind"], item["id"]) for item in retrieved], [
            ("document", "d1"),
            ("meeting", "m1"),
        ])
        self.assertIn("SQL storage details", retrieved[0]["content"])

    def test_long_transcript_excerpt_prefers_the_densest_match(self):
        transcript = (
            "The company welcome and introductions are complete.\n"
            + ("Earlier unrelated discussion. " * 150)
            + "\nWe are using post Postgres SQL for the company database."
        )
        terms = expand_query_terms(query_terms("Which database does our company use?"))
        excerpt = extract_relevant_excerpt(transcript, terms, max_length=400)
        self.assertIn("Postgres SQL", excerpt)


if __name__ == "__main__":
    unittest.main()
