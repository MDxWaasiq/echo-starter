"""Conservative extraction of explicit team decisions and stated plans."""

import re


_SENTENCE_BREAK = re.compile(r"(?<=[.!?])\s+|\n+")
_CONFIRMED = re.compile(
    r"\b(?:we|the team)\s+(?:have\s+|has\s+)?(?:decided|agreed)\s+to\b",
    re.IGNORECASE,
)
_PLANNED = re.compile(
    r"\b(?:we\s+(?:are|were)\s+going\s+to|we['’]re\s+going\s+to|"
    r"we\s+will|we['’]ll|our company\s+will)\b",
    re.IGNORECASE,
)


def extract_explicit_commitments(transcript: str) -> list[dict[str, str]]:
    """Extract direct ``we decided`` and ``we will`` statements verbatim.

    Future-intent statements remain ``planned`` so they are visible in the
    ledger without being presented as finalized decisions.
    """
    commitments = []
    seen = set()
    for raw_sentence in _SENTENCE_BREAK.split(transcript or ""):
        sentence = " ".join(raw_sentence.split()).strip()
        if len(sentence) < 16:
            continue

        if _CONFIRMED.search(sentence):
            status = "confirmed"
            rationale = "The transcript explicitly says the team decided or agreed to this."
        elif _PLANNED.search(sentence):
            status = "planned"
            rationale = "The transcript states this as a future team plan."
        else:
            continue

        key = sentence.casefold()
        if key in seen:
            continue
        seen.add(key)
        commitments.append({
            "text": sentence[:1000],
            "status": status,
            "evidence": sentence[:500],
            "rationale": rationale,
        })
    return commitments[:8]
