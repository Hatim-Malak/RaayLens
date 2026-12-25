from __future__ import annotations

import re

EMAIL_PATTERN = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_PATTERN = re.compile(r"(?<!\w)(?:\+?\d[\d\s\-()]{7,15}\d)(?!\w)")
URL_PATTERN = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
HANDLE_PATTERN = re.compile(r"(?<!\w)@[A-Za-z0-9_]{2,30}")
REVIEWER_BYLINE_PATTERN = re.compile(
    r"\b(?:reviewed\s+by|posted\s+by|author\s*:)\s+[A-Za-z0-9 ._-]{2,40}",
    re.IGNORECASE,
)
WHITESPACE_PATTERN = re.compile(r"\s+")


def redact_pii(text: str) -> str:
    """
    Strip emails, phone numbers, URLs, social handles, and reviewer bylines
    before sending review text to Groq.
    """
    cleaned = EMAIL_PATTERN.sub("[EMAIL]", text or "")
    cleaned = URL_PATTERN.sub("[URL]", cleaned)
    cleaned = PHONE_PATTERN.sub("[PHONE]", cleaned)
    cleaned = HANDLE_PATTERN.sub("[USER]", cleaned)
    cleaned = REVIEWER_BYLINE_PATTERN.sub("[REVIEWER]", cleaned)
    return WHITESPACE_PATTERN.sub(" ", cleaned).strip()


def prepare_review_for_ai(text: str, *, max_chars: int = 600) -> str:
    """
    Redact PII and cap overly long reviews at a word boundary to save LLM tokens.
    """
    redacted = redact_pii(text)
    if len(redacted) <= max_chars:
        return redacted
    truncated = redacted[:max_chars].rsplit(" ", 1)[0].strip()
    return truncated or redacted[:max_chars]
