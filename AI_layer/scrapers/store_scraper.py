from __future__ import annotations

from typing import Callable

from bson import ObjectId
from pymongo.database import Database

from config import get_settings
from normalizers import NormalizedReview, ReviewValidationError, normalize_review_record
from repositories import (
    find_listing_with_product,
    save_normalized_reviews,
    update_listing_collection_status,
)
from .access_detector import AccessBlockReason, detect_access_block
from .base_scraper import PageFetcher, ScrapeRunResult, ScrapeStatus
from .html_parser import parse_reviews_html
from .playwright_fetcher import PlaywrightPageFetcher
from .url_guard import UrlGuardError, validate_scrape_url


def _finalize_with_partial_or_failure(
    db: Database,
    *,
    listing_oid: ObjectId,
    store: str,
    collected: list[NormalizedReview],
    pages_visited: int,
    failure_status: ScrapeStatus,
    listing_access_status: str,
    message: str,
    retry_after_seconds: int | None = None,
    is_test_data: bool = False,
) -> ScrapeRunResult:
    if collected:
        summary = save_normalized_reviews(
            db,
            listing_oid,
            collected,
            is_test_data=is_test_data,
            access_status_on_success="partial",
        )
        return ScrapeRunResult(
            status=ScrapeStatus.PARTIAL,
            listing_id=str(listing_oid),
            store=store,
            collected_count=len(collected),
            pages_visited=pages_visited,
            message=f"{message} Saved partial sample of {len(collected)} review(s).",
            retry_after_seconds=retry_after_seconds,
            save_summary=summary.to_dict(),
        )

    update_listing_collection_status(
        db,
        listing_oid,
        access_status=listing_access_status,
        sample_size=None,
    )
    return ScrapeRunResult(
        status=failure_status,
        listing_id=str(listing_oid),
        store=store,
        collected_count=0,
        pages_visited=pages_visited,
        message=message,
        retry_after_seconds=retry_after_seconds,
        save_summary=None,
    )


def scrape_listing_reviews(
    db: Database,
    listing_id: str | ObjectId,
    *,
    fetcher: PageFetcher | None = None,
    max_reviews: int | None = None,
    max_pages: int | None = None,
    approved_hosts: tuple[str, ...] | None = None,
    resolve_dns: bool = True,
    is_test_data: bool = False,
    on_page_progress: Callable[[int, int, int, bool], None] | None = None,
) -> ScrapeRunResult:
    """
    Collect reviews from a permitted store listing URL:
    1. Validate URL against approved hosts and reject private/local network addresses.
    2. Stop immediately if the site blocks access (login, CAPTCHA, HTTP 403/429).
    3. Parse one review per HTML container, normalize, and upsert into MongoDB.
    """
    settings = get_settings()
    review_limit = max_reviews if max_reviews is not None else settings.max_reviews
    page_limit = max_pages if max_pages is not None else settings.max_scrape_pages
    hosts = approved_hosts if approved_hosts is not None else settings.approved_scrape_hosts

    _, listing_doc = find_listing_with_product(db, listing_id)
    listing_oid: ObjectId = listing_doc["_id"]
    store: str = listing_doc.get("store", "default")
    raw_url: str | None = listing_doc.get("url")

    try:
        current_url = validate_scrape_url(
            raw_url,
            approved_hosts=hosts,
            resolve_dns=resolve_dns,
        )
    except UrlGuardError as exc:
        update_listing_collection_status(
            db,
            listing_oid,
            access_status="error",
            sample_size=None,
        )
        return ScrapeRunResult(
            status=ScrapeStatus.INVALID_URL,
            listing_id=str(listing_oid),
            store=store,
            collected_count=0,
            pages_visited=0,
            message=str(exc),
        )

    active_fetcher = fetcher or PlaywrightPageFetcher(
        approved_hosts=hosts,
        timeout_ms=settings.scrape_timeout_ms,
    )

    collected: list[NormalizedReview] = []
    visited_urls: set[str] = set()
    pages_visited = 0

    while current_url and current_url not in visited_urls and pages_visited < page_limit:
        if len(collected) >= review_limit:
            break

        try:
            validate_scrape_url(current_url, approved_hosts=hosts, resolve_dns=resolve_dns)
        except UrlGuardError as exc:
            return _finalize_with_partial_or_failure(
                db,
                listing_oid=listing_oid,
                store=store,
                collected=collected,
                pages_visited=pages_visited,
                failure_status=ScrapeStatus.INVALID_URL,
                listing_access_status="error",
                message=f"Pagination target rejected: {exc}",
                is_test_data=is_test_data,
            )

        visited_urls.add(current_url)
        pages_visited += 1
        page = active_fetcher.fetch(current_url)

        access_check = detect_access_block(
            status_code=page.status_code,
            final_url=page.final_url,
            html=page.html,
            headers=page.headers,
        )
        if access_check.blocked:
            is_rate_limit = access_check.reason == AccessBlockReason.RATE_LIMITED
            return _finalize_with_partial_or_failure(
                db,
                listing_oid=listing_oid,
                store=store,
                collected=collected,
                pages_visited=pages_visited,
                failure_status=ScrapeStatus.RATE_LIMITED if is_rate_limit else ScrapeStatus.RESTRICTED,
                listing_access_status="restricted",
                message=access_check.message,
                retry_after_seconds=access_check.retry_after_seconds,
                is_test_data=is_test_data,
            )

        parsed = parse_reviews_html(page.html, store=store, base_url=page.final_url)

        if parsed.explicitly_no_reviews and pages_visited == 1:
            update_listing_collection_status(
                db,
                listing_oid,
                access_status="no_reviews",
                sample_size=0,
            )
            return ScrapeRunResult(
                status=ScrapeStatus.NO_REVIEWS,
                listing_id=str(listing_oid),
                store=store,
                collected_count=0,
                pages_visited=pages_visited,
                message="No reviews yet for this listing.",
            )

        if not parsed.container_found:
            return _finalize_with_partial_or_failure(
                db,
                listing_oid=listing_oid,
                store=store,
                collected=collected,
                pages_visited=pages_visited,
                failure_status=ScrapeStatus.PARSE_ERROR,
                listing_access_status="error",
                message="Could not read reviews from the page.",
                is_test_data=is_test_data,
            )

        for raw_review in parsed.reviews:
            if len(collected) >= review_limit:
                break
            try:
                normalized = normalize_review_record(
                    raw_review,
                    source="scraper",
                    require_external_id=False,
                    is_test_data=is_test_data,
                )
                collected.append(normalized)
            except ReviewValidationError:
                continue

        next_url = parsed.next_page_url or ""
        if on_page_progress is not None:
            will_continue = bool(next_url) and len(collected) < review_limit and pages_visited < page_limit
            on_page_progress(pages_visited, page_limit, len(collected), will_continue)

        current_url = next_url

    summary = save_normalized_reviews(
        db,
        listing_oid,
        collected,
        is_test_data=is_test_data,
        access_status_on_success="accessible",
    )

    return ScrapeRunResult(
        status=ScrapeStatus.COMPLETED,
        listing_id=str(listing_oid),
        store=store,
        collected_count=len(collected),
        pages_visited=pages_visited,
        message=f"Collected {len(collected)} review(s) across {pages_visited} page(s).",
        save_summary=summary.to_dict(),
    )
