from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()

DEFAULT_MONGO_URI = "mongodb://127.0.0.1:27017/raaylens"
DEFAULT_APPROVED_HOSTS = ("amazon.in", "www.amazon.in", "flipkart.com", "www.flipkart.com")
DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile"


def _parse_hosts(raw_value: str | None) -> tuple[str, ...]:
    if not raw_value:
        return DEFAULT_APPROVED_HOSTS
    hosts = tuple(h.strip().lower() for h in raw_value.split(",") if h.strip())
    return hosts or DEFAULT_APPROVED_HOSTS


@dataclass(frozen=True)
class Settings:
    mongo_uri: str
    max_reviews: int
    max_scrape_pages: int
    scrape_timeout_ms: int
    approved_scrape_hosts: tuple[str, ...]
    groq_api_key: str | None
    groq_model: str
    batch_size: int
    max_review_chars: int
    max_batch_chars: int


def get_settings() -> Settings:
    return Settings(
        mongo_uri=os.getenv("MONGO_URI") or DEFAULT_MONGO_URI,
        max_reviews=int(os.getenv("MAX_REVIEWS") or "100"),
        max_scrape_pages=int(os.getenv("MAX_SCRAPE_PAGES") or "10"),
        scrape_timeout_ms=int(os.getenv("SCRAPE_TIMEOUT_MS") or "20000"),
        approved_scrape_hosts=_parse_hosts(os.getenv("APPROVED_SCRAPE_HOSTS")),
        groq_api_key=os.getenv("GROQ_API_KEY") or None,
        groq_model=os.getenv("GROQ_MODEL") or DEFAULT_GROQ_MODEL,
        batch_size=max(1, int(os.getenv("BATCH_SIZE") or "5")),
        max_review_chars=max(150, int(os.getenv("MAX_REVIEW_CHARS") or "600")),
        max_batch_chars=max(400, int(os.getenv("MAX_BATCH_CHARS") or "2400")),
    )
