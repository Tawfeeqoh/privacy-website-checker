"""Privacy first-check rules, worldwide, mirrored from src/checker.ts.

Scoring is transparent: every check has a weight, pass earns the full
weight, warning earns half, fail earns zero. A framework-specific check
that does not apply is shown as not applicable, excluded from scoring,
and the score is normalised over applicable weights to stay out of 100.
A tracker is only reported when its known host is really in the page source.
"""

from __future__ import annotations

import re
import secrets
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.parse import urlparse

from .frameworks import FRAMEWORKS, framework_profile

CHECK_DEFS = [
    {
        "id": "https",
        "group": "Connection",
        "title": "Secure connection (HTTPS)",
        "weight": 10,
        "why": "Privacy laws everywhere expect appropriate technical measures to keep personal data safe. Anything typed into a plain HTTP page travels in the open.",
        "fix": "Turn on the free SSL certificate from your host, force HTTPS redirects, and update old http:// links.",
    },
    {
        "id": "privacy-policy",
        "group": "Transparency",
        "title": "Privacy policy page linked",
        "weight": 14,
        "why": "People must be told who is collecting their data and why, before or at the point of collection. A linked privacy policy is where that notice lives.",
        "fix": "Publish a privacy policy page and link it in the footer of every page, not only on the homepage.",
    },
    {
        "id": "cookie-consent",
        "group": "Transparency",
        "title": "Cookie consent notice",
        "weight": 10,
        "why": "Cookies that track people for marketing or analytics are personal data processing. Visitors should be told and given a real choice, not a notice that only says OK.",
        "fix": "Add a consent banner that lets visitors accept or reject non-essential cookies, and load trackers only after consent.",
    },
    {
        "id": "contact-details",
        "group": "Transparency",
        "title": "Contact details present",
        "weight": 8,
        "why": "People have the right to reach the business holding their data. A working email address or phone number is the minimum route in.",
        "fix": "Put a monitored email address and phone number in the footer and on the privacy page.",
    },
    {
        "id": "data-rights",
        "group": "People and their rights",
        "title": "Rights mentioned",
        "weight": 12,
        "why": "People have rights over their data, such as access, correction and deletion. Your notice should name the rights that apply, in words a customer understands.",
        "fix": "Add a short rights section to your privacy policy naming access, correction, deletion and withdrawal of consent, plus how to ask.",
    },
    {
        "id": "lawful-basis",
        "group": "People and their rights",
        "title": "Purpose and basis stated",
        "weight": 10,
        "why": "Collecting data with no stated purpose or basis is collecting it on hope. Say why each thing is collected and what allows it.",
        "fix": "For each thing you collect, state the purpose and the lawful basis in your privacy policy, for example consent for marketing emails.",
    },
    {
        "id": "trackers",
        "group": "Tracking",
        "title": "Third-party trackers",
        "weight": 10,
        "why": "Every tracker shares your visitors with another company. Session replay tools can record what people type. You are still responsible for data you hand to processors.",
        "fix": "Remove trackers you do not actively use, name the rest in your privacy policy, and gate them behind cookie consent.",
    },
    {
        "id": "do-not-sell",
        "group": "Tracking",
        "title": "Do not sell or share opt-out",
        "weight": 6,
        "why": "California gives consumers the right to opt out of the sale or sharing of their personal information, and the route to do it must be easy to find.",
        "fix": 'Add a clear "Do Not Sell or Share My Personal Information" link in the footer, honour browser privacy signals, and make the opt-out work without an account.',
    },
    {
        "id": "forms-privacy",
        "group": "Forms and collection",
        "title": "Privacy notice near personal-data forms",
        "weight": 8,
        "why": "The moment a form asks for a name, email or phone number is the moment the notice duty bites. A footer link three scrolls away is easy to miss.",
        "fix": "Put one short line under every form saying why you need the details, with a link to the privacy policy.",
    },
    {
        "id": "email-signup",
        "group": "Forms and collection",
        "title": "Email signup signals",
        "weight": 4,
        "why": "Newsletter signups need consent and a working way out. An unsubscribe route and a real business address are basic trust signals.",
        "fix": "Use double opt-in where you can, and include an unsubscribe link and your business address in every marketing email.",
    },
    {
        "id": "retention",
        "group": "Keeping data",
        "title": "Data retention mentioned",
        "weight": 4,
        "why": "Personal data should not be kept longer than necessary. If you never say how long, you probably keep it forever.",
        "fix": "State a retention period per data type, for example enquiry emails deleted after 12 months, and actually delete on schedule.",
    },
    {
        "id": "childrens-data",
        "group": "Keeping data",
        "title": "Children's data mentioned",
        "weight": 4,
        "why": "Children get extra protection under most privacy laws. Even a service for adults should say where it stands.",
        "fix": "Add one line to your privacy policy on whether your service is for children, and how a parent can ask for a child record to be removed.",
    },
]

