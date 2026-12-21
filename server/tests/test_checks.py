from app.checks import CHECK_DEFS, PageEvidence, analyse_page, detect_trackers

GOOD_HTML = """<!doctype html><html><head><title>Good Co</title>
<script src="https://plausible.io/js/script.js"></script></head><body>
<p>We use cookies. Accept or reject non-essential cookies in preferences.</p>
<form><label>Email address <input type="email" name="email"></label>
<p>We collect this to reply to you. See our <a href="/privacy">privacy policy</a>.</p></form>
<footer>
<a href="/privacy">Privacy policy</a>
<a href="/do-not-sell">Do Not Sell or Share My Personal Information</a>
<a href="mailto:hello@good.example">hello@good.example</a>
<p>Questions: our data protection officer and privacy officer can be reached by email.</p>
<p>Your rights: right to access your data, rectification, erasure, portability,
right to object, and you may withdraw consent at any time.</p>
<p>Lawful basis: consent and performance of a contract. The purpose of collection is
to deliver orders. We use your details only for that. Retention: enquiry emails are
deleted after 12 months. Our service is not directed at children; a parent may ask
about a child record.</p>
</footer></body></html>"""

BAD_HTML = """<!doctype html><html><head><title>Bad Co</title>
<script src="https://connect.facebook.net/en_US/fbevents.js"></script>
<script src="https://static.hotjar.com/c/hotjar-1.js"></script></head><body>
<h1>Buy now</h1>
<form><label>Phone number <input type="tel" name="phone"></label>
<button>Send</button></form>
</body></html>"""


def by_id(report, check_id):
    return next(c for c in report["checks"] if c["id"] == check_id)


def test_weights_total_100():
    assert sum(d["weight"] for d in CHECK_DEFS) == 100


def test_good_site_scores_high():
    report = analyse_page(PageEvidence(html=GOOD_HTML, url="https://good.example"))
    assert report["score"] >= 90
    assert by_id(report, "privacy-policy")["status"] == "pass"
    assert by_id(report, "data-rights")["status"] == "pass"
    assert by_id(report, "trackers")["status"] == "pass"


def test_bad_site_flags_the_classic_leaks():
    report = analyse_page(PageEvidence(html=BAD_HTML, url="http://bad.example"))
    assert report["score"] < 35
    assert by_id(report, "https")["status"] == "fail"
    assert by_id(report, "privacy-policy")["status"] == "fail"
    assert by_id(report, "cookie-consent")["status"] == "fail"
    assert by_id(report, "forms-privacy")["status"] == "fail"
    assert by_id(report, "trackers")["status"] == "fail"
    assert by_id(report, "childrens-data")["status"] == "warning"


def test_scoring_points_match_status():
    report = analyse_page(PageEvidence(html=BAD_HTML, url="http://bad.example"))
    for check in report["checks"]:
        if check["status"] == "pass":
            assert check["points"] == check["weight"]
        elif check["status"] == "warning":
            assert check["points"] == check["weight"] / 2
        else:
            assert check["points"] == 0
    applicable = [c for c in report["checks"] if c["status"] != "not-applicable"]
    assert report["score"] == round(
        sum(c["points"] for c in applicable) / sum(c["weight"] for c in applicable) * 100
    )


def test_trackers_are_never_invented():
    assert detect_trackers("<html><body><p>No scripts.</p></body></html>") == []
    names = [t["name"] for t in detect_trackers(BAD_HTML)]
    assert "Meta Pixel" in names
    assert "Hotjar" in names
    assert "Google Analytics" not in names


def test_privacy_page_text_counts_toward_rights():
    homepage = '<html><body><a href="/privacy">Privacy policy</a></body></html>'
    report = analyse_page(
        PageEvidence(
            html=homepage,
            url="https://x.example",
            extra_text="right to access rectification erasure portability",
        )
    )
    assert by_id(report, "data-rights")["status"] == "pass"


def test_global_baseline_excludes_california_check():
    report = analyse_page(PageEvidence(html=BAD_HTML, url="http://bad.example"), framework="global")
    check = by_id(report, "do-not-sell")
    assert check["status"] == "not-applicable"
    assert check["frameworks"] == ["CCPA/CPRA"]
    assert report["counts"]["notApplicable"] == 1
    applicable = [c for c in report["checks"] if c["status"] != "not-applicable"]
    assert sum(c["weight"] for c in applicable) == 94
    assert report["score"] == round(
        sum(c["points"] for c in applicable) / 94 * 100
    )


def test_california_gets_do_not_sell_and_opt_out_wording():
    bad = analyse_page(PageEvidence(html=BAD_HTML, url="http://bad.example"), framework="ccpa")
    assert bad["frameworkLabel"] == "California CCPA/CPRA"
    assert by_id(bad, "do-not-sell")["status"] == "fail"
    assert by_id(bad, "data-rights")["title"] == "Consumer rights mentioned"
    assert "opt out" in by_id(bad, "data-rights")["why"]
    assert "opt-out" in by_id(bad, "cookie-consent")["why"]
    good = analyse_page(PageEvidence(html=GOOD_HTML, url="https://good.example"), framework="ccpa")
    assert by_id(good, "do-not-sell")["status"] == "pass"
    assert good["score"] >= 90


def test_gdpr_gets_prior_consent_and_portability_wording():
    report = analyse_page(PageEvidence(html=BAD_HTML, url="http://bad.example"), framework="gdpr")
    assert "prior opt-in consent" in by_id(report, "cookie-consent")["why"]
    assert "prior consent" in by_id(report, "cookie-consent")["fix"]
    assert "portability" in by_id(report, "data-rights")["why"]
    assert "portability" in by_id(report, "data-rights")["finding"]
    assert "data protection officer" in by_id(report, "contact-details")["why"]
    assert "13 to 16" in by_id(report, "childrens-data")["why"]


def test_ndpa_still_works_as_one_framework():
    report = analyse_page(PageEvidence(html=GOOD_HTML, url="https://good.example"), framework="ndpa")
    assert report["frameworkLabel"] == "Nigeria NDPA"
    assert by_id(report, "do-not-sell")["status"] == "not-applicable"
    assert "withdraw consent" in by_id(report, "data-rights")["why"]


def test_every_finding_names_its_frameworks():
    report = analyse_page(PageEvidence(html=GOOD_HTML, url="https://good.example"), framework="dpdp")
    assert all(c["frameworks"] for c in report["checks"])
    assert "GDPR" in by_id(report, "privacy-policy")["frameworks"]
    assert by_id(report, "data-rights")["title"] == "Data principal rights mentioned"
    assert "grievance" in by_id(report, "data-rights")["why"]
