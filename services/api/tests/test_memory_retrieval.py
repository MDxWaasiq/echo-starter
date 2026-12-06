import os
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

# Import the retrieval route with a PostgreSQL-shaped URL, but mock all DB
# operations below so the test never opens a connection or uses SQLite.
os.environ["DATABASE_URL"] = "postgresql+asyncpg://test:test@127.0.0.1/test"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from echo_api.ai import retrieve_memories


class Rows:
    def __init__(self, rows):
        self.rows = rows

    def all(self):
        return self.rows


class MemoryRetrievalIntegrationTests(unittest.IsolatedAsyncioTestCase):
    def make_db(self, chunks=(), meetings=(), knowledge=()):
        db = SimpleNamespace()
        db.execute = AsyncMock(return_value=Rows(list(chunks)))
        db.scalars = AsyncMock(side_effect=[Rows(list(meetings)), Rows(list(knowledge))])
        db.get = AsyncMock(return_value=None)
        return db

    async def test_meeting_transcript_is_retrieved_for_exact_and_paraphrased_questions(self):
        transcript = SimpleNamespace(
            id="meeting-1",
            title="Team meeting",
            transcript_text="So in our company, we are using post Postgres SQL. Okay. Thank you.",
            started_at=datetime.now(timezone.utc),
        )
        questions = (
            "What SQL are we using?",
            "Which database does our company use?",
            "Do you remember what database we discussed?",
        )
        for question in questions:
            with self.subTest(question=question):
                results = await retrieve_memories(question, self.make_db(meetings=[transcript]))
                meeting = next(item for item in results if item["id"] == "meeting-1")
                self.assertEqual(meeting["kind"], "meeting")
                self.assertEqual(meeting["title"], "Team meeting")
                self.assertIn("Postgres SQL", meeting["content"])

    async def test_relevant_document_is_returned_with_its_real_filename(self):
        document = SimpleNamespace(id="document-1", filename="DATABASE-NOTES.pdf")
        chunk = SimpleNamespace(content="The service uses PostgreSQL for its database.")
        results = await retrieve_memories(
            "Which database does this service use?",
            self.make_db(chunks=[(chunk, document)]),
        )
        self.assertEqual(results[0]["kind"], "document")
        self.assertEqual(results[0]["title"], "DATABASE-NOTES.pdf")

    async def test_duplicate_document_chunks_do_not_hide_matching_meeting(self):
        document = SimpleNamespace(id="document-1", filename="PROJECT ECHO.pdf")
        chunks = [
            (SimpleNamespace(content=f"Database options chunk {number} mentions SQL."), document)
            for number in range(4)
        ]
        transcript = SimpleNamespace(
            id="meeting-1",
            title="Team meeting",
            transcript_text="Our company is using Postgres SQL.",
            started_at=datetime.now(timezone.utc),
        )
        results = await retrieve_memories(
            "What SQL are we using?",
            self.make_db(chunks=chunks, meetings=[transcript]),
            limit=4,
        )
        source_ids = {(item["kind"], item["id"]) for item in results}
        self.assertIn(("meeting", "meeting-1"), source_ids)
        self.assertEqual(sum(item["kind"] == "document" for item in results), 1)

    async def test_empty_retrieval_stays_empty(self):
        self.assertEqual(
            await retrieve_memories("What SQL are we using?", self.make_db()),
            [],
        )


if __name__ == "__main__":
    unittest.main()
