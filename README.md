# Privacy Website Checker

**Is your website snitching on your customers?**

A plain-English privacy first check for business websites worldwide, by
Tawfeeqoh Hamzat. Pick the law your visitors live under, then run the check.

## Why I built this

In December 2026 I audited 27 live Nigerian business websites by hand for
privacy problems and turned the findings into a content series called "Your
Website Is Snitching". The same quiet leaks kept showing up: trackers nobody
disclosed, forms collecting phone numbers with no privacy notice beside them,
businesses with no privacy policy page at all, and cookie banners that only
offer an OK button.

Those leaks are not a Nigerian problem. They are the same in Lagos, London,
Lima and Los Angeles, only the law on top of them changes. So the checker I
built from that audit now works worldwide: the same evidence from the real
page source, judged against the framework you choose.

Doing that audit by hand for every business does not scale, and most business
owners cannot read privacy law and translate it into a to-do list. This tool
is the first pass of my own audit. It names the trackers it actually finds,
explains each finding without legal fog, and ends with a fix list ordered by
what to do first.

This is an educational first check. It is not legal advice and it is not
certification under any law.

## Frameworks

The framework selector genuinely changes the report. It is not a label swap:
expected rights, cookie consent expectations, named privacy officer
expectations, children and cross-border notes, and one whole check all change
with the law.

| Framework | Region | What changes in the report |
| --- | --- | --- |
| Global baseline | Worldwide | The common denominator: notice, choice, rights, security |
| EU and UK GDPR | European Union and United Kingdom | Prior opt-in consent, portability, data protection officer, child consent age broadly 13 to 16 |
| California CCPA/CPRA | California, United States | Consumer rights, opt out of sale or sharing, the do-not-sell check applies, browser privacy signals |
| Nigeria NDPA | Nigeria | Data subject rights including withdrawal of consent, data protection officer, parent or guardian consent for children |
| Brazil LGPD | Brazil | Confirmation and access, portability, information on sharing, encarregado, children as a best-interests question |
| Canada PIPEDA | Canada | Identified purposes, meaningful consent, privacy officer, right to challenge compliance |
| South Africa POPIA | South Africa | Information officer, objection rights, competent-person consent for children |
| India DPDP Act | India | Consent-based notice, grievance redressal, data principal rights, children under 18 |

Every finding names the frameworks it relates to. Legal wording is kept
general and educational on purpose: no fines, no article numbers, no
regulator claims.

## What it does

Three ways to run a check, all using the same 12 rules and the framework you
picked:

1. **Scan a URL.** The Python server fetches the page and its linked privacy
   policy page, then runs the checks on the evidence in the source. The API
   takes the framework too: `{"url": "...", "framework": "gdpr"}`.
2. **Paste HTML.** View page source, paste it in, get the same report. Runs
   entirely in the browser, nothing is uploaded. This mode exists so the demo
   works even when the scan server is not running.
3. **Checklist.** Yes, no or not sure questions that adapt to the framework.
   California gets the do-not-sell question. Prior-consent regimes get asked
   whether trackers wait for consent.

There is also a clearly labelled sample report for a fictional cleaning
business, so anyone can see a full report in one click. Add `?sample=1` to
the address to open it directly, and `&framework=ccpa` to judge the same
sample under a different law.

Every report includes:

- The framework it was judged against, in the report, the copied summary and
  the downloaded JSON
- A score out of 100 with the scoring formula printed beside it
- Trackers named from their real script hosts, with session replay tools
  flagged (Hotjar, Microsoft Clarity, FullStory and friends)
- A fix list ordered by severity, failures first, heaviest checks first
- Grouped findings, each with what was found, why it matters under the chosen
  law, the frameworks it relates to, and one concrete fix
- Copyable report summary and downloadable report JSON
- History of past reports on the device, plus stored reports from the API

## The 12 checks and the scoring

Scoring is deliberately boring and transparent. Each check has a weight, a
pass earns the full weight, a warning earns half, a fail earns zero. The
California do-not-sell check only applies under CCPA/CPRA. Everywhere else it
is shown as not applicable, excluded from scoring, and the score is
normalised over the applicable weights so every framework still scores out
of 100. The formula lives in `src/checker.ts` and `server/app/checks.py`,
which mirror each other so a URL scan and a pasted-HTML check agree.

| Check | Weight |
| --- | ---: |
| Privacy policy page linked | 14 |
| Rights mentioned (wording follows the framework) | 12 |
| Secure connection (HTTPS) | 10 |
| Cookie consent notice | 10 |
| Purpose and basis stated (wording follows the framework) | 10 |
| Third-party trackers | 10 |
| Privacy notice near personal-data forms | 8 |
| Contact details present (named officer where the law expects one) | 8 |
| Do not sell or share opt-out (California only) | 6 |
| Email signup signals | 4 |
| Data retention mentioned | 4 |
| Children's data mentioned (warning only, never a fail) | 4 |

