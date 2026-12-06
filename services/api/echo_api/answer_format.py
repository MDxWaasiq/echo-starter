"""Validate the small, user-visible answer field returned by ECHO Q&A."""

import json
import re


UNAVAILABLE_ANSWER = "I couldn't find a reliable answer in ECHO memory."
MAX_ANSWER_WORDS = 36

_SECTION = re.compile(
    r"(?im)^\s*(?:#{1,6}\s*)?(?:\*\*)?"
    r"(thinking process|analysis(?: of (?:the )?(?:request|sources?|memory))?|"
    r"reasoning|evaluation of sources|evidence evaluation|source analysis|"
    r"retrieval(?: process| steps)?|chain of thought|"
    r"analyze the request|scan retrieved memory|evaluate sources|"
    r"synthesize findings|sources?|references?|citations?)"
    r"(?:\*\*)?\s*:?\s*.*$"
)
_ANSWER_SECTION = re.compile(
    r"(?im)^\s*(?:#{1,6}\s*)?(?:\*\*)?"
    r"(?:final answer|answer)(?:\*\*)?\s*[:：-]?[ \t]*(.*)$"
)
_ANSWER_TAG = re.compile(r"(?is)<(?:final_answer|answer)\b[^>]*>(.*?)</(?:final_answer|answer)\s*>")
_THINK_TAG = re.compile(r"(?is)<think\b[^>]*>.*?(?:</think\s*>|$)")
_INTERNAL_LANGUAGE = re.compile(
    r"(?i)\b(?:thinking process|chain of thought|analyze the request|"
    r"scan retrieved memory|evaluate sources|synthesize findings|"
    r"let me analyze|my reasoning is|step-by-step reasoning|"
    r"I (?:searched|scanned|retrieved|evaluated|compared|reviewed|"
    r"analyzed|synthesized|looked up|checked|found)|"
    r"(?:source|document|meeting)\s+#?\d+\s+(?:says|states|shows|indicates))\b"
)


def compact_answer(text: str | None, max_words: int = MAX_ANSWER_WORDS) -> str:
    """Return a concise final answer or an empty string when output is unsafe."""
    value = (text or "").strip()
    if not value:
        return ""

    value = _THINK_TAG.sub("", value).strip()
    if not value:
        return ""

    # Some model adapters wrap the answer in a JSON object.
    try:
        decoded = json.loads(value)
    except (json.JSONDecodeError, TypeError):
        decoded = None
    if isinstance(decoded, dict):
        value = str(decoded.get("answer") or decoded.get("final_answer") or "").strip()
        if not value:
            return ""

    answer_tag = _ANSWER_TAG.search(value)
    answer_match = _ANSWER_SECTION.search(value)
    if answer_tag:
        value = answer_tag.group(1)
    elif answer_match:
        tail = value[answer_match.end():]
        next_section = _SECTION.search(tail)
        if next_section:
            tail = tail[:next_section.start()]
        value = " ".join(part.strip() for part in (answer_match.group(1), tail) if part.strip())
    elif (
        _INTERNAL_LANGUAGE.search(value)
        or _SECTION.search(value)
        or re.search(r"(?i)</?(?:analysis|reasoning|chain_of_thought)\b", value)
    ):
        # If the model mixed internal notes into the response without a
        # clearly marked final answer, fail closed rather than guessing.
        return ""

    value = re.sub(r"(?is)```.*?```", "", value)
    value = re.sub(r"(?i)\[source\s+\d+\]", "", value)
    value = re.sub(r"(?im)^\s*(?:source|sources|references?)\s*:\s*.*$", "", value)
    value = re.sub(r"\s+", " ", value).strip(" -*#\t\n\r\"'")
    if not value:
        return ""

    if re.search(r"(?m)^\s*(?:[-*•]|\d+[.)])\s+", value):
        return ""

    sentences = [part for part in re.split(r"(?<=[.!?])\s+", value) if part.strip()]
    if len(sentences) > 2 or len(value.split()) > max_words:
        return ""
    if _INTERNAL_LANGUAGE.search(value) or _SECTION.search(value):
        return ""

    return value


def is_unavailable_answer(answer: str) -> bool:
    """Identify concise abstentions so unrelated candidates are not cited."""
    return bool(re.search(
        r"(?i)\b(?:couldn't find|could not find|no reliable answer|"
        r"insufficient evidence|not enough information|not found in .*memory)\b",
        answer,
    ))


def collect_source_references(candidates: list[dict], limit: int = 6) -> list[dict]:
    """Keep only source records with a real meeting/document type and title."""
    sources = []
    seen = set()
    for item in candidates:
        kind = item.get("kind") or item.get("source_kind")
        if kind not in {"meeting", "document"}:
            continue
        source_id = item.get("source_id") or item.get("meeting_id") or item.get("id")
        title = item.get("source_title") or item.get("title")
        if not source_id or not title:
            continue
        key = (kind, str(source_id))
        if key in seen:
            continue
        seen.add(key)
        source = item.get("source") or f"{kind.title()}: {title}"
        sources.append({
            "kind": kind,
            "id": str(source_id),
            "title": str(title),
            "source": str(source),
        })
        if len(sources) >= limit:
            break
    return sources
