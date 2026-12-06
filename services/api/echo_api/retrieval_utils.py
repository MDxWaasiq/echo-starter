"""Pure query expansion and ranking helpers for meeting/document memory search."""

import re


STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from",
    "what", "when", "where", "which", "who", "why", "how",
    "was", "were", "are", "is", "does", "did", "do", "can",
    "could", "would", "should", "our", "their", "there",
    "about", "have", "has", "had", "into", "your", "you",
    "we", "they", "them", "then", "than", "but", "not",
    "its", "it's", "a", "an", "to", "of", "in", "on",
    "at", "as", "be", "by", "or", "if", "it", "i",
    "me", "my", "he", "she", "his", "her", "them",
    "will", "shall", "may", "might", "also", "please",
    "tell", "show", "give", "find", "explain",
    "hello", "hi", "hey", "good", "morning", "evening", "afternoon",
    "yeah", "yep", "okay", "ok", "right", "actually", "basically",
    "so", "well", "guys", "meeting", "number",
    "earlier", "today", "till", "thing", "things", "something",
}

_ALIAS_GROUPS = (
    frozenset({
        "database", "databases", "db", "sql", "postgres", "postgresql",
        "postgre", "postgre-sql", "mysql", "sqlite", "mariadb", "oracle",
    }),
    frozenset({"use", "uses", "used", "using"}),
    frozenset({
        "discuss", "discusses", "discussed", "discussing", "talk", "talked",
        "talks", "mention", "mentions", "mentioned", "remember",
    }),
)


def query_terms(question: str) -> list[str]:
    words = re.findall(r"[a-zA-Z0-9_+-]{2,}", question.lower())
    terms = [word for word in words if word not in STOP_WORDS]
    return list(dict.fromkeys(terms))[:10]


def expand_query_terms(terms: list[str]) -> list[str]:
    """Add conservative terminology and inflection variants for memory search."""
    expanded = list(terms)
    term_set = set(terms)
    for group in _ALIAS_GROUPS:
        if term_set.intersection(group):
            expanded.extend(sorted(group))
    return list(dict.fromkeys(expanded))


def relevance_score(
    text: str,
    terms: list[str],
    phrase: str = "",
    title: str = "",
) -> int:
    lowered = text.lower()
    lowered_title = title.lower()
    matched_terms = 0
    frequency_score = 0
    title_score = 0

    for term in terms:
        count = lowered.count(term)
        if count > 0:
            matched_terms += 1
            frequency_score += min(count, 5) * 2
        if term in lowered_title:
            title_score += 8

    phrase_score = 25 if phrase and len(phrase) >= 5 and phrase in lowered else 0
    return matched_terms * 10 + frequency_score + title_score + phrase_score


def expanded_relevance_score(
    text: str,
    terms: list[str],
    phrase: str = "",
    title: str = "",
) -> int:
    """Rank exact query matches first, then award one bounded bonus per concept."""
    score = relevance_score(text, terms, phrase, title)
    lowered = text.lower()
    term_set = set(terms)
    for group in _ALIAS_GROUPS:
        if not term_set.intersection(group):
            continue
        if any(alias not in term_set and alias in lowered for alias in group):
            score += 8
    return score


def extract_relevant_excerpt(
    text: str,
    terms: list[str],
    max_length: int = 2200,
) -> str:
    if len(text) <= max_length:
        return text

    lowered = text.lower()
    positions = [position for term in terms if (position := lowered.find(term)) >= 0]
    if not positions:
        return text[:max_length]

    context_before = min(500, max_length // 3)
    candidate_starts = sorted({max(0, position - context_before) for position in positions})
    start = max(
        candidate_starts,
        key=lambda candidate: sum(
            1
            for term in terms
            if term in text[candidate:min(len(text), candidate + max_length)].lower()
        ),
    )
    end = min(len(text), start + max_length)
    if start > 0:
        newline_position = text.find("\n", start, min(start + 150, len(text)))
        if newline_position >= 0:
            start = newline_position + 1
            end = min(len(text), start + max_length)

    excerpt = text[start:end].strip()
    if start > 0:
        excerpt = "... " + excerpt
    if end < len(text):
        excerpt += " ..."
    return excerpt


def diversify_memories(memories: list[dict], limit: int) -> list[dict]:
    """Merge duplicate source records so top-k stays source-diverse."""
    unique_by_source = {}
    for item in memories:
        # Old imports can create several records with the same visible source
        # title. Keep the strongest one and merge its useful excerpt.
        fingerprint = (item["kind"], item["title"].strip().casefold())
        existing = unique_by_source.get(fingerprint)
        if existing is not None:
            if item["content"][:200] not in existing["content"]:
                existing["content"] = (
                    existing["content"] + "\n" + item["content"]
                )[:2200]
            existing["score"] = max(existing["score"], item["score"])
            continue
        unique_by_source[fingerprint] = item
    return list(unique_by_source.values())[:limit]
