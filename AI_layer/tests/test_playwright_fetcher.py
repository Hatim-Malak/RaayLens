from __future__ import annotations

import random

import pytest

from scrapers import (
    DEFAULT_LAUNCH_ARGS,
    PlaywrightPageFetcher,
    UrlGuardError,
    build_browser_profile,
    build_stealth_init_script,
)

APPROVED = ("amazon.in", "www.amazon.in")


class _FakeMouse:
    def __init__(self) -> None:
        self.moves: list[tuple[int, int, int]] = []

    def move(self, x: int, y: int, *, steps: int = 1) -> None:
        self.moves.append((x, y, steps))


class _FakeResponse:
    def __init__(self, status: int = 200, headers: dict[str, str] | None = None) -> None:
        self.status = status
        self.headers = headers or {"content-type": "text/html"}


class _FakePage:
    def __init__(self, *, url: str, html: str, status: int = 200) -> None:
        self.url = url
        self._html = html
        self._status = status
        self.main_frame = object()
        self.mouse = _FakeMouse()
        self.evaluated: list[str] = []
        self.waited_ms: list[int] = []
        self.wait_selectors: list[tuple[str, int]] = []
        self.routes: list[str] = []
        self.closed = False

    def route(self, pattern: str, handler) -> None:
        self.routes.append(pattern)

    def goto(self, url: str, *, wait_until: str, timeout: int) -> _FakeResponse:
        self.url = url
        return _FakeResponse(status=self._status)

    def content(self) -> str:
        return self._html

    def evaluate(self, script: str) -> None:
        self.evaluated.append(script)

    def wait_for_timeout(self, ms: int) -> None:
        self.waited_ms.append(ms)

    def wait_for_selector(self, selector: str, *, timeout: int) -> None:
        self.wait_selectors.append((selector, timeout))

    def close(self) -> None:
        self.closed = True


class _FakeContext:
    def __init__(self, kwargs: dict, page_factory) -> None:
        self.kwargs = kwargs
        self._page_factory = page_factory
        self.init_scripts: list[str] = []
        self.pages: list[_FakePage] = []
        self.closed = False

    def add_init_script(self, script: str) -> None:
        self.init_scripts.append(script)

    def new_page(self) -> _FakePage:
        page = self._page_factory()
        self.pages.append(page)
        return page

    def close(self) -> None:
        self.closed = True


class _FakeBrowser:
    def __init__(self, launch_kwargs: dict, page_factory) -> None:
        self.launch_kwargs = launch_kwargs
        self._page_factory = page_factory
        self.contexts: list[_FakeContext] = []
        self.closed = False

    def new_context(self, **kwargs) -> _FakeContext:
        ctx = _FakeContext(kwargs, self._page_factory)
        self.contexts.append(ctx)
        return ctx

    def close(self) -> None:
        self.closed = True


class _FakePlaywright:
    def __init__(self, page_factory) -> None:
        self._page_factory = page_factory
        self.browsers: list[_FakeBrowser] = []

        class _Chromium:
            def __init__(inner_self) -> None:
                pass

            def launch(inner_self, **kwargs) -> _FakeBrowser:
                browser = _FakeBrowser(kwargs, self._page_factory)
                self.browsers.append(browser)
                return browser

        self.chromium = _Chromium()


class _FakePlaywrightCM:
    def __init__(self, page_factory) -> None:
        self.instance = _FakePlaywright(page_factory)
        self.exited = False

    def __enter__(self) -> _FakePlaywright:
        return self.instance

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.exited = True


def test_profile_and_init_script_stay_consistent():
    profile = build_browser_profile(random.Random(42))

    assert 1280 <= profile.viewport["width"] <= 1440
    assert 820 <= profile.viewport["height"] <= 980
    assert profile.screen == {"width": 1920, "height": 1080}
    assert profile.device_scale_factor == 1
    assert profile.extra_http_headers["accept-language"].startswith(profile.locale)
    assert profile.languages[0] == profile.locale
    assert '"Chromium";v="' in profile.extra_http_headers["sec-ch-ua"]
    assert "--disable-web-security" not in DEFAULT_LAUNCH_ARGS
    assert "--disable-blink-features=AutomationControlled" in DEFAULT_LAUNCH_ARGS

    script = build_stealth_init_script(profile)
    assert "navigator, 'webdriver'" in script
    assert "navigator, 'plugins'" in script
    assert "window.chrome" in script
    assert f'"{profile.locale}"' in script


def test_fetcher_applies_stealth_config_and_humanized_scroll_when_unblocked(monkeypatch):
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_scrape_url",
        lambda url, approved_hosts: url,
    )
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_redirect_url",
        lambda url, approved_hosts: url,
    )

    pages = [
        _FakePage(
            url="https://www.amazon.in/product-reviews/B001",
            html='<div data-hook="review">Great sound</div>',
        )
    ]
    cm = _FakePlaywrightCM(lambda: pages[0])
    waits: list[float] = []

    fetcher = PlaywrightPageFetcher(
        approved_hosts=APPROVED,
        proxy="http://user:pass@proxy.example:8080",
        rng=random.Random(7),
        sleep_fn=waits.append,
        playwright_factory=lambda: cm,
    )

    result = fetcher.fetch("https://www.amazon.in/product-reviews/B001")

    assert result.status_code == 200
    assert cm.exited is True
    browser = cm.instance.browsers[0]
    assert browser.closed is True
    assert browser.launch_kwargs["headless"] is True
    assert browser.launch_kwargs["args"] == list(DEFAULT_LAUNCH_ARGS)
    assert browser.launch_kwargs["proxy"] == {"server": "http://user:pass@proxy.example:8080"}

    context = browser.contexts[0]
    assert context.closed is True
    assert len(context.init_scripts) == 1
    assert context.kwargs["extra_http_headers"]["sec-ch-ua-platform"] == '"Windows"'

    page = pages[0]
    assert page.closed is True
    assert len(page.evaluated) == 2
    assert all("window.scrollBy(0," in expr for expr in page.evaluated)
    assert len(page.mouse.moves) == 2
    assert len(waits) == 3
    assert len(page.wait_selectors) == 1


