from __future__ import annotations

from pathlib import Path

from database import COLLECTION_REVIEWS
from repositories import create_product_with_listing, find_listing_with_product
from scrapers import FetchedPage, ScrapeStatus, scrape_listing_reviews

FIXTURE_HTML = (
    Path(__file__).resolve().parent / "fixtures" / "sample_reviews.html"
).read_text(encoding="utf-8")

APPROVED = ("amazon.in", "www.amazon.in", "flipkart.com", "www.flipkart.com")


class StubFetcher:
    def __init__(self, pages_by_url: dict[str, FetchedPage]):
        self.pages_by_url = pages_by_url
        self.calls: list[str] = []

    def fetch(self, url: str) -> FetchedPage:
        self.calls.append(url)
        return self.pages_by_url[url]


def test_scrape_saved_fixture_twice_without_duplicates(in_memory_db):
    url = "https://www.amazon.in/product-reviews/B000TEST"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Matte Black",
        store="amazon",
        url=url,
    )

    fetcher = StubFetcher({url: FetchedPage(url=url, final_url=url, status_code=200, html=FIXTURE_HTML)})
    progress_events = []

    run1 = scrape_listing_reviews(
        in_memory_db,
        str(listing_oid),
        fetcher=fetcher,
        approved_hosts=APPROVED,
        resolve_dns=False,
        is_test_data=True,
        on_page_progress=lambda page, max_p, cnt, cont: progress_events.append((page, max_p, cnt, cont)),
    )
    assert run1.status == ScrapeStatus.COMPLETED
    assert run1.collected_count == 5
    assert progress_events == [(1, 10, 5, False)]
    assert run1.save_summary is not None
    assert run1.save_summary["inserted_count"] == 5
    assert in_memory_db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 5

    # Second scrape of the same page: skips already-saved IDs, zero duplicates
    run2 = scrape_listing_reviews(
        in_memory_db,
        str(listing_oid),
        fetcher=fetcher,
        approved_hosts=APPROVED,
        resolve_dns=False,
        is_test_data=True,
    )
    assert run2.status == ScrapeStatus.COMPLETED
    assert run2.collected_count == 0
    assert run2.save_summary is not None
    assert run2.save_summary["inserted_count"] == 0
    assert in_memory_db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 5

    r03 = in_memory_db[COLLECTION_REVIEWS].find_one({"listingId": listing_oid, "externalReviewId": "R03"})
    assert r03 is not None
    assert r03["text"] == "आवाज़ बहुत अच्छी है।"
    assert r03["rating"] == 5


def test_blocked_site_stops_immediately_and_does_not_scrape(in_memory_db):
    url = "https://www.amazon.in/product-reviews/B000BLOCKED"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Matte Black",
        store="amazon",
        url=url,
    )

    captcha_html = "<html><body><h4>Enter the characters you see below</h4></body></html>"
    fetcher = StubFetcher({url: FetchedPage(url=url, final_url=url, status_code=200, html=captcha_html)})

    result = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert result.status == ScrapeStatus.RESTRICTED
    assert result.collected_count == 0
    assert "captcha" in result.message.lower()
    assert len(fetcher.calls) == 1
    assert in_memory_db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 0

    _, listing = find_listing_with_product(in_memory_db, listing_oid)
    assert listing["accessStatus"] == "restricted"


def test_partial_collection_when_second_page_is_blocked(in_memory_db):
    page1_url = "https://www.amazon.in/product-reviews/B000PARTIAL?page=1"
    page2_url = "https://www.amazon.in/product-reviews/B000PARTIAL?page=2"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Matte Black",
        store="amazon",
        url=page1_url,
    )

    page1_html = """
    <html><body>
      <div id="R10" data-hook="review">
        <span data-hook="review-star-rating">4.0 out of 5 stars</span>
        <span data-hook="review-date">2026-12-01</span>
        <span data-hook="review-body">Clear audio.</span>
      </div>
      <ul id="cm_cr-pagination_bar">
        <li class="a-last"><a href="/product-reviews/B000PARTIAL?page=2">Next</a></li>
      </ul>
    </body></html>
    """
    page2_html = "<html><body>Sign in to continue</body></html>"

    fetcher = StubFetcher(
        {
            page1_url: FetchedPage(url=page1_url, final_url=page1_url, status_code=200, html=page1_html),
            page2_url: FetchedPage(url=page2_url, final_url=page2_url, status_code=200, html=page2_html),
        }
    )

    result = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert result.status == ScrapeStatus.PARTIAL
    assert result.collected_count == 1
    assert in_memory_db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 1


