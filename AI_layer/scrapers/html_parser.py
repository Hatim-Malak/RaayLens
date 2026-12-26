from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup, Tag

from .base_scraper import ParsedPageResult

RATING_NUMBER_PATTERN = re.compile(r"([1-5](?:\.\d+)?)")
ISO_DATE_PATTERN = re.compile(r"\b(\d{4}-\d{2}-\d{2})\b")
TEXT_DATE_PATTERN = re.compile(r"\b(\d{1,2}\s+[A-Za-z]+\s+\d{4})\b")

NO_REVIEW_MARKERS = (
    "no reviews yet",
    "no customer reviews",
    "there are no customer reviews",
    "there are 0 reviews",
    "0 customer reviews",
    "be the first to review",
)


@dataclass(frozen=True)
class StoreSelectorProfile:
    card_selectors: tuple[str, ...]
    id_attr: str
    text_selectors: tuple[str, ...]
    rating_selectors: tuple[str, ...]
    date_selectors: tuple[str, ...]
    next_page_selectors: tuple[str, ...]


STORE_PROFILES: dict[str, StoreSelectorProfile] = {
    "amazon": StoreSelectorProfile(
        card_selectors=('[data-hook="review"]', ".review-card"),
        id_attr="id",
        text_selectors=(
            '[data-hook="reviewRichContentContainer"]',
            '[data-hook="review-body"]',
            '[data-hook="review-collapsed"]',
            '[data-hook="reviewText"]',
            ".review-text-content",
            ".review-text",
        ),
        rating_selectors=(
            '[data-hook="review-star-rating"]',
            '[data-hook="cmps-review-star-rating"]',
            ".review-rating",
            "[data-rating]",
        ),
        date_selectors=('[data-hook="review-date"]', ".review-date"),
        next_page_selectors=(
            "#cm_cr-pagination_bar li.a-last a",
            '#cm_cr-pagination_bar a[rel="next"]',
            'a[rel="next"]',
        ),
    ),
    "flipkart": StoreSelectorProfile(
        card_selectors=('[data-testid="review-card"]', ".review-card", "div.col.EPCmJX"),
        id_attr="data-review-id",
        text_selectors=('[data-testid="review-text"]', ".review-text", "div.ZmyHeo"),
        rating_selectors=('[data-testid="review-rating"]', ".review-rating", "div.XQDdHH"),
        date_selectors=('[data-testid="review-date"]', ".review-date"),
        next_page_selectors=('a[rel="next"]', "a._9QVEpD"),
    ),
    "meesho": StoreSelectorProfile(
        card_selectors=('[data-testid="review-card"]', ".review-card", '[class*="ReviewCard"]'),
        id_attr="data-review-id",
        text_selectors=('[data-testid="review-text"]', ".review-text", '[class*="ReviewText"]', "p"),
        rating_selectors=('[data-testid="review-rating"]', ".review-rating", '[class*="Rating"]'),
        date_selectors=('[data-testid="review-date"]', ".review-date", "time"),
        next_page_selectors=('a[rel="next"]', "a.next-page"),
    ),
    "myntra": StoreSelectorProfile(
        card_selectors=(".user-review-userReviewWrapper", '[data-testid="review-card"]', ".review-card"),
        id_attr="data-review-id",
        text_selectors=(".user-review-reviewTextWrapper", '[data-testid="review-text"]', ".review-text"),
        rating_selectors=(".user-review-starRating", '[data-testid="review-rating"]', ".review-rating"),
        date_selectors=(
            ".user-review-left span:last-child",
            ".user-review-left",
            '[data-testid="review-date"]',
            ".review-date",
        ),
        next_page_selectors=(
            "a.detailed-reviews-allReviews",
            'a[href*="/reviews/"]',
            'a[rel="next"]',
            "li.pagination-next a",
        ),
    ),
    "default": StoreSelectorProfile(
        card_selectors=('[data-hook="review"]', '[data-testid="review-card"]', ".review-card"),
        id_attr="data-review-id",
        text_selectors=(
            '[data-hook="reviewRichContentContainer"]',
            '[data-hook="review-body"]',
            '[data-testid="review-text"]',
            ".review-text",
        ),
        rating_selectors=('[data-hook="review-star-rating"]', '[data-testid="review-rating"]', ".review-rating"),
        date_selectors=('[data-hook="review-date"]', '[data-testid="review-date"]', ".review-date"),
        next_page_selectors=('a[rel="next"]', "a.next-page", "li.a-last a"),
    ),
}


def _select_first_tag(container: Tag | BeautifulSoup, selectors: tuple[str, ...]) -> Tag | None:
    for selector in selectors:
        found = container.select_one(selector)
        if found is not None:
            return found
    return None


def _select_all_cards(soup: BeautifulSoup, selectors: tuple[str, ...]) -> list[Tag]:
    for selector in selectors:
        cards = soup.select(selector)
        if cards:
            return cards
    return []


def _extract_rating(card: Tag, selectors: tuple[str, ...]) -> float | None:
    tag = _select_first_tag(card, selectors)
    if tag is None:
        return None

    attr_val = tag.get("data-rating")
    raw_text = str(attr_val) if attr_val is not None else tag.get_text(" ", strip=True)
    match = RATING_NUMBER_PATTERN.search(raw_text)
    if not match:
        return None
    return float(match.group(1))