DEF_BY_ID = {d["id"]: d for d in CHECK_DEFS}

# (host fragment, display name, session replay, privacy friendly)
TRACKER_SIGNATURES = [
    ("googletagmanager.com", "Google Tag Manager", False, False),
    ("google-analytics.com", "Google Analytics", False, False),
    ("connect.facebook.net", "Meta Pixel", False, False),
    ("static.hotjar.com", "Hotjar", True, False),
    ("clarity.ms", "Microsoft Clarity", True, False),
    ("fullstory.com", "FullStory", True, False),
    ("mouseflow.com", "Mouseflow", True, False),
    ("smartlook.com", "Smartlook", True, False),
    ("luckyorange.com", "Lucky Orange", True, False),
    ("cdn.mxpnl.com", "Mixpanel", False, False),
    ("cdn.segment.com", "Segment", False, False),
    ("js.intercomcdn.com", "Intercom", False, False),
    ("client.crisp.chat", "Crisp chat", False, False),
    ("embed.tawk.to", "Tawk.to chat", False, False),
    ("js.hs-scripts.com", "HubSpot", False, False),
    ("snap.licdn.com", "LinkedIn Insight Tag", False, False),
    ("analytics.tiktok.com", "TikTok Pixel", False, False),
    ("sc-static.net", "Snapchat Pixel", False, False),
    ("static.ads-twitter.com", "X Ads pixel", False, False),
    ("cdn.amplitude.com", "Amplitude", False, False),
    ("cdn.heapanalytics.com", "Heap", False, False),
    ("cdn.posthog.com", "PostHog", False, False),
    ("cdn.cookielaw.org", "OneTrust consent", False, False),
    ("consent.cookiebot.com", "Cookiebot consent", False, False),
    ("plausible.io", "Plausible Analytics", False, True),
    ("cloudflareinsights.com", "Cloudflare Web Analytics", False, True),
]

RIGHTS_TERMS = [
    ("access", ["right to access", "access your data", "access your personal"]),
    ("correction", ["rectification", "correct your", "correction of"]),
    ("deletion", ["erasure", "delete your data", "deletion of your", "right to be forgotten"]),
    ("portability", ["portability"]),
    ("objection", ["right to object", "object to the processing"]),
    ("withdraw consent", ["withdraw consent", "withdraw your consent"]),
    ("know", ["right to know", "know what personal information"]),
    ("opt out", ["opt out of the sale", "opt-out of sale", "do not sell", "do not share my"]),
    ("limit sensitive", ["limit the use of my sensitive", "limit use of sensitive"]),
    ("confirmation", ["confirmation of the existence", "confirm whether we process"]),
    ("information on sharing", ["information about sharing", "who we share", "entities with which"]),
    ("revoke consent", ["revoke consent", "revocation of consent"]),
    ("challenge compliance", ["challenge compliance", "challenge our compliance"]),
    ("restriction", ["restriction of processing", "restrict processing"]),
    ("grievance", ["grievance", "grievance officer", "grievance redressal"]),
    ("nominate", ["nominate another person", "right to nominate"]),
]


@dataclass
class PageEvidence:
    html: str
    url: str
    extra_text: str = ""
    notes: list[str] | None = None


def _points(status: str, weight: int) -> float:
    if status == "pass":
        return float(weight)
    if status == "warning":
        return weight / 2
    return 0.0


ALL_FRAMEWORK_LABELS = [f["short_label"] for f in FRAMEWORKS]