def test_fetcher_skips_scroll_and_waits_when_blocked(monkeypatch):
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_scrape_url",
        lambda url, approved_hosts: url,
    )
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_redirect_url",
        lambda url, approved_hosts: url,
    )

    page = _FakePage(
        url="https://www.amazon.in/errors/validateCaptcha",
        html="<html><body>Enter the characters you see below</body></html>",
        status=200,
    )
    cm = _FakePlaywrightCM(lambda: page)
    waits: list[float] = []

    fetcher = PlaywrightPageFetcher(
        approved_hosts=APPROVED,
        rng=random.Random(1),
        sleep_fn=waits.append,
        playwright_factory=lambda: cm,
    )

    result = fetcher.fetch("https://www.amazon.in/product-reviews/B001")

    assert "Enter the characters you see below" in result.html
    assert page.evaluated == []
    assert page.mouse.moves == []
    assert page.wait_selectors == []
    assert waits == []


def test_fetcher_reuses_and_rotates_context_across_session_pages(monkeypatch):
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_scrape_url",
        lambda url, approved_hosts: url,
    )
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_redirect_url",
        lambda url, approved_hosts: url,
    )

    created_pages: list[_FakePage] = []

    def _make_page():
        idx = len(created_pages) + 1
        page = _FakePage(
            url=f"https://www.amazon.in/product-reviews/B001?page={idx}",
            html=f'<div data-hook="review">Page {idx}</div>',
        )
        created_pages.append(page)
        return page

    cm = _FakePlaywrightCM(_make_page)
    waits: list[float] = []

    with PlaywrightPageFetcher(
        approved_hosts=APPROVED,
        context_max_pages=2,
        rng=random.Random(99),
        sleep_fn=waits.append,
        playwright_factory=lambda: cm,
    ) as fetcher:
        fetcher.fetch("https://www.amazon.in/product-reviews/B001?page=1")
        fetcher.fetch("https://www.amazon.in/product-reviews/B001?page=2")
        fetcher.fetch("https://www.amazon.in/product-reviews/B001?page=3")

    browser = cm.instance.browsers[0]
    # 3 pages with context_max_pages=2 -> 2 contexts created; first closed before rotation.
    assert len(browser.contexts) == 2
    assert len(browser.contexts[0].pages) == 2
    assert browser.contexts[0].closed is True
    assert len(browser.contexts[1].pages) == 1
    assert browser.contexts[1].closed is True
    assert browser.closed is True
    assert cm.exited is True


def test_fetcher_rejects_unapproved_url_before_launching_browser():
    called = False

    def _fail_factory():
        nonlocal called
        called = True
        raise AssertionError("Playwright should not launch for blocked URLs")

    fetcher = PlaywrightPageFetcher(
        approved_hosts=APPROVED,
        playwright_factory=_fail_factory,
    )

    with pytest.raises(UrlGuardError):
        fetcher.fetch("https://evil-example.com/reviews")
    assert called is False


def test_fetch_with_scroll_loads_infinite_cards_until_target_or_stale(monkeypatch):
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_scrape_url",
        lambda url, approved_hosts: url,
    )
    monkeypatch.setattr(
        "scrapers.playwright_fetcher.validate_redirect_url",
        lambda url, approved_hosts: url,
    )

    class _Locator:
        def __init__(self, page) -> None:
            self._page = page

        def count(self) -> int:
            return self._page.card_count

    class _InfinitePage(_FakePage):
        def __init__(self) -> None:
            super().__init__(
                url="https://www.myntra.com/reviews/12027436",
                html='<div class="user-review-userReviewWrapper">Review 1</div>',
            )
            self.card_count = 12
            self.scroll_calls = 0

        def locator(self, selector: str) -> _Locator:
            return _Locator(self)

        def evaluate(self, script: str) -> None:
            super().evaluate(script)
            if "scrollHeight" in script:
                self.scroll_calls += 1
                self.card_count += 12

    inf_page = _InfinitePage()
    cm = _FakePlaywrightCM(lambda: inf_page)
    waits: list[float] = []

    fetcher = PlaywrightPageFetcher(
        approved_hosts=("myntra.com", "www.myntra.com"),
        sleep_fn=waits.append,
        playwright_factory=lambda: cm,
    )
    result = fetcher.fetch_with_scroll(
        "https://www.myntra.com/reviews/12027436",
        card_selector=".user-review-userReviewWrapper",
        target_cards=50,
        max_scrolls=10,
    )

    assert result.status_code == 200
    assert inf_page.card_count == 60
    assert inf_page.scroll_calls == 4