def _extract_date_iso(card: Tag, selectors: tuple[str, ...]) -> str | None:
    tag = _select_first_tag(card, selectors)
    if tag is None:
        return None

    raw_text = str(tag.get("datetime") or tag.get_text(" ", strip=True)).strip()
    if not raw_text:
        return None

    iso_match = ISO_DATE_PATTERN.search(raw_text)
    if iso_match:
        return iso_match.group(1)

    normalized_text = re.sub(r"\bsept\b", "Sep", raw_text, flags=re.IGNORECASE)
    text_match = TEXT_DATE_PATTERN.search(normalized_text)
    if text_match:
        date_str = text_match.group(1)
        for fmt in ("%d %B %Y", "%d %b %Y"):
            try:
                return datetime.strptime(date_str, fmt).strftime("%Y-%m-%d")
            except ValueError:
                continue
    return None


def _extract_review_id(card: Tag, id_attr: str) -> str | None:
    for attr in (id_attr, "data-review-id", "id"):
        val = card.get(attr)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return None


def _extract_next_page_url(
    soup: BeautifulSoup,
    selectors: tuple[str, ...],
    base_url: str,
) -> str | None:
    """Return the first real http/https pagination URL, ignoring javascript:/# links."""
    for selector in selectors:
        for tag in soup.select(selector):
            raw_href = tag.get("href")
            if not isinstance(raw_href, str):
                continue
            href = raw_href.strip()
            if not href or href.startswith("#"):
                continue
            lowered = href.lower()
            if lowered.startswith(("javascript:", "mailto:", "tel:")):
                continue
            resolved = urljoin(base_url, href)
            if urlparse(resolved).scheme in {"http", "https"}:
                return resolved
    return None


def _extract_product_title(soup: BeautifulSoup) -> str | None:
    pdp_title_tag = soup.select_one(".pdp-title")
    pdp_name_tag = soup.select_one(".pdp-name")
    if pdp_title_tag is not None and pdp_name_tag is not None:
        brand = " ".join(pdp_title_tag.get_text(" ", strip=True).split())
        name = " ".join(pdp_name_tag.get_text(" ", strip=True).split())
        combined = name if name.lower().startswith(brand.lower()) else f"{brand} {name}".strip()
        if combined and len(combined) >= 3:
            return combined[:120]

    for selector in (
        "#productTitle",
        "h1.VU-ZEz",
        "span.VU-ZEz",
        "span.B_NuCI",
        "h1.pdp-name",
        "h1.pdp-title",
        '[data-testid="pdp-title"]',
        "h1",
    ):
        tag = soup.select_one(selector)
        if tag is not None:
            text = " ".join(tag.get_text(" ", strip=True).split())
            if text and len(text) >= 3:
                return text[:120]
    if soup.title and soup.title.string:
        raw_title = re.sub(r"^reviews?\s*[-:|]\s*", "", soup.title.string.strip(), flags=re.IGNORECASE)
        cleaned = re.split(
            r"\s*[:|\-]\s*(?:Amazon\.in|Flipkart\.com|Meesho|Myntra)",
            raw_title,
            maxsplit=1,
            flags=re.IGNORECASE,
        )[0].strip()
        if cleaned and len(cleaned) >= 3:
            return cleaned[:120]
    return None


def parse_reviews_html(
    html: str,
    *,
    store: str,
    base_url: str,
) -> ParsedPageResult:
    """
    Parse one rendered HTML page into raw review dicts (one review per container).
    Fields are strictly scoped to each review card so text, rating, date, and ID never mix.
    """
    soup = BeautifulSoup(html or "", "html.parser")
    profile = STORE_PROFILES.get(store.strip().lower(), STORE_PROFILES["default"])
    product_title = _extract_product_title(soup)

    cards = _select_all_cards(soup, profile.card_selectors)
    if not cards:
        page_text = soup.get_text(" ", strip=True).lower()
        explicitly_no_reviews = any(marker in page_text for marker in NO_REVIEW_MARKERS)
        return ParsedPageResult(
            reviews=[],
            next_page_url=None,
            explicitly_no_reviews=explicitly_no_reviews,
            container_found=False,
            product_title=product_title,
        )

    reviews: list[dict[str, Any]] = []
    store_key = store.strip().lower()
    for card in cards:
        text_tag = _select_first_tag(card, profile.text_selectors)
        text = text_tag.get_text(" ", strip=True) if text_tag is not None else ""
        if not text:
            continue

        rating = _extract_rating(card, profile.rating_selectors)
        review_date = _extract_date_iso(card, profile.date_selectors)
        ext_id = _extract_review_id(card, profile.id_attr)

        if ext_id is None and store_key == "myntra":
            author_tag = card.select_one(".user-review-left span")
            author = author_tag.get_text(" ", strip=True) if author_tag is not None else ""
            raw_key = f"{author}|{review_date or ''}|{rating or ''}|{text}"
            ext_id = f"myntra-{hashlib.sha256(raw_key.encode('utf-8')).hexdigest()[:16]}"

        reviews.append(
            {
                "externalReviewId": ext_id,
                "text": text,
                "rating": rating,
                "reviewDate": review_date,
            }
        )

    if not reviews:
        page_text = soup.get_text(" ", strip=True).lower()
        explicitly_no_reviews = any(marker in page_text for marker in NO_REVIEW_MARKERS)
        return ParsedPageResult(
            reviews=[],
            next_page_url=None,
            explicitly_no_reviews=explicitly_no_reviews,
            container_found=False,
            product_title=product_title,
        )

    next_page_url = _extract_next_page_url(soup, profile.next_page_selectors, base_url)

    return ParsedPageResult(
        reviews=reviews,
        next_page_url=next_page_url,
        explicitly_no_reviews=False,
        container_found=True,
        product_title=product_title,
    )
