from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse


class UrlGuardError(ValueError):
    """Raised when a target URL or redirect fails host or network safety checks."""


def _is_blocked_ip(ip_str: str) -> bool:
    ip_obj = ipaddress.ip_address(ip_str)
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def _check_hostname_ips(hostname: str) -> None:
    try:
        ipaddress.ip_address(hostname)
    except ValueError:
        pass
    else:
        if _is_blocked_ip(hostname):
            raise UrlGuardError(f"Blocked private or loopback IP address: {hostname}")
        return

    try:
        addr_info = socket.getaddrinfo(hostname, None, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise UrlGuardError(f"Could not resolve hostname '{hostname}': {exc}") from exc

    for entry in addr_info:
        resolved_ip = entry[4][0]
        if _is_blocked_ip(resolved_ip):
            raise UrlGuardError(
                f"Hostname '{hostname}' resolves to blocked internal IP '{resolved_ip}'."
            )


def validate_scrape_url(
    url: str | None,
    *,
    approved_hosts: tuple[str, ...],
    resolve_dns: bool = True,
) -> str:
    """
    Validate that a URL uses http/https, belongs to an approved store host,
    and does not target localhost or private/internal network addresses.
    """
    if not url or not isinstance(url, str):
        raise UrlGuardError("Listing URL is missing.")

    cleaned = url.strip()
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"}:
        raise UrlGuardError(f"Unsupported URL scheme '{parsed.scheme}': only http/https allowed.")

    hostname = (parsed.hostname or "").lower().strip(".")
    if not hostname:
        raise UrlGuardError("Listing URL is missing a valid hostname.")

    if hostname == "localhost" or hostname.endswith(".local"):
        raise UrlGuardError(f"Blocked local hostname '{hostname}'.")

    normalized_allowlist = {h.lower().strip(".") for h in approved_hosts}
    if hostname not in normalized_allowlist:
        raise UrlGuardError(
            f"Host '{hostname}' is not in approved scrape hosts ({', '.join(sorted(normalized_allowlist))})."
        )

    if resolve_dns:
        _check_hostname_ips(hostname)

    return cleaned


def validate_redirect_url(
    url: str,
    *,
    approved_hosts: tuple[str, ...],
    resolve_dns: bool = True,
) -> str:
    """Validate redirect targets using the same host and private-network rules."""
    return validate_scrape_url(url, approved_hosts=approved_hosts, resolve_dns=resolve_dns)