def test_no_reviews_and_changed_page_layout_states(in_memory_db):
    no_rev_url = "https://www.flipkart.com/product/p/itm-empty"
    _, no_rev_listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="White",
        store="flipkart",
        url=no_rev_url,
    )
    fetcher_empty = StubFetcher(
        {
            no_rev_url: FetchedPage(
                url=no_rev_url,
                final_url=no_rev_url,
                status_code=200,
                html="<html><body>No reviews yet for this item.</body></html>",
            )
        }
    )
    empty_res = scrape_listing_reviews(
        in_memory_db,
        no_rev_listing_oid,
        fetcher=fetcher_empty,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert empty_res.status == ScrapeStatus.NO_REVIEWS
    _, listing_empty = find_listing_with_product(in_memory_db, no_rev_listing_oid)
    assert listing_empty["accessStatus"] == "no_reviews"

    # Changed page layout -> PARSE_ERROR and preserves previous sample size
    changed_url = "https://www.amazon.in/product-reviews/B000CHANGED"
    _, changed_listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Blue",
        store="amazon",
        url=changed_url,
    )
    first_good = StubFetcher(
        {changed_url: FetchedPage(url=changed_url, final_url=changed_url, status_code=200, html=FIXTURE_HTML)}
    )
    scrape_listing_reviews(
        in_memory_db,
        changed_listing_oid,
        fetcher=first_good,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )

    broken_layout = StubFetcher(
        {
            changed_url: FetchedPage(
                url=changed_url,
                final_url=changed_url,
                status_code=200,
                html="<html><body><div class='new-layout'>Unexpected DOM</div></body></html>",
            )
        }
    )
    err_res = scrape_listing_reviews(
        in_memory_db,
        changed_listing_oid,
        fetcher=broken_layout,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert err_res.status == ScrapeStatus.PARSE_ERROR
    _, listing_changed = find_listing_with_product(in_memory_db, changed_listing_oid)
    assert listing_changed["accessStatus"] == "error"
    assert listing_changed["lastSampleSize"] == 5


def test_javascript_and_hash_pagination_links_are_ignored(in_memory_db):
    url = "https://www.amazon.in/dp/B000JSNEXT"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="boAt Headphones",
        model="B000JSNEXT",
        variant="Default",
        store="amazon",
        url=url,
    )
    html = """
    <html><body>
      <div id="R01" data-hook="review">
        <span data-hook="review-star-rating">4.0 out of 5 stars</span>
        <span data-hook="review-date">2026-12-01</span>
        <span data-hook="review-body">Clear sound and comfortable fit.</span>
      </div>
      <ul id="cm_cr-pagination_bar">
        <li class="a-last"><a href="javascript:void(0)">Next</a></li>
      </ul>
      <a rel="next" href="#top">Back to top</a>
    </body></html>
    """
    fetcher = StubFetcher({url: FetchedPage(url=url, final_url=url, status_code=200, html=html)})
    result = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert result.status == ScrapeStatus.COMPLETED
    assert result.collected_count == 1
    assert len(fetcher.calls) == 1


def test_empty_review_cards_with_no_text_do_not_report_completed(in_memory_db):
    url = "https://www.amazon.in/dp/B000EMPTYCARDS"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="boAt Headphones",
        model="B000EMPTYCARDS",
        variant="Default",
        store="amazon",
        url=url,
    )
    html = """
    <html><body>
      <div id="R_EMPTY" data-hook="review">
        <span data-hook="review-star-rating">4.0 out of 5 stars</span>
      </div>
    </body></html>
    """
    fetcher = StubFetcher({url: FetchedPage(url=url, final_url=url, status_code=200, html=html)})
    result = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert result.status == ScrapeStatus.PARSE_ERROR
    assert result.collected_count == 0


def test_amazon_dp_review_rich_content_container_excludes_ui_noise(in_memory_db):
    url = "https://www.amazon.in/dp/B0HKMXV1HX"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="boAt Headphones",
        model="B0HKMXV1HX",
        variant="Default",
        store="amazon",
        url=url,
    )
    html = """
    <html><body>
      <div id="R2K9SXO4JJQW2S" data-hook="review">
        <i data-hook="review-star-rating"><span class="a-icon-alt">5 out of 5 stars</span></i>
        <span data-hook="review-date">Reviewed in India on 21 December 2026</span>
        <div data-hook="reviewText">
          <div class="a-teaser-describedby-collapsed a-hidden">Brief content visible, double tap to read full content.</div>
          <div data-hook="reviewRichContentContainer"><p><span>Excellent product. Battery backup is good.</span></p></div>
          <div data-hook="reviewExpandButtonContainer"><span>Read more</span></div>
        </div>
      </div>
    </body></html>
    """
    fetcher = StubFetcher({url: FetchedPage(url=url, final_url=url, status_code=200, html=html)})
    result = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert result.status == ScrapeStatus.COMPLETED
    assert result.collected_count == 1
    saved = in_memory_db[COLLECTION_REVIEWS].find_one({"externalReviewId": "R2K9SXO4JJQW2S"})
    assert saved is not None
    assert saved["text"] == "Excellent product. Battery backup is good."
    assert saved["rating"] == 5


