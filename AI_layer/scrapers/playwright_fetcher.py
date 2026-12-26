from __future__ import annotations

import json
import random
from dataclasses import dataclass
from typing import Any, Callable

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
from playwright.sync_api import sync_playwright

from .access_detector import detect_access_block
from .base_scraper import FetchedPage
from .url_guard import UrlGuardError, validate_redirect_url, validate_scrape_url

REVIEW_WAIT_SELECTOR = (
    '[data-hook="review"], [data-testid="review-card"], '
    '.review-card, .user-review-userReviewWrapper'
)

# Omit --disable-web-security to preserve Same-Origin Policy isolation across pages.
DEFAULT_LAUNCH_ARGS: tuple[str, ...] = (
    "--no-sandbox",
    "--disable-blink-features=AutomationControlled",
    "--disable-features=IsolateOrigins,site-per-process",
)


@dataclass(frozen=True)
class LocalePreset:
    locale: str
    timezone_id: str
    accept_language: str
    languages: tuple[str, ...]


@dataclass(frozen=True)
class UserAgentPreset:
    user_agent: str
    sec_ch_ua: str
    sec_ch_ua_platform: str = '"Windows"'
    sec_ch_ua_mobile: str = "?0"


@dataclass(frozen=True)
class BrowserProfile:
    user_agent: str
    viewport: dict[str, int]
    screen: dict[str, int]
    device_scale_factor: int
    locale: str
    timezone_id: str
    languages: tuple[str, ...]
    extra_http_headers: dict[str, str]


LOCALE_PRESETS: tuple[LocalePreset, ...] = (
    LocalePreset(
        locale="en-IN",
        timezone_id="Asia/Kolkata",
        accept_language="en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7",
        languages=("en-IN", "en-GB", "en"),
    ),
    LocalePreset(
        locale="en-GB",
        timezone_id="Europe/London",
        accept_language="en-GB,en-US;q=0.9,en;q=0.8",
        languages=("en-GB", "en"),
    ),
    LocalePreset(
        locale="en-US",
        timezone_id="America/New_York",
        accept_language="en-US,en;q=0.9",
        languages=("en-US", "en"),
    ),
)

USER_AGENT_PRESETS: tuple[UserAgentPreset, ...] = (
    UserAgentPreset(
        user_agent=(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36"
        ),
        sec_ch_ua='"Chromium";v="133", "Not;A=Brand";v="99"',
    ),
    UserAgentPreset(
        user_agent=(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"
        ),
        sec_ch_ua='"Chromium";v="134", "Not:A-Brand";v="24"',
    ),
    UserAgentPreset(
        user_agent=(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36"
        ),
        sec_ch_ua='"Chromium";v="135", "Not-A.Brand";v="8"',
    ),
)


def build_browser_profile(
    rng: random.Random | None = None,
    *,
    locale_presets: tuple[LocalePreset, ...] = LOCALE_PRESETS,
    user_agent_presets: tuple[UserAgentPreset, ...] = USER_AGENT_PRESETS,
) -> BrowserProfile:
    """Create a self-consistent randomized browser profile for a session context."""
    active_rng = rng or random.Random()
    locale_preset = active_rng.choice(locale_presets)
    ua_preset = active_rng.choice(user_agent_presets)
    viewport = {
        "width": active_rng.randint(1280, 1440),
        "height": active_rng.randint(820, 980),
    }
    screen = {"width": 1920, "height": 1080}
    extra_http_headers = {
        "accept-language": locale_preset.accept_language,
        "sec-ch-ua": ua_preset.sec_ch_ua,
        "sec-ch-ua-mobile": ua_preset.sec_ch_ua_mobile,
        "sec-ch-ua-platform": ua_preset.sec_ch_ua_platform,
    }
    return BrowserProfile(
        user_agent=ua_preset.user_agent,
        viewport=viewport,
        screen=screen,
        device_scale_factor=1,
        locale=locale_preset.locale,
        timezone_id=locale_preset.timezone_id,
        languages=locale_preset.languages,
        extra_http_headers=extra_http_headers,
    )


def build_stealth_init_script(profile: BrowserProfile) -> str:
    """Return an init script aligning common navigator/screen properties with the profile."""
    languages_json = json.dumps(list(profile.languages))
    avail_width = int(profile.screen["width"])
    avail_height = int(profile.screen["height"])
    return (
        "Object.defineProperty(navigator, 'webdriver', { get: () => undefined });\n"
        "Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });\n"
        f"Object.defineProperty(navigator, 'languages', {{ get: () => {languages_json} }});\n"
        "window.chrome = window.chrome || { runtime: {}, loadTimes: () => ({}) };\n"
        f"Object.defineProperty(screen, 'availWidth', {{ get: () => {avail_width} }});\n"
        f"Object.defineProperty(screen, 'availHeight', {{ get: () => {avail_height} }});\n"
    )


