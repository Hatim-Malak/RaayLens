from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Protocol


class ScrapeStatus(str, Enum):
    COMPLETED = "completed"
    PARTIAL = "partial"
    RESTRICTED = "restricted"
    RATE_LIMITED = "rate_limited"
    NO_REVIEWS = "no_reviews"
    PARSE_ERROR = "parse_error"
    INVALID_URL = "invalid_url"


@dataclass(frozen=True)
class FetchedPage:
    url: str
    final_url: str
    status_code: int | None
    html: str
    headers: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class ParsedPageResult:
    reviews: list[dict[str, Any]]
    next_page_url: str | None
    explicitly_no_reviews: bool
    container_found: bool
    product_title: str | None = None


@dataclass(frozen=True)
class ScrapeRunResult:
    status: ScrapeStatus
    listing_id: str
    store: str
    collected_count: int
    pages_visited: int
    message: str
    retry_after_seconds: int | None = None
    save_summary: dict[str, Any] | None = None
    has_more_reviews: bool = False
    next_page_url: str | None = None


class PageFetcher(Protocol):
    def fetch(self, url: str) -> FetchedPage:
        """Fetch a single URL and return its rendered HTML and response metadata."""
        ...
