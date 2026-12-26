from __future__ import annotations

import pytest

from config import get_settings
from scrapers import (
    AccessBlockReason,
    UrlGuardError,
    detect_access_block,
    validate_scrape_url,
)

APPROVED = (
    "amazon.in",
    "www.amazon.in",
    "flipkart.com",
    "www.flipkart.com",
    "meesho.com",
    "www.meesho.com",
    "myntra.com",
    "www.myntra.com",
)


def test_settings_include_meesho_and_myntra_and_cap_50_reviews():
    settings = get_settings()
    assert settings.reviews_per_run <= 50
    for host in ("www.amazon.in", "www.flipkart.com", "www.meesho.com", "www.myntra.com"):
        assert host in settings.approved_scrape_hosts


def test_url_guard_allows_approved_hosts_and_blocks_unsafe_targets():
    assert (
        validate_scrape_url(
            "https://www.amazon.in/dp/B000TEST",
            approved_hosts=APPROVED,
            resolve_dns=False,
        )
        == "https://www.amazon.in/dp/B000TEST"
    )

    unsafe_urls = [
        None,
        "",
        "file:///etc/passwd",
        "ftp://www.amazon.in/reviews",
        "http://localhost:5000/api/health",
        "http://127.0.0.1:8000/internal/jobs/1/run",
        "http://192.168.1.10/admin",
        "http://10.0.0.5/secret",
        "https://evil-example.com/phish",
    ]
    for bad_url in unsafe_urls:
        with pytest.raises(UrlGuardError):
            validate_scrape_url(bad_url, approved_hosts=APPROVED, resolve_dns=False)


def test_access_detector_stops_on_captcha_login_forbidden_and_rate_limit():
    captcha = detect_access_block(
        status_code=200,
        final_url="https://www.amazon.in/errors/validateCaptcha",
        html="<html><body>Enter the characters you see below</body></html>",
    )
    assert captcha.blocked is True
    assert captcha.reason == AccessBlockReason.CAPTCHA_DETECTED

    login_redirect = detect_access_block(
        status_code=200,
        final_url="https://www.amazon.in/ap/signin?openid.return_to=...",
        html="<html><body>Sign in</body></html>",
    )
    assert login_redirect.blocked is True
    assert login_redirect.reason == AccessBlockReason.LOGIN_REQUIRED

    forbidden = detect_access_block(
        status_code=403,
        final_url="https://www.flipkart.com/reviews",
        html="<html><body>Access Denied</body></html>",
    )
    assert forbidden.blocked is True
    assert forbidden.reason == AccessBlockReason.ACCESS_DENIED

    rate_limited = detect_access_block(
        status_code=429,
        final_url="https://www.amazon.in/reviews",
        html="<html><body>Too Many Requests</body></html>",
        headers={"Retry-After": "60"},
    )
    assert rate_limited.blocked is True
    assert rate_limited.reason == AccessBlockReason.RATE_LIMITED
    assert rate_limited.retry_after_seconds == 60
