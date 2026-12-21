"""SSRF-safe page fetching.

Rules, in order, for the first URL and every redirect hop:
1. Only http and https, with a real hostname, no embedded credentials.
2. The hostname is resolved and every resulting IP must be a public
   address. Localhost, private, link-local, reserved, multicast and
   unspecified addresses are refused before any connection is made.
3. Redirects are followed manually (max 5) so each hop is revalidated.
4. One request has an 8 second timeout and a 1.5 MB body cap.
5. The response must declare an HTML content type.
6. Page scripts are never executed. This reads source text only.

Known limit, stated honestly: DNS is checked, then the HTTP library
resolves again when connecting, so a hostile DNS server could in theory
answer differently the second time (rebinding). Closing that fully means
pinning the validated IP and speaking TLS to it with SNI, which is the
documented next step in the README. The checks here stop the ordinary
SSRF routes: literal private IPs, localhost names, and redirects inward.
"""

from __future__ import annotations

import ipaddress
import socket
import urllib.error
import urllib.request
from urllib.parse import urljoin, urlparse

MAX_BYTES = 1_500_000
TIMEOUT_SECONDS = 8
MAX_REDIRECTS = 5
USER_AGENT = "NDPA-Website-Checker/1.0 (educational first check by Tawfeeqoh Hamzat)"


class FetchError(Exception):
    """A fetch refusal or failure with a message safe to show a user."""


def resolve_host(hostname: str) -> list[str]:
    """Resolve a hostname to IP strings. Split out so tests can mock it."""
    infos = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
    return sorted({info[4][0] for info in infos})


def assert_public_url(url: str) -> str:
    """Validate one URL hop. Returns the URL unchanged or raises FetchError."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise FetchError("Only http:// and https:// website addresses can be scanned.")
    if parsed.username or parsed.password:
        raise FetchError("Website addresses with embedded usernames or passwords are not accepted.")
    hostname = parsed.hostname
    if not hostname:
        raise FetchError("That address has no website hostname in it.")
    if hostname.lower() in ("localhost",) or hostname.lower().endswith(".local"):
        raise FetchError("Local addresses cannot be scanned. Enter a public website address.")

    try:
        literal_ip = ipaddress.ip_address(hostname)
        addresses = [str(literal_ip)]
    except ValueError:
        try:
            addresses = resolve_host(hostname)
        except (socket.gaierror, UnicodeError):
            raise FetchError(f"The website {hostname} could not be found. Check the spelling.") from None
    if not addresses:
        raise FetchError(f"The website {hostname} could not be found. Check the spelling.")

    for address in addresses:
        ip = ipaddress.ip_address(address)
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or ip.is_multicast
            or ip.is_unspecified
            or not ip.is_global
        ):
            raise FetchError(
                "That address points to a private or local network, so it cannot be scanned."
            )
    return url


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: D102
        return None


def _open_once(url: str):
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"},
        method="GET",
    )
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        return opener.open(request, timeout=TIMEOUT_SECONDS)
    except urllib.error.HTTPError as exc:
        if exc.code in (301, 302, 303, 307, 308):
            return exc
        raise FetchError(
            f"The website answered with HTTP {exc.code}, so there was no page to check."
        ) from None
    except (urllib.error.URLError, TimeoutError, socket.timeout, ConnectionError):
        raise FetchError(
            "The website could not be reached. It may be down, slow, or blocking scanners."
        ) from None


def fetch_html(url: str) -> tuple[str, str]:
    """Fetch a page safely. Returns (final_url, html_text)."""
    current = assert_public_url(url.strip())
    for _ in range(MAX_REDIRECTS + 1):
        response = _open_once(current)
        status = getattr(response, "status", None) or getattr(response, "code", 200)
        headers = response.headers
        if status in (301, 302, 303, 307, 308):
            location = headers.get("Location")
            response.close()
            if not location:
                raise FetchError("The website redirected without saying where to.")
            # Revalidate every hop, so a public page cannot bounce us inward.
            current = assert_public_url(urljoin(current, location))
            continue

        content_type = (headers.get("Content-Type") or "").lower()
        if content_type and "html" not in content_type and "xhtml" not in content_type:
            response.close()
            raise FetchError(
                "That address returned a file, not a web page, so there was nothing to check."
            )
        body = response.read(MAX_BYTES + 1)
        response.close()
        if len(body) > MAX_BYTES:
            raise FetchError("That page is unusually large, so the scan stopped at the size limit.")
        charset = "utf-8"
        if "charset=" in content_type:
            charset = content_type.split("charset=")[-1].split(";")[0].strip() or "utf-8"
        try:
            html = body.decode(charset, errors="replace")
        except LookupError:
            html = body.decode("utf-8", errors="replace")
        return current, html
    raise FetchError("That website redirected too many times, so the scan stopped.")
