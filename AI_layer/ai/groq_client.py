from __future__ import annotations

import re
from typing import Protocol

from config import get_settings
from .prompt_builder import build_batch_messages
from .schemas import BatchAnalysisResponse

RETRY_AFTER_RE = re.compile(r"try again in\s+(?:(\d+)m)?\s*(\d+(?:\.\d+)?)s", re.IGNORECASE)


class GroqRateLimitError(RuntimeError):
    """Raised when Groq rejects a request due to RPM/TPM or daily token limits."""

    def __init__(
        self,
        message: str,
        *,
        retry_after_seconds: int | None = None,
        is_daily_quota: bool = False,
    ):
        super().__init__(message)
        self.retry_after_seconds = retry_after_seconds
        self.is_daily_quota = is_daily_quota


class BatchAnalyzerClient(Protocol):
    model_name: str

    def analyze_batch(self, batch_items: list[dict[str, str]]) -> BatchAnalysisResponse:
        """Send one compact batch of reviews and return structured labels."""
        ...


def _parse_rate_limit_details(error: Exception) -> tuple[int | None, bool]:
    msg = str(error)
    lower = msg.lower()
    is_daily = "tokens per day" in lower or "tpd" in lower or "daily" in lower

    retry_seconds: int | None = None
    response = getattr(error, "response", None)
    if response is not None and getattr(response, "headers", None):
        raw_retry = response.headers.get("retry-after") or response.headers.get("Retry-After")
        if raw_retry is not None:
            try:
                retry_seconds = max(1, int(float(raw_retry)))
            except ValueError:
                retry_seconds = None

    if retry_seconds is None:
        match = RETRY_AFTER_RE.search(msg)
        if match:
            mins = int(match.group(1) or 0)
            secs = int(float(match.group(2)))
            retry_seconds = max(1, mins * 60 + secs)

    return retry_seconds, is_daily


class LangChainGroqClient:
    """Thin wrapper over LangChain `ChatGroq` using structured JSON output."""

    def __init__(
        self,
        *,
        api_key: str | None = None,
        model_name: str | None = None,
    ):
        settings = get_settings()
        resolved_key = api_key or settings.groq_api_key
        if not resolved_key:
            raise ValueError("GROQ_API_KEY is not configured.")

        self.model_name = model_name or settings.groq_model

        from langchain_groq import ChatGroq

        llm = ChatGroq(
            api_key=resolved_key,
            model=self.model_name,
            temperature=0,
            max_retries=0,
        )
        self._structured_llm = llm.with_structured_output(BatchAnalysisResponse)

    def analyze_batch(self, batch_items: list[dict[str, str]]) -> BatchAnalysisResponse:
        messages = build_batch_messages(batch_items)
        try:
            response = self._structured_llm.invoke(messages)
        except Exception as exc:
            status_code = getattr(exc, "status_code", None)
            exc_name = type(exc).__name__.lower()
            if status_code == 429 or "ratelimit" in exc_name or "rate limit" in str(exc).lower():
                retry_seconds, is_daily = _parse_rate_limit_details(exc)
                raise GroqRateLimitError(
                    str(exc),
                    retry_after_seconds=retry_seconds,
                    is_daily_quota=is_daily,
                ) from exc
            raise

        if isinstance(response, BatchAnalysisResponse):
            return response
        return BatchAnalysisResponse.model_validate(response)