def _normalize_proxy(proxy: str | dict[str, str] | None) -> dict[str, str] | None:
    if proxy is None:
        return None
    if isinstance(proxy, str):
        cleaned = proxy.strip()
        return {"server": cleaned} if cleaned else None
    return dict(proxy)


def _humanize_page_interaction(
    page: Any,
    profile: BrowserProfile,
    *,
    rng: random.Random,
    wait_fn: Callable[[float], None],
) -> None:
    """Apply natural post-load pauses, gradual scrolling, and stepped mouse movement."""
    max_x = max(140, profile.viewport["width"] - 120)
    max_y = max(120, profile.viewport["height"] - 140)

    wait_fn(rng.uniform(1.8, 3.5))
    page.mouse.move(
        rng.randint(120, max_x),
        rng.randint(100, max_y),
        steps=rng.randint(5, 10),
    )

    page.evaluate(f"window.scrollBy(0, {rng.randint(320, 480)})")
    wait_fn(rng.uniform(0.8, 1.6))

    page.mouse.move(
        rng.randint(120, max_x),
        rng.randint(100, max_y),
        steps=rng.randint(4, 9),
    )
    page.evaluate(f"window.scrollBy(0, {rng.randint(500, 720)})")
    wait_fn(rng.uniform(1.2, 2.1))


def _scroll_for_infinite_cards(
    page: Any,
    *,
    card_selector: str,
    target_cards: int,
    max_scrolls: int,
    wait_fn: Callable[[float], None],
) -> None:
    """Scroll infinite-scroll review pages (e.g. Myntra /reviews/) until target cards load."""
    try:
        page.wait_for_selector(card_selector, timeout=5000)
    except PlaywrightTimeoutError:
        return

    current_count = page.locator(card_selector).count()
    scrolls = 0
    stale_scrolls = 0

    while current_count < target_cards and scrolls < max_scrolls and stale_scrolls < 2:
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        new_count = current_count
        for _ in range(4):
            wait_fn(0.6)
            new_count = page.locator(card_selector).count()
            if new_count > current_count:
                break

        if new_count > current_count:
            current_count = new_count
            stale_scrolls = 0
        else:
            stale_scrolls += 1
        scrolls += 1


