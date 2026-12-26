from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from urllib.parse import urlparse


class AccessBlockReason(str, Enum):
    NONE = "none"
    LOGIN_REQUIRED = "login_required"
    CAPTCHA_DETECTED = "captcha_detected"
    ACCESS_DENIED = "access_denied"
    RATE_LIMITED = "rate_limited"


@dataclass(frozen=True)
class AccessCheckResult:
    blocked: bool
    reason: AccessBlockReason
    message: str
    retry_after_seconds: int | None = None


LOGIN_URL_PATHS = (
    "/ap/signin",
    "/signin",
    "/login",
    "/account/login",
    "/auth/login",
)

CAPTCHA_MARKERS = (
    "enter the characters you see below",
    "type the characters you see in this image",
    "sorry, we just need to make sure you're not a robot",
    "verify you are human",
    "robot check",
    "validatecaptcha",
    "g-recaptcha",
    "h-captcha",
    "cf-turnstile",
    "cf-browser-verification",
    "checking your browser",
    "attention required! | cloudflare",
    "just a moment...",
    "arkoselabs",
)

LOGIN_TEXT_MARKERS = (
    "sign in to continue",
    "sign-in required",
    "please sign in to view",
    "enter your email or mobile phone number",
    "login to view reviews",
)

ACCESS_DENIED_MARKERS = (
    "access denied",
    "access to this page has been denied",
    "request blocked",
    "automated access to amazon data",
    "you have been blocked",
)


def _parse_retry_after(headers: dict[str, str] | None) -> int | None:
    if not headers:
        return None
    for key, value in headers.items():
        if key.lower() == "retry-after":
            try:
                seconds = int(str(value).strip())
                return max(seconds, 0)
            except ValueError:
                return None
    return None


def detect_access_block(
    *,
    status_code: int | None,
    final_url: str,
    html: str,
    headers: dict[str, str] | None = None,
) -> AccessCheckResult:
    """
    Detect whether a site blocked scraping (CAPTCHA, login wall, HTTP 403/429).
    Never bypasses controls; callers must stop scraping immediately when blocked=True.
    """
    lowered_html = (html or "").lower()
    lowered_path = (urlparse(final_url).path or "").lower()

    if status_code == 429:
        retry_after = _parse_retry_after(headers)
        return AccessCheckResult(
            blocked=True,
            reason=AccessBlockReason.RATE_LIMITED,
            message="Rate limited by store (HTTP 429). Scraping stopped.",
            retry_after_seconds=retry_after,
        )

    if any(marker in lowered_html for marker in CAPTCHA_MARKERS):
        return AccessCheckResult(
            blocked=True,
            reason=AccessBlockReason.CAPTCHA_DETECTED,
            message="Access restricted: CAPTCHA or anti-bot challenge detected. Scraping stopped.",
        )

    if any(login_path in lowered_path for login_path in LOGIN_URL_PATHS) or any(
        marker in lowered_html for marker in LOGIN_TEXT_MARKERS
    ):
        return AccessCheckResult(
            blocked=True,
            reason=AccessBlockReason.LOGIN_REQUIRED,
            message="Access restricted: site requires login. Scraping stopped.",
        )

    if status_code in {401, 403} or any(marker in lowered_html for marker in ACCESS_DENIED_MARKERS):
        is_cdn_bot_block = "edgesuite.net" in lowered_html or "you don't have permission to access" in lowered_html
        detail = (
            " (CDN anti-bot protection blocked automated browser requests; an interactive browser may open normally.)"
            if is_cdn_bot_block
            else ""
        )
        return AccessCheckResult(
            blocked=True,
            reason=AccessBlockReason.ACCESS_DENIED,
            message=f"Access restricted: store denied access (HTTP {status_code or 'blocked'}). Scraping stopped.{detail}",
        )

    return AccessCheckResult(
        blocked=False,
        reason=AccessBlockReason.NONE,
        message="Access permitted.",
    )
