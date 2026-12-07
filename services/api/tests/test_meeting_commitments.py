import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from echo_api.meeting_commitments import extract_explicit_commitments


class ExplicitMeetingCommitmentTests(unittest.TestCase):
    def test_future_team_statement_is_saved_as_a_plan_verbatim(self):
        transcript = "We are going to sell 1.3 percentage of our stock."

        self.assertEqual(
            extract_explicit_commitments(transcript),
            [{
                "text": transcript,
                "status": "planned",
                "evidence": transcript,
                "rationale": "The transcript states this as a future team plan.",
            }],
        )

    def test_explicit_agreement_is_confirmed(self):
        result = extract_explicit_commitments("We agreed to launch the new product in June.")

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["status"], "confirmed")

    def test_brainstorming_suggestion_is_not_promoted_to_ledger(self):
        self.assertEqual(
            extract_explicit_commitments("We could sell some stock next year."),
            [],
        )

    def test_decimal_amount_stays_in_one_evidence_sentence(self):
        result = extract_explicit_commitments("We will invest 1.3 million dollars in the project.")

        self.assertEqual(result[0]["evidence"], "We will invest 1.3 million dollars in the project.")


if __name__ == "__main__":
    unittest.main()
