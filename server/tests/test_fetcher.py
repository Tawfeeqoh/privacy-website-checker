import pytest

from app import fetcher
from app.fetcher import FetchError, assert_public_url, fetch_html


@pytest.mark.parametrize(
    "url",
    [
        "ftp://example.com/page",
        "file:///etc/passwd",
        "https://localhost/admin",
        "https://sub.localhost/admin",
        "https://printer.local/",
        "http://127.0.0.1/admin",
        "http://10.0.0.5/",
        "http://172.16.0.9/",
        "http://192.168.1.1/router",
        "http://169.254.169.254/latest/meta-data/",
        "http://[::1]/",
        "https://user:pass@example.com/",
        "not-a-url",
    ],
)
def test_private_and_odd_urls_are_refused(url):
    with pytest.raises(FetchError):
        assert_public_url(url)


def test_hostname_resolving_to_private_ip_is_refused(monkeypatch):
    monkeypatch.setattr(fetcher, "resolve_host", lambda host: ["93.184.216.34", "10.1.2.3"])
    with pytest.raises(FetchError):
        assert_public_url("https://sneaky.example/")


def test_public_hostname_is_allowed(monkeypatch):
    monkeypatch.setattr(fetcher, "resolve_host", lambda host: ["93.184.216.34"])
    assert assert_public_url("https://example.com/") == "https://example.com/"


def test_unresolvable_hostname_gets_a_plain_message(monkeypatch):
    def boom(host):
        raise fetcher.socket.gaierror("nope")

    monkeypatch.setattr(fetcher, "resolve_host", boom)
    with pytest.raises(FetchError, match="could not be found"):
        assert_public_url("https://missing.example/")


class FakeResponse:
    def __init__(self, status=200, headers=None, body=b"<html><body>hi</body></html>"):
        self.status = status
        self.headers = headers or {"Content-Type": "text/html; charset=utf-8"}
        self._body = body

    def read(self, amount=-1):
        return self._body[:amount] if amount and amount > 0 else self._body

    def close(self):
        pass


def test_redirect_to_private_host_is_blocked(monkeypatch):
    monkeypatch.setattr(fetcher, "resolve_host", lambda host: ["93.184.216.34"])
    monkeypatch.setattr(
        fetcher,
        "_open_once",
        lambda url: FakeResponse(302, {"Location": "http://127.0.0.1/admin"}),
    )
    with pytest.raises(FetchError):
        fetch_html("https://example.com/start")


def test_redirect_to_public_host_is_followed(monkeypatch):
    monkeypatch.setattr(fetcher, "resolve_host", lambda host: ["93.184.216.34"])
    responses = [
        FakeResponse(301, {"Location": "https://example.com/final"}),
        FakeResponse(200, body=b"<html><body>final page</body></html>"),
    ]
    monkeypatch.setattr(fetcher, "_open_once", lambda url: responses.pop(0))
    final_url, html = fetch_html("https://example.com/start")
    assert final_url == "https://example.com/final"
    assert "final page" in html


def test_non_html_content_type_is_refused(monkeypatch):
    monkeypatch.setattr(fetcher, "resolve_host", lambda host: ["93.184.216.34"])
    monkeypatch.setattr(
        fetcher,
        "_open_once",
        lambda url: FakeResponse(200, {"Content-Type": "application/pdf"}, b"%PDF-1.4"),
    )
    with pytest.raises(FetchError, match="not a web page"):
        fetch_html("https://example.com/file.pdf")


def test_oversized_body_is_refused(monkeypatch):
    monkeypatch.setattr(fetcher, "resolve_host", lambda host: ["93.184.216.34"])
    big = b"<html>" + b"x" * (fetcher.MAX_BYTES + 10) + b"</html>"
    monkeypatch.setattr(fetcher, "_open_once", lambda url: FakeResponse(200, body=big))
    with pytest.raises(FetchError, match="size limit"):
        fetch_html("https://example.com/huge")
