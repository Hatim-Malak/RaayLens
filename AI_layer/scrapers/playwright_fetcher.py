from __future__ import annotations

from playwright.sync_api import sync_playwright

from .base_scraper import FetchedPage
from .url_guard import UrlGuardError, validate_redirect_url, validate_scrape_url


class PlaywrightPageFetcher:
    """
    Isolated Chromium fetcher for permitted store URLs.
    Validates the target URL and every main-frame navigation/redirect against approved hosts,
    and never persists personal login sessions or attempts to bypass anti-bot gates.
    """

    def __init__(
        self,
        *,
        approved_hosts: tuple[str, ...],
        timeout_ms: int = 20000,
    ):
        self.approved_hosts = approved_hosts
        self.timeout_ms = timeout_ms

    def fetch(self, url: str) -> FetchedPage:
        safe_url = validate_scrape_url(url, approved_hosts=self.approved_hosts)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context()
            page = context.new_page()

            def _guard_navigation(route, request):
                if request.is_navigation_request() and request.frame == page.main_frame:
                    try:
                        validate_redirect_url(
                            request.url,
                            approved_hosts=self.approved_hosts,
                        )
                    except UrlGuardError:
                        route.abort("blockedbyclient")
                        return
                route.continue_()

            page.route("**/*", _guard_navigation)
            try:
                response = page.goto(
                    safe_url,
                    wait_until="domcontentloaded",
                    timeout=self.timeout_ms,
                )
                status_code = response.status if response is not None else None
                headers = dict(response.headers) if response is not None else {}
                final_url = page.url or safe_url
                validate_redirect_url(final_url, approved_hosts=self.approved_hosts)
                html = page.content()
            finally:
                context.close()
                browser.close()

        return FetchedPage(
            url=safe_url,
            final_url=final_url,
            status_code=status_code,
            html=html,
            headers=headers,
        )