class PlaywrightPageFetcher:
    """
    Isolated Chromium fetcher for permitted store URLs with randomized per-session
    browser profiles, gradual scroll pacing, context reuse/rotation, and strict
    URL + anti-bot guardrails. Never persists personal login sessions or attempts
    to bypass CAPTCHA/anti-bot gates.
    """

    def __init__(
        self,
        *,
        approved_hosts: tuple[str, ...],
        timeout_ms: int = 20000,
        headless: bool = True,
        launch_args: tuple[str, ...] = DEFAULT_LAUNCH_ARGS,
        proxy: str | dict[str, str] | None = None,
        humanize: bool = True,
        context_max_pages: int = 5,
        inter_page_delay_range: tuple[float, float] = (1.2, 2.8),
        rng: random.Random | None = None,
        sleep_fn: Callable[[float], None] | None = None,
        playwright_factory: Callable[[], Any] = sync_playwright,
    ):
        self.approved_hosts = approved_hosts
        self.timeout_ms = timeout_ms
        self.headless = headless
        self.launch_args = tuple(launch_args)
        self.proxy = _normalize_proxy(proxy)
        self.humanize = humanize
        self.context_max_pages = max(1, context_max_pages)
        self.inter_page_delay_range = inter_page_delay_range
        self._rng = rng or random.Random()
        self._sleep_fn = sleep_fn
        self._playwright_factory = playwright_factory

        self._playwright_cm: Any = None
        self._playwright: Any = None
        self._browser: Any = None
        self._context: Any = None
        self._profile: BrowserProfile | None = None
        self._pages_in_context = 0
        self._session_fetch_count = 0

    def __enter__(self) -> PlaywrightPageFetcher:
        if self._browser is None:
            self._playwright_cm = self._playwright_factory()
            self._playwright = self._playwright_cm.__enter__()
            self._browser = self._launch_browser(self._playwright)
            self._reset_context()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.close()

    def close(self) -> None:
        """Close the active context, browser, and Playwright instance if open."""
        try:
            if self._context is not None:
                self._context.close()
        finally:
            self._context = None
            self._profile = None
            self._pages_in_context = 0
            try:
                if self._browser is not None:
                    self._browser.close()
            finally:
                self._browser = None
                if self._playwright_cm is not None:
                    try:
                        self._playwright_cm.__exit__(None, None, None)
                    finally:
                        self._playwright_cm = None
                        self._playwright = None
                self._session_fetch_count = 0

    def _launch_browser(self, playwright: Any) -> Any:
        launch_kwargs: dict[str, Any] = {
            "headless": self.headless,
            "args": list(self.launch_args),
        }
        if self.proxy is not None:
            launch_kwargs["proxy"] = self.proxy
        return playwright.chromium.launch(**launch_kwargs)

    def _create_context(self, browser: Any, profile: BrowserProfile) -> Any:
        context_kwargs: dict[str, Any] = {
            "user_agent": profile.user_agent,
            "viewport": profile.viewport,
            "locale": profile.locale,
            "timezone_id": profile.timezone_id,
            "screen": profile.screen,
            "device_scale_factor": profile.device_scale_factor,
            "extra_http_headers": profile.extra_http_headers,
        }
        if self.proxy is not None:
            context_kwargs["proxy"] = self.proxy
        context = browser.new_context(**context_kwargs)
        context.add_init_script(build_stealth_init_script(profile))
        return context

    def _reset_context(self) -> None:
        if self._context is not None:
            self._context.close()
            self._context = None
        self._profile = build_browser_profile(self._rng)
        self._context = self._create_context(self._browser, self._profile)
        self._pages_in_context = 0

    def _make_wait_fn(self, page: Any) -> Callable[[float], None]:
        if self._sleep_fn is not None:
            return self._sleep_fn
        return lambda seconds: page.wait_for_timeout(max(0, int(seconds * 1000)))

    def _fetch_in_context(
        self,
        safe_url: str,
        context: Any,
        profile: BrowserProfile,
        *,
        infinite_scroll_selector: str | None = None,
        target_cards: int = 0,
        max_scrolls: int = 25,
    ) -> FetchedPage:
        page = context.new_page()
        wait_fn = self._make_wait_fn(page)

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
            if self.humanize and self._session_fetch_count > 0:
                low, high = self.inter_page_delay_range
                wait_fn(self._rng.uniform(low, high))

            try:
                response = page.goto(
                    safe_url,
                    wait_until="domcontentloaded",
                    timeout=self.timeout_ms,
                )
            except PlaywrightTimeoutError as exc:
                raise TimeoutError(
                    f"Timed out after {self.timeout_ms}ms waiting for page to load "
                    "(site may be slow or blocking automated requests)."
                ) from exc

            status_code = response.status if response is not None else None
            headers = dict(response.headers) if response is not None else {}
            final_url = page.url or safe_url
            validate_redirect_url(final_url, approved_hosts=self.approved_hosts)

            html = page.content()
            block_check = detect_access_block(
                status_code=status_code,
                final_url=final_url,
                html=html,
                headers=headers,
            )
            if not block_check.blocked:
                if infinite_scroll_selector and target_cards > 0:
                    _scroll_for_infinite_cards(
                        page,
                        card_selector=infinite_scroll_selector,
                        target_cards=target_cards,
                        max_scrolls=max_scrolls,
                        wait_fn=wait_fn,
                    )
                else:
                    if self.humanize:
                        _humanize_page_interaction(
                            page,
                            profile,
                            rng=self._rng,
                            wait_fn=wait_fn,
                        )
                    try:
                        page.wait_for_selector(REVIEW_WAIT_SELECTOR, timeout=3000)
                    except PlaywrightTimeoutError:
                        pass
                html = page.content()
        finally:
            page.close()

        return FetchedPage(
            url=safe_url,
            final_url=final_url,
            status_code=status_code,
            html=html,
            headers=headers,
        )

    def fetch(self, url: str) -> FetchedPage:
        return self._fetch_impl(url)

    def fetch_with_scroll(
        self,
        url: str,
        *,
        card_selector: str,
        target_cards: int,
        max_scrolls: int = 25,
    ) -> FetchedPage:
        """Fetch an infinite-scroll reviews page and scroll until `target_cards` load or list ends."""
        return self._fetch_impl(
            url,
            infinite_scroll_selector=card_selector,
            target_cards=target_cards,
            max_scrolls=max_scrolls,
        )

    def _fetch_impl(
        self,
        url: str,
        *,
        infinite_scroll_selector: str | None = None,
        target_cards: int = 0,
        max_scrolls: int = 25,
    ) -> FetchedPage:
        safe_url = validate_scrape_url(url, approved_hosts=self.approved_hosts)

        # Reuse the session browser/context when entered via `with PlaywrightPageFetcher(...)`.
        if self._browser is not None:
            if self._context is None or self._profile is None or self._pages_in_context >= self.context_max_pages:
                self._reset_context()
            assert self._context is not None and self._profile is not None
            try:
                return self._fetch_in_context(
                    safe_url,
                    self._context,
                    self._profile,
                    infinite_scroll_selector=infinite_scroll_selector,
                    target_cards=target_cards,
                    max_scrolls=max_scrolls,
                )
            finally:
                self._pages_in_context += 1
                self._session_fetch_count += 1

        # Standalone single-page fetch preserves backwards compatibility without leaking browsers.
        with self._playwright_factory() as playwright:
            browser = self._launch_browser(playwright)
            profile = build_browser_profile(self._rng)
            context = self._create_context(browser, profile)
            try:
                return self._fetch_in_context(
                    safe_url,
                    context,
                    profile,
                    infinite_scroll_selector=infinite_scroll_selector,
                    target_cards=target_cards,
                    max_scrolls=max_scrolls,
                )
            finally:
                context.close()
                browser.close()
