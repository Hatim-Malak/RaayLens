from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()

DEFAULT_MONGO_URI = "mongodb://127.0.0.1:27017/raaylens"
DEFAULT_APPROVED_HOSTS = (
    "amazon.in",
    "www.amazon.in",
    "flipkart.com",
    "www.flipkart.com",
    "meesho.com",
    "www.meesho.com",
    "myntra.com",
    "www.myntra.com",
)
DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b"


def _parse_hosts(raw_value: str | None) -> tuple[str, ...]:
    if not raw_value:
        return DEFAULT_APPROVED_HOSTS
    custom = [h.strip().lower() for h in raw_value.split(",") if h.strip()]
    merged: list[str] = list(DEFAULT_APPROVED_HOSTS)
    for host in custom:
        if host not in merged:
            merged.append(host)
    return tuple(merged)


@dataclass(frozen=True)
class Settings:
    mongo_uri: str
    reviews_per_run: int
    max_reviews: int
    max_scrape_pages: int
    scrape_timeout_ms: int
    approved_scrape_hosts: tuple[str, ...]
    groq_api_key: str | None
    groq_model: str
    batch_size: int
    max_review_chars: int
    max_batch_chars: int
    scrape_headless: bool = True
    scrape_proxy_url: str | None = None
    scrape_humanize: bool = True
    scrape_context_max_pages: int = 5


def _parse_bool(raw_value: str | None, *, default: bool) -> bool:
    if raw_value is None or not raw_value.strip():
        return default
    return raw_value.strip().lower() in {"1", "true", "yes", "on"}


def get_settings() -> Settings:
    reviews_per_run = max(1, min(50, int(os.getenv("REVIEWS_PER_RUN") or "50")))
    return Settings(
        mongo_uri=os.getenv("MONGO_URI") or DEFAULT_MONGO_URI,
        reviews_per_run=reviews_per_run,
        max_reviews=reviews_per_run,
        max_scrape_pages=int(os.getenv("MAX_SCRAPE_PAGES") or "10"),
        scrape_timeout_ms=int(os.getenv("SCRAPE_TIMEOUT_MS") or "20000"),
        approved_scrape_hosts=_parse_hosts(os.getenv("APPROVED_SCRAPE_HOSTS")),
        groq_api_key=os.getenv("GROQ_API_KEY") or None,
        groq_model=os.getenv("GROQ_MODEL") or DEFAULT_GROQ_MODEL,
        batch_size=max(1, int(os.getenv("BATCH_SIZE") or "10")),
        max_review_chars=max(150, int(os.getenv("MAX_REVIEW_CHARS") or "480")),
        max_batch_chars=max(400, int(os.getenv("MAX_BATCH_CHARS") or "3000")),
        scrape_headless=_parse_bool(os.getenv("SCRAPE_HEADLESS"), default=True),
        scrape_proxy_url=(os.getenv("SCRAPE_PROXY_URL") or "").strip() or None,
        scrape_humanize=_parse_bool(os.getenv("SCRAPE_HUMANIZE"), default=True),
        scrape_context_max_pages=max(1, int(os.getenv("SCRAPE_CONTEXT_MAX_PAGES") or "5")),
    )