def _framework_copy(check_id: str, profile: dict) -> dict:
    """Framework-specific title, why and fix. This is where the law changes the report."""
    law = profile["law_name"]
    if check_id == "privacy-policy":
        return {"why": f"Under {law}, people must be told who is collecting their data and why, before or at the point of collection. A linked privacy policy is where that notice lives."}
    if check_id == "cookie-consent":
        if profile["cookie_model"] == "opt-out":
            fix = "Add a clear cookie and privacy choices route, link the do-not-sell or share opt-out from the footer, and honour browser privacy signals."
        elif profile["cookie_model"] == "prior-consent":
            fix = "Add a consent banner that lets visitors accept or reject non-essential cookies with equal ease, and load trackers only after prior consent."
        else:
            fix = "Add a consent banner that lets visitors accept or reject non-essential cookies, and load trackers only after consent."
        return {"why": profile["cookie_expectation"], "fix": fix}
    if check_id == "contact-details":
        if profile["officer_label"]:
            return {
                "why": f"People have the right to reach the business holding their data. Under {law} the notice should also name the {profile['officer_label']} or how to reach them.",
                "fix": f"Put a monitored email address and phone number in the footer and on the privacy page, and name the {profile['officer_label']} or their contact route.",
            }
        return {"why": f"People must have a clear way to reach the business and make a privacy request under {law}. A working email address or phone number is the minimum route in."}
    if check_id == "data-rights":
        rights = ", ".join(profile["expected_rights"])
        return {
            "title": profile["rights_title"],
            "why": f"Under {law}, the notice should name these rights in plain words: {rights}.",
            "fix": f"Add a short rights section to your privacy policy naming {rights}, plus how to ask and how long an answer takes.",
        }
    if check_id == "lawful-basis":
        if profile["id"] == "ccpa":
            why = "California notices must state the categories of personal information collected and the purposes for each. Collecting first and explaining never is the classic gap."
        elif profile["id"] == "pipeda":
            why = "PIPEDA starts with identified purposes and meaningful consent. If the purpose is not stated before collection, the consent is not meaningful."
        elif profile["id"] == "dpdp":
            why = "The DPDP Act is consent based: the notice must state the personal data collected and the purpose, in clear language, before consent is taken."
        else:
            why = f"Under {law}, each use of personal data needs a stated purpose and a lawful basis such as consent, contract or legitimate interests."
        return {"title": profile["basis_title"], "why": why}
    if check_id == "trackers":
        return {"why": f"Every tracker shares your visitors with another company, and session replay tools can record what people type. {profile['transfer_note']}"}
    if check_id == "childrens-data":
        return {"why": profile["children_note"]}
    return {}


def _check(check_id: str, status: str, finding: str, framework_id: str = "global") -> dict:
    d = DEF_BY_ID[check_id]
    profile = framework_profile(framework_id)
    copy = _framework_copy(check_id, profile)
    return {
        "id": d["id"],
        "group": d["group"],
        "title": copy.get("title", d["title"]),
        "status": status,
        "weight": d["weight"],
        "points": _points(status, d["weight"]),
        "finding": finding,
        "why": copy.get("why", d["why"]),
        "fix": copy.get("fix", d["fix"]),
        "frameworks": ["CCPA/CPRA"] if check_id == "do-not-sell" else list(ALL_FRAMEWORK_LABELS),
    }