A tracker is only reported when its known host is really present in the page
source. The checker never invents a finding about a business.

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | React, TypeScript strict, Vite | The in-demand frontend stack, typed end to end |
| Styling | Hand-written CSS | An editorial audit-report feel, no template look |
| Backend | Python, FastAPI, Pydantic | Fast to build, validated requests, clear errors |
| Storage | SQLite with plain SQL | Reports persist with zero database setup |
| Tests | Vitest, pytest | Rules, frameworks and security tested without live network |

## Security notes

A tool that fetches arbitrary URLs is an SSRF risk, so the fetcher treats that
as the main design problem:

- Only `http` and `https`, no embedded credentials, no localhost names
- The hostname is resolved first and every resulting IP must be public.
  Private, loopback, link-local (including the cloud metadata address),
  reserved, multicast and unspecified addresses are refused before connecting
- Redirects are followed manually, at most 5, and every hop is revalidated,
  so a public page cannot bounce the scanner into a private network
- 8 second timeout, 1.5 MB body cap, HTML content types only
- Page scripts are never executed. The scanner reads source text only
- The privacy policy page is only followed on the same host, through the same
  safe fetcher

One honest limit: DNS is checked, then the HTTP library resolves again when
connecting, so a hostile DNS server could in theory answer differently the
second time. Closing that fully means pinning the validated IP and speaking
TLS to it with SNI. That is the top item on my next-steps list, and it is
documented in `server/app/fetcher.py` rather than hidden.

## Run it

Frontend:

```bash
npm install
npm run dev
```

Open the address Vite prints, usually http://localhost:5173. Paste HTML,
checklist and sample modes work with no backend at all.

Backend, in a second terminal:

```bash
cd server
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --port 8000
```

The frontend looks for the API at `http://localhost:8000` by default. Point it
elsewhere with `VITE_API_BASE` at build time. If the API is unreachable, the
page says so plainly and points you to the browser-only modes. It never fakes
a live scan result.

API endpoints:

| Endpoint | What it does |
| --- | --- |
| `POST /api/scan` with `{"url": "...", "framework": "gdpr"}` | Fetch safely, run checks for that framework, store and return the report. Framework defaults to `global` |
| `GET /api/frameworks` | The eight frameworks a report can be judged against |
| `GET /api/reports` | Recent stored reports, summary rows including framework |
| `GET /api/reports/{id}` | One full stored report |
| `GET /api/health` | Liveness check used by the frontend status line |

Valid framework ids: `global`, `gdpr`, `ccpa`, `ndpa`, `lgpd`, `pipeda`,
`popia`, `dpdp`. Anything else is refused with a plain validation error.

Reports are stored in `server/reports.db` by default. Override with the
`PRIVACY_DB_PATH` environment variable. Databases created by the earlier
Nigeria-only version are migrated in place: old reports keep their data and
are labelled with the framework they were judged under.

## Tests

```bash
npm test
npm run build
cd server && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/python -m pytest -q
```

The frontend tests cover scoring, tracker detection, the fix-list ordering,
checklist mode, the summary text, and the framework differences: California
gets the do-not-sell check and opt-out rights wording, GDPR gets
prior-consent and portability wording, NDPA still works as its own framework,
and the global baseline scores with no region-only check counted. The backend
tests cover the same rules and framework differences in Python, the SSRF
refusals (private IPs, localhost, metadata address, redirects inward,
oversized and non-HTML responses), framework validation, and report storage
through the API. No test depends on the live network. Fixture HTML and mocked
fetch and DNS stand in for the internet.

## Project structure

```text
src/
  App.tsx          Interface: framework selector, modes, report view, history
  frameworks.ts    The eight framework profiles
  checker.ts       The 12 rules, scoring, tracker signatures, checklist
  checker.test.ts  Vitest suite for the rules and frameworks
  sample.ts        The labelled fictional sample page
  styles.css       Editorial audit-report styling
server/
  app/main.py       FastAPI endpoints, framework parameter
  app/frameworks.py The eight framework profiles, mirrored
  app/checks.py     The same 12 rules in Python
  app/fetcher.py    SSRF-safe fetching
  app/db.py         SQLite report storage with framework migration
  tests/            pytest suite, no live network
screenshots/        Desktop, 390px and 360px renders of the sample report
```

## Limits and next steps

- One page plus its privacy page cannot prove compliance under any law.
  Warnings say where to confirm instead of pretending certainty.
- Framework profiles are educational summaries, not the laws themselves.
  Sector rules, thresholds and state or provincial variations sit outside a
  first check like this.
- Tracker detection reads script hosts in the source. Trackers injected later
  by a tag manager will not all show, which the report wording respects.
- Pin the validated IP when connecting to close the DNS rebinding gap.
- Add a headless-browser mode behind the same SSRF rules to catch
  consent-banner behaviour and runtime cookies.
- Rate limiting and a small cache before any public deployment.
- More frameworks where demand shows up, added as profiles, not rewrites.
- A printable PDF report a business owner can hand to their developer.

Built by Tawfeeqoh Hamzat. It started with a hand audit of 27 Nigerian
business websites. It now checks websites worldwide.
