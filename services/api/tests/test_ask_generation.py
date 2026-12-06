import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

os.environ["DATABASE_URL"] = "postgresql+asyncpg://test:test@127.0.0.1/test"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from echo_api import ai


class AskGenerationTests(unittest.IsolatedAsyncioTestCase):
    async def test_model_reasoning_is_retried_and_never_enters_answer_field(self):
        provider = AsyncMock()
        provider.__aenter__.return_value = provider
        provider.__aexit__.return_value = False
        provider.post = AsyncMock(side_effect=[
            SimpleNamespace(status_code=200, json=lambda: {
                "output_text": "Thinking Process:\n1. Inspect the transcript.\n2. Compare evidence."
            }),
            SimpleNamespace(status_code=200, json=lambda: {
                "output_text": "We use PostgreSQL as our company's database."
            }),
        ])
        meeting = {
            "kind": "meeting",
            "id": "meeting-1",
            "title": "Team meeting",
            "content": "We are using post Postgres SQL.",
            "source": "Meeting: Team meeting",
            "score": 20,
        }

        with (
            patch.object(ai.settings, "adaption_api_key", "test-key"),
            patch("echo_api.ai.retrieve_memories", new=AsyncMock(return_value=[meeting])),
            patch("echo_api.ai.httpx.AsyncClient", return_value=provider),
        ):
            result = await ai.ask_echo(ai.AskRequest(question="What SQL are we using?"), db=object())

        self.assertEqual(result["answer"], "We use PostgreSQL as our company's database.")
        self.assertEqual(result["sources"][0]["title"], "Team meeting")
        self.assertEqual(provider.post.await_count, 2)

    async def test_missing_memory_returns_short_unavailable_answer_without_model_call(self):
        with (
            patch.object(ai.settings, "adaption_api_key", "test-key"),
            patch("echo_api.ai.retrieve_memories", new=AsyncMock(return_value=[])),
            patch("echo_api.ai.httpx.AsyncClient") as client,
        ):
            result = await ai.ask_echo(ai.AskRequest(question="What SQL are we using?"), db=object())

        self.assertEqual(result["answer"], ai.UNAVAILABLE_ANSWER)
        self.assertEqual(result["sources"], [])
        client.assert_not_called()


if __name__ == "__main__":
    unittest.main()