def strip_tags(html: str) -> str:
    text = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.I)
    text = re.sub(r"<style[\s\S]*?</style>", " ", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = text.replace("&nbsp;", " ").replace("&amp;", "&")
    return re.sub(r"\s+", " ", text).strip()


def _attr_values(html: str, tag: str, attr: str) -> list[str]:
    return re.findall(
        rf"<{tag}\b[^>]*\b{attr}\s*=\s*[\"']([^\"']+)[\"']", html, flags=re.I
    )


def _anchors(html: str) -> list[dict]:
    out = []
    for href, inner in re.findall(
        r"<a\b[^>]*\bhref\s*=\s*[\"']([^\"']*)[\"'][^>]*>([\s\S]*?)</a>", html, flags=re.I
    ):
        out.append({"href": href, "text": strip_tags(inner).lower()})
    return out


def detect_trackers(html: str) -> list[dict]:
    sources = _attr_values(html, "script", "src") + _attr_values(html, "img", "src")
    found: dict[str, dict] = {}
    for src in sources:
        lower = src.lower()
        for fragment, name, replay, friendly in TRACKER_SIGNATURES:
            if fragment in lower and name not in found:
                host = urlparse(src if not src.startswith("//") else f"https:{src}").hostname
                found[name] = {
                    "name": name,
                    "host": host or fragment,
                    "sessionReplay": replay,
                    "privacyFriendly": friendly,
                }
    return list(found.values())


def find_privacy_link(html: str) -> str | None:
    for link in _anchors(html):
        if "privacy" in link["href"].lower() or "privacy" in link["text"]:
            return link["href"]
    return None


def analyse_page(evidence: PageEvidence, source: str = "api", framework: str = "global") -> dict:
    profile = framework_profile(framework)
    html = evidence.html
    url = evidence.url.strip()
    notes = list(evidence.notes or [])
    text = f"{strip_tags(html)} {evidence.extra_text}".lower()
    raw_lower = html.lower()
    links = _anchors(html)
    trackers = detect_trackers(html)
    checks: list[dict] = []

    def ck(check_id: str, status: str, finding: str) -> dict:
        return _check(check_id, status, finding, profile["id"])

    if not url:
        checks.append(ck("https", "warning", "No site address was given, so the connection type could not be confirmed."))
    elif url.lower().startswith("https://"):
        checks.append(ck("https", "pass", "The site address uses HTTPS, so data typed into the page is encrypted in transit."))
    else:
        checks.append(ck("https", "fail", "The site address does not use HTTPS. Form details can be read while they travel."))

    privacy_href = find_privacy_link(html)
    if privacy_href:
        checks.append(ck("privacy-policy", "pass", f"A privacy policy is linked from the page ({privacy_href})."))
    elif "privacy policy" in text or "privacy notice" in text:
        checks.append(ck("privacy-policy", "warning", "A privacy policy is mentioned in the text, but no link to it was found on this page."))
    else:
        checks.append(ck("privacy-policy", "fail", "No privacy policy link or mention was found on this page."))

    consent_tool = bool(re.search(r"(cookiebot|onetrust|cookieyes|termly|iubenda|complianz|cookielaw)", raw_lower))
    choice_words = "cookie" in text and bool(
        re.search(r"(reject|preferences|manage|only necessary|opt out|opt-out|privacy choices)", text)
    )
    accept_only = (
        "cookie" in text
        and bool(re.search(r"(accept|allow all|got it|\bok\b)", text))
        and not choice_words
    )
    if consent_tool or choice_words:
        finding = (
            "A cookie or privacy choices route was found. Confirm it honours opt-outs and browser privacy signals."
            if profile["cookie_model"] == "opt-out"
            else "A cookie consent notice with a real choice was found on the page. Confirm trackers wait for consent."
        )
        checks.append(ck("cookie-consent", "pass", finding))
    elif accept_only:
        finding = (
            "A cookie notice was found, but no reject or preferences choice. Prior-consent regimes expect rejecting to be as easy as accepting."
            if profile["cookie_model"] == "prior-consent"
            else "A cookie notice was found, but no clear opt-out or preferences route."
        )
        checks.append(ck("cookie-consent", "warning", finding))
    elif any(not t["privacyFriendly"] for t in trackers):
        checks.append(ck("cookie-consent", "fail", "Tracking scripts load on this page, but no cookie consent notice was found."))
    elif "cookie" in text:
        checks.append(ck("cookie-consent", "warning", "Cookies are mentioned, but no clear accept or reject choice was found."))
    else:
        checks.append(ck("cookie-consent", "warning", "No cookie consent notice was found. That is only safe if the site truly sets no non-essential cookies."))

    has_mailto = any(l["href"].lower().startswith("mailto:") for l in links)
    has_tel = any(l["href"].lower().startswith("tel:") for l in links)
    has_email = bool(re.search(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}", text))
    has_contact = any("contact" in l["href"].lower() or l["text"] == "contact" for l in links)
    officer_named = bool(
        re.search(
            r"(data protection officer|privacy officer|information officer|grievance officer|encarregado|dpo\b)",
            text,
        )
    )
    if (has_mailto or has_tel or has_email) and (not profile["officer_label"] or officer_named):
        finding = (
            "A direct contact route is visible and a privacy officer role is named."
            if officer_named
            else "A direct email or phone contact route is visible on the page."
        )
        checks.append(ck("contact-details", "pass", finding))
    elif has_mailto or has_tel or has_email:
        checks.append(
            ck(
                "contact-details",
                "warning",
                f"A direct contact route is visible, but no {profile['officer_label']} is named. "
                f"{profile['short_label']} notices should name that role or how to reach it.",
            )
        )
    elif has_contact:
        checks.append(ck("contact-details", "warning", "There is a contact page link, but no direct email or phone number on this page."))
    else:
        checks.append(ck("contact-details", "fail", "No email address, phone number or contact link was found."))

    rights_found = [label for label, terms in RIGHTS_TERMS if any(t in text for t in terms)]
    expected_found = [r for r in profile["expected_rights"] if r in rights_found]
    missing_key = [r for r in profile["key_rights"] if r not in rights_found]
    rights_generic = (
        "data subject rights" in text or "your rights" in text or "consumer rights" in text
    )
    if len(expected_found) >= 3 and not missing_key:
        checks.append(
            ck(
                "data-rights",
                "pass",
                f"Rights named for {profile['short_label']} include: {', '.join(expected_found)}.",
            )
        )
    elif rights_found or rights_generic:
        named = f" Named so far: {', '.join(rights_found)}." if rights_found else ""
        if missing_key:
            missing = f" Still missing for {profile['short_label']}: {', '.join(missing_key)}."
        else:
            missing = f" Expected under {profile['short_label']}: {', '.join(profile['expected_rights'])}."
        checks.append(ck("data-rights", "warning", f"Rights are mentioned only briefly.{named}{missing}"))
    else:
        checks.append(
            ck(
                "data-rights",
                "fail",
                f"No {profile['short_label']} rights were found. "
                f"Expected: {', '.join(profile['expected_rights'])}.",
            )
        )

    basis_terms = ["lawful basis", "legal basis", "legitimate interest", "performance of a contract", "legal obligation", "categories of personal information", "identified purposes", "meaningful consent"]
    purpose_terms = ["purpose of", "purposes for which", "we collect", "we use your", "why we collect"]
    has_basis = any(t in text for t in basis_terms)
    has_purpose = any(t in text for t in purpose_terms)
    if has_basis and has_purpose:
        checks.append(ck("lawful-basis", "pass", f"The page states both a purpose for collecting data and a basis that fits {profile['short_label']}."))
    elif has_basis or has_purpose or "consent" in text:
        checks.append(ck("lawful-basis", "warning", f"Purpose or consent is mentioned, but the full {profile['short_label']} basis for each use was not found."))
    else:
        checks.append(ck("lawful-basis", "fail", f"No purpose or basis for collecting personal data was found for {profile['short_label']}."))

    replay = [t for t in trackers if t["sessionReplay"]]
    ordinary = [t for t in trackers if not t["sessionReplay"] and not t["privacyFriendly"]]
    if replay:
        names = ", ".join(t["name"] for t in replay)
        checks.append(ck("trackers", "fail", f"Session replay tooling found: {names}. These can record clicks, scrolling and sometimes typed text."))
    elif len(ordinary) >= 3:
        names = ", ".join(t["name"] for t in ordinary)
        checks.append(ck("trackers", "warning", f"{len(ordinary)} third-party trackers found: {names}."))
    elif ordinary:
        names = ", ".join(t["name"] for t in ordinary)
        checks.append(ck("trackers", "warning", f"Third-party tracker found: {names}. Make sure it is named in the privacy policy and gated by consent."))
    elif trackers:
        names = ", ".join(t["name"] for t in trackers)
        checks.append(ck("trackers", "pass", f"Only privacy-friendly analytics found: {names}."))
    else:
        checks.append(ck("trackers", "pass", "No known third-party tracking scripts were found in the page source."))

    if not profile["do_not_sell_applies"]:
        checks.append(
            ck(
                "do-not-sell",
                "not-applicable",
                f"Not applicable under {profile['label']}. This check only applies to "
                "California CCPA/CPRA, so it is excluded from the score.",
            )
        )
    else:
        opt_out_route = bool(
            re.search(
                r"(do not sell|do not share|your privacy choices|opt out of the sale|"
                r"opt-out of sale|limit the use of my sensitive)",
                text,
            )
        ) or any(
            re.search(r"(do-not-sell|privacy-choices|opt-out)", link["href"].lower())
            for link in links
        )
        if opt_out_route:
            checks.append(
                ck(
                    "do-not-sell",
                    "pass",
                    "A do-not-sell or share opt-out route is visible. Confirm it works "
                    "without an account and honours browser privacy signals.",
                )
            )
        elif any(not t["privacyFriendly"] for t in trackers):
            checks.append(
                ck(
                    "do-not-sell",
                    "fail",
                    "Advertising or analytics trackers load here, which can count as sale "
                    "or sharing in California, but no do-not-sell or share opt-out route was found.",
                )
            )
        else:
            checks.append(
                ck(
                    "do-not-sell",
                    "warning",
                    "No do-not-sell or share opt-out route was found. That is only safe if "
                    "the business truly does not sell or share personal information.",
                )
            )

    form_blocks = re.findall(r"<form[\s\S]*?</form>", html, flags=re.I)

    def is_personal(form: str) -> bool:
        f = form.lower()
        return bool(
            re.search(r"type\s*=\s*[\"'](email|tel|password)[\"']", f)
            or re.search(r"name\s*=\s*[\"'][^\"']*(email|phone|name|password|address)[^\"']*[\"']", f)
            or re.search(r"(your name|full name|phone number|email address)", strip_tags(form).lower())
        )

    personal_forms = [f for f in form_blocks if is_personal(f)]
    if not personal_forms:
        checks.append(ck("forms-privacy", "pass", "No form collecting personal data was found on this page."))
    elif any("privacy" in strip_tags(f).lower() for f in personal_forms):
        checks.append(ck("forms-privacy", "pass", "A privacy notice sits inside or beside the personal-data form."))
    elif privacy_href:
        checks.append(ck("forms-privacy", "warning", "A form collects personal data and a privacy policy is linked somewhere on the page, but no privacy line sits near the form itself."))
    else:
        checks.append(ck("forms-privacy", "fail", "A form collects personal data with no privacy notice near it and no privacy policy link on the page."))

    def is_signup(form: str) -> bool:
        return bool(
            re.search(r"(newsletter|subscribe|mailing list|join our list)", strip_tags(form).lower())
            and re.search(r"type\s*=\s*[\"']email[\"']", form.lower())
        )

    if not any(is_signup(f) for f in form_blocks):
        checks.append(ck("email-signup", "pass", "No newsletter or email signup form was found on this page."))
    elif "unsubscribe" in text:
        checks.append(ck("email-signup", "pass", "An email signup form is present and unsubscribe is mentioned."))
    else:
        checks.append(ck("email-signup", "warning", "An email signup form is present, but unsubscribe and business address signals were not found on the page."))

    if re.search(r"(retention|retain your|keep your data for|stored for|delete after|deleted after)", text):
        checks.append(ck("retention", "pass", "How long data is kept is mentioned."))
    else:
        checks.append(ck("retention", "warning", "No data retention period was found. This often lives in the privacy policy, so confirm it is stated there."))

    if re.search(r"(children|child|minor|parental|under 13|under 16|under 18)", text):
        checks.append(ck("childrens-data", "pass", "Children's data or age limits are mentioned."))
    else:
        checks.append(ck("childrens-data", "warning", "No mention of children's data was found. One clear line in the privacy policy covers this."))

    counts = {"pass": 0, "warning": 0, "fail": 0, "notApplicable": 0}
    for check in checks:
        if check["status"] == "not-applicable":
            counts["notApplicable"] += 1
        else:
            counts[check["status"]] += 1
    applicable = [c for c in checks if c["status"] != "not-applicable"]
    total_weight = sum(c["weight"] for c in applicable)
    score = round(sum(c["points"] for c in applicable) / total_weight * 100) if total_weight else 0

    return {
        "id": f"{int(time.time() * 1000)}-{secrets.token_hex(3)}",
        "url": url,
        "source": source,
        "framework": profile["id"],
        "frameworkLabel": profile["label"],
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "score": score,
        "checks": checks,
        "trackers": trackers,
        "counts": counts,
        "notes": notes,
    }