def test_batched_scraping_resumes_next_batch_without_re_scraping_old_reviews(in_memory_db):
    p1 = "https://www.amazon.in/dp/B000BATCH?page=1"
    p2 = "https://www.amazon.in/dp/B000BATCH?page=2"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="boAt Headphones",
        model="B000BATCH",
        variant="Default",
        store="amazon",
        url=p1,
    )
    html1 = """
    <html><body>
      <div id="R1" data-hook="review"><span data-hook="reviewRichContentContainer">Review one.</span></div>
      <div id="R2" data-hook="review"><span data-hook="reviewRichContentContainer">Review two.</span></div>
      <div id="R3" data-hook="review"><span data-hook="reviewRichContentContainer">Review three.</span></div>
      <ul id="cm_cr-pagination_bar"><li class="a-last"><a href="/dp/B000BATCH?page=2">Next</a></li></ul>
    </body></html>
    """
    html2 = """
    <html><body>
      <div id="R4" data-hook="review"><span data-hook="reviewRichContentContainer">Review four.</span></div>
      <div id="R5" data-hook="review"><span data-hook="reviewRichContentContainer">Review five.</span></div>
    </body></html>
    """
    fetcher = StubFetcher(
        {
            p1: FetchedPage(url=p1, final_url=p1, status_code=200, html=html1),
            p2: FetchedPage(url=p2, final_url=p2, status_code=200, html=html2),
        }
    )

    run1 = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        max_reviews=3,
        mode="next",
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert run1.collected_count == 3
    assert run1.has_more_reviews is True
    assert run1.next_page_url == p2
    assert in_memory_db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 3

    run2 = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        max_reviews=3,
        mode="next",
        approved_hosts=APPROVED,
        resolve_dns=False,
    )
    assert run2.collected_count == 2
    assert run2.has_more_reviews is False
    assert in_memory_db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 5


def test_myntra_pdp_resolves_to_all_reviews_and_deduplicates_without_dom_ids(in_memory_db):
    myntra_hosts = ("myntra.com", "www.myntra.com")
    pdp_url = "https://www.myntra.com/tshirts/levis/levis-men-pure-cotton-tshirt/12027436/buy"
    reviews_url = "https://www.myntra.com/reviews/12027436"
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="Levis Men Pure Cotton Tshirt",
        model="12027436",
        variant="Default",
        store="myntra",
        url=pdp_url,
    )

    myntra_reviews_html = """
    <html>
      <head><title>Review - Levis Men Soft Pure Cotton Round Neck Half Sleeve Tshirt</title></head>
      <body>
        <h1 class="pdp-title">Levis</h1>
        <p class="pdp-name">Men Soft Pure Cotton Tshirt</p>
        <div class="user-review-userReviewWrapper">
          <span class="user-review-starRating">5</span>
          <div class="user-review-reviewTextWrapper">Super soft fabric and comfortable fit.</div>
          <div class="user-review-left"><span>Moh Eajaz</span><span>27 Sept 2026</span></div>
        </div>
        <div class="user-review-userReviewWrapper">
          <span class="user-review-starRating">2</span>
          <div class="user-review-reviewTextWrapper">Color faded slightly after first wash.</div>
          <div class="user-review-left"><span>Aman Verma</span><span>15 Aug 2026</span></div>
        </div>
      </body>
    </html>
    """
    fetcher = StubFetcher(
        {
            reviews_url: FetchedPage(
                url=reviews_url,
                final_url=reviews_url,
                status_code=200,
                html=myntra_reviews_html,
            )
        }
    )

    run1 = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        approved_hosts=myntra_hosts,
        resolve_dns=False,
    )
    assert fetcher.calls == [reviews_url]
    assert run1.status == ScrapeStatus.COMPLETED
    assert run1.collected_count == 2

    saved_docs = list(in_memory_db[COLLECTION_REVIEWS].find({"listingId": listing_oid}))
    assert len(saved_docs) == 2
    assert all(str(doc["externalReviewId"]).startswith("myntra-") for doc in saved_docs)
    assert any(
        doc["reviewDate"].strftime("%Y-%m-%d") == "2026-09-27"
        for doc in saved_docs
        if doc["reviewDate"] is not None
    )

    # Second run against the same Myntra cards must skip already-saved synthetic IDs
    run2 = scrape_listing_reviews(
        in_memory_db,
        listing_oid,
        fetcher=fetcher,
        approved_hosts=myntra_hosts,
        resolve_dns=False,
    )
    assert run2.collected_count == 0
    assert in_memory_db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 2





