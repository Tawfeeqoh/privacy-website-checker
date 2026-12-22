import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  analyseHtml,
  checklistQuestions,
  fixList,
  reportFromChecklist,
  reportSummaryText,
  type ChecklistAnswer,
  type ChecklistAnswers,
} from './checker';
import {
  FRAMEWORKS,
  frameworkProfile,
  isFrameworkId,
  type FrameworkId,
} from './frameworks';
import { SAMPLE_HTML, SAMPLE_URL } from './sample';
import type { CheckResult, Report } from './types';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? 'http://localhost:8000';
const HISTORY_KEY = 'privacy-checker-history-v2';
const LEGACY_HISTORY_KEY = 'ndpa-checker-history-v1';
const FRAMEWORK_KEY = 'privacy-checker-framework-v1';

type Mode = 'url' | 'paste' | 'checklist';
type ApiStatus = 'checking' | 'online' | 'offline';

function loadHistory(): Report[] {
  try {
    // Migrate history saved by the Nigeria-only version. Old reports were
    // judged under the NDPA, so they are labelled that way, not rewritten.
    const raw = localStorage.getItem(HISTORY_KEY) ?? localStorage.getItem(LEGACY_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Report[];
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 20).map((report) => ({
      ...report,
      framework: isFrameworkId(report.framework) ? report.framework : 'ndpa',
      frameworkLabel: report.frameworkLabel ?? 'Nigeria NDPA',
      counts: {
        pass: report.counts?.pass ?? 0,
        warning: report.counts?.warning ?? 0,
        fail: report.counts?.fail ?? 0,
        notApplicable: report.counts?.notApplicable ?? 0,
      },
      checks: (report.checks ?? []).map((check) => ({
        ...check,
        frameworks: check.frameworks ?? [],
      })),
    }));
  } catch {
    return [];
  }
}

function loadFramework(): FrameworkId {
  try {
    const saved = localStorage.getItem(FRAMEWORK_KEY);
    return isFrameworkId(saved) ? saved : 'global';
  } catch {
    return 'global';
  }
}

function scoreWord(score: number): string {
  if (score >= 85) return 'Strong first check';
  if (score >= 65) return 'Getting there';
  if (score >= 40) return 'Real gaps to fix';
  return 'Your website is snitching';
}

function statusLabel(status: CheckResult['status']): string {
  if (status === 'pass') return 'Pass';
  if (status === 'warning') return 'Warning';
  if (status === 'not-applicable') return 'Not applicable';
  return 'Fail';
}

export default function App() {
  const [mode, setMode] = useState<Mode>('url');
  const [framework, setFramework] = useState<FrameworkId>('global');
  const [url, setUrl] = useState('');
  const [pasteUrl, setPasteUrl] = useState('');
  const [pasteHtml, setPasteHtml] = useState('');
  const [answers, setAnswers] = useState<ChecklistAnswers>({});
  const [report, setReport] = useState<Report | null>(null);
  const [history, setHistory] = useState<Report[]>([]);
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const reportRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setHistory(loadHistory());
    const initialFramework = loadFramework();
    setFramework(initialFramework);
    // A shareable demo link: ?sample=1 opens the labelled sample report.
    // ?framework=gdpr (or ccpa, ndpa, lgpd, pipeda, popia, dpdp) picks the law.
    const params = new URLSearchParams(window.location.search);
    const paramFramework = params.get('framework');
    const sampleFramework = isFrameworkId(paramFramework) ? paramFramework : initialFramework;
    if (isFrameworkId(paramFramework)) setFramework(paramFramework);
    if (params.has('sample')) {
      const sample = analyseHtml(SAMPLE_HTML, {
        url: SAMPLE_URL,
        source: 'sample',
        framework: sampleFramework,
      });
      sample.notes.unshift(
        'Sample report for a fictional cleaning business. No real website was scanned.',
      );
      setReport(sample);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    fetch(`${API_BASE}/api/health`, { signal: controller.signal })
      .then((res) => setApiStatus(res.ok ? 'online' : 'offline'))
      .catch(() => setApiStatus('offline'))
      .finally(() => window.clearTimeout(timer));
    return () => controller.abort();
  }, []);

  const showReport = useCallback((next: Report, save = true) => {
    setReport(next);
    setError('');
    setCopied(false);
    if (save) {
      setHistory((prev) => {
        const merged = [next, ...prev.filter((r) => r.id !== next.id)].slice(0, 20);
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(merged));
        } catch {
          // Storage full or blocked. The report still shows.
        }
        return merged;
      });
    }
    window.setTimeout(() => {
      reportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      reportRef.current?.focus({ preventScroll: true });
    }, 60);
  }, []);

  function changeFramework(next: FrameworkId) {
    setFramework(next);
    try {
      localStorage.setItem(FRAMEWORK_KEY, next);
    } catch {
      // The selector still works for this visit.
    }
  }

  async function runUrlScan(event: React.FormEvent) {
    event.preventDefault();
    const target = url.trim();
    let parsed: URL;
    try {
      parsed = new URL(target);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
    } catch {
      setError('Enter a full website address starting with https:// or http://, for example https://yourbusiness.com');
      return;
    }
    setBusy(true);
    setError('');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(`${API_BASE}/api/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: parsed.toString(), framework }),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as Report | { detail?: string } | null;
      if (!res.ok) {
        const detail = data && 'detail' in data ? data.detail : undefined;
        setError(detail ?? 'The scan could not be completed. Check the address and try again.');
        return;
      }
      setApiStatus('online');
      showReport(data as Report);
    } catch {
      setApiStatus('offline');
      setError(
        'The scan server is not reachable from here, so no live scan was run and nothing was faked. Use Paste HTML or the checklist below, they run the same checks in your browser.',
      );
    } finally {
      window.clearTimeout(timer);
      setBusy(false);
    }
  }

  function runPasteCheck(event: React.FormEvent) {
    event.preventDefault();
    if (pasteHtml.trim().length < 40) {
      setError('Paste the page HTML first. In your browser, view page source, copy all of it, and paste it here.');
      return;
    }
    showReport(analyseHtml(pasteHtml, { url: pasteUrl.trim(), source: 'paste', framework }));
  }

  function runChecklist(event: React.FormEvent) {
    event.preventDefault();
    showReport(reportFromChecklist(url, answers, framework));
  }

  function runSample() {
    const sample = analyseHtml(SAMPLE_HTML, { url: SAMPLE_URL, source: 'sample', framework });
    sample.notes.unshift('Sample report for a fictional cleaning business. No real website was scanned.');
    showReport(sample, false);
  }

  async function copySummary() {
    if (!report) return;
    const text = reportSummaryText(report);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    }
  }

  function downloadJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = `privacy-report-${report.framework}-${report.id}.json`;
    link.click();
    URL.revokeObjectURL(href);
  }

  function clearHistory() {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem(LEGACY_HISTORY_KEY);
    } catch {
      // Nothing else to do.
    }
  }

  const groups = useMemo(() => {
    if (!report) return [];
    const map = new Map<string, CheckResult[]>();
    for (const check of report.checks) {
      const list = map.get(check.group) ?? [];
      list.push(check);
      map.set(check.group, list);
    }
    return [...map.entries()];
  }, [report]);

  const fixes = report ? fixList(report) : [];

  return (
    <div className="page">
      <a className="skip" href="#checker">
        Skip to the checker
      </a>
      <header className="masthead">
        <p className="brand">Privacy Website Checker</p>
        <p className="byline">by Tawfeeqoh Hamzat</p>
      </header>

      <main>
        <section className="hero" aria-labelledby="page-title">
          <p className="kicker">Privacy law, in plain English, worldwide</p>
          <h1 id="page-title">Is your website snitching on your customers?</h1>
          <p className="lede">
            I audited 27 Nigerian business websites by hand and kept finding the same quiet leaks:
            trackers nobody disclosed, forms collecting phone numbers with no privacy notice, no
            policy page at all. The leaks are the same everywhere, so I built this checker for
            businesses worldwide. Pick the law your visitors live under, then run the check.
          </p>
          <ul className="hero-points">
            <li>Eight frameworks, from a global baseline to GDPR and CCPA/CPRA</li>
            <li>12 checks, each explained without legal fog</li>
            <li>Trackers named from the real page source</li>
            <li>A fix list ordered by what to do first</li>
          </ul>
        </section>

        <section id="checker" className="checker" aria-labelledby="checker-title">
          <div className="checker-head">
            <h2 id="checker-title">Run a first check</h2>
            <p className={`api-status api-${apiStatus}`} role="status">
              {apiStatus === 'checking' && 'Checking for the scan server...'}
              {apiStatus === 'online' && 'Scan server online. URL scans are live.'}
              {apiStatus === 'offline' &&
                'Scan server offline here. Paste HTML and checklist modes still run fully in your browser.'}
            </p>
          </div>

          <div className="framework-picker">
            <label htmlFor="framework">Judge this site against</label>
            <select
              id="framework"
              value={framework}
              onChange={(e) => changeFramework(e.target.value as FrameworkId)}
            >
              {FRAMEWORKS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="hint framework-summary">
              {frameworkProfile(framework).region}. {frameworkProfile(framework).summary}
            </p>
            {report && report.framework !== framework && (
              <p className="hint framework-stale" role="status">
                The report below was judged against {report.frameworkLabel}. Run the check again
                to judge it against {frameworkProfile(framework).label}.
              </p>
            )}
          </div>

          <div className="mode-tabs" role="group" aria-label="Choose how to check">
            {(
              [
                ['url', 'Scan a URL'],
                ['paste', 'Paste HTML'],
                ['checklist', 'Checklist'],
              ] as [Mode, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={mode === value ? 'tab tab-active' : 'tab'}
                aria-pressed={mode === value}
                onClick={() => {
                  setMode(value);
                  setError('');
                }}
              >
                {label}
              </button>
            ))}
            <button type="button" className="tab tab-sample" onClick={runSample}>
              See a sample report
            </button>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          {mode === 'url' && (
            <form onSubmit={runUrlScan} noValidate>
              <label htmlFor="scan-url">Website address</label>
              <div className="url-row">
                <input
                  id="scan-url"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="https://yourbusiness.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                />
                <button type="submit" className="primary" disabled={busy}>
                  {busy ? 'Scanning...' : 'Check this website'}
                </button>
              </div>
              <p className="hint">
                The server fetches the page and its privacy policy page only. It never runs the
                page scripts, and it refuses private or local addresses.
              </p>
            </form>
          )}

          {mode === 'paste' && (
            <form onSubmit={runPasteCheck}>
              <label htmlFor="paste-url">Site address (optional, used for the HTTPS check)</label>
              <input
                id="paste-url"
                type="url"
                inputMode="url"
                placeholder="https://yourbusiness.com"
                value={pasteUrl}
                onChange={(e) => setPasteUrl(e.target.value)}
              />
              <label htmlFor="paste-html">Page HTML</label>
              <textarea
                id="paste-html"
                rows={9}
                placeholder="View page source in your browser, copy everything, paste it here."
                value={pasteHtml}
                onChange={(e) => setPasteHtml(e.target.value)}
                required
              />
              <button type="submit" className="primary">
                Analyse pasted HTML
              </button>
              <p className="hint">Runs entirely in your browser. Nothing you paste is uploaded.</p>
            </form>
          )}

          {mode === 'checklist' && (
            <form onSubmit={runChecklist}>
              <label htmlFor="checklist-url">Site address (optional)</label>
              <input
                id="checklist-url"
                type="url"
                inputMode="url"
                placeholder="https://yourbusiness.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <ol className="questions">
                {checklistQuestions(framework).map((q, index) => (
                  <li key={q.id}>
                    <fieldset>
                      <legend>
                        <span className="q-number">{index + 1}.</span> {q.question}
                      </legend>
                      <p className="hint">{q.hint}</p>
                      <div className="answers">
                        {(
                          [
                            ['yes', 'Yes'],
                            ['no', 'No'],
                            ['unsure', 'Not sure'],
                          ] as [ChecklistAnswer, string][]
                        ).map(([value, label]) => (
                          <label key={value} className="answer">
                            <input
                              type="radio"
                              name={q.id}
                              value={value}
                              checked={(answers[q.id] ?? 'unsure') === value}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: value }))}
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </li>
                ))}
              </ol>
              <button type="submit" className="primary">
                Score my answers
              </button>
            </form>
          )}
        </section>

        {report && (
          <section
            className="report"
            aria-labelledby="report-title"
            ref={reportRef}
            tabIndex={-1}
          >
            <div className="report-head">
              <div>
                <p className="kicker">
                  {report.source === 'sample'
                    ? 'Sample report, fictional business'
                    : report.source === 'api'
                      ? 'Live URL scan'
                      : report.source === 'paste'
                        ? 'Pasted HTML check'
                        : 'Checklist report'}
                </p>
                <h2 id="report-title" className="report-url">
                  {report.url || 'Pasted page'}
                </h2>
                <p className="report-framework">
                  Judged against <strong>{report.frameworkLabel}</strong>
                </p>
                <p className="report-date">
                  {new Date(report.createdAt).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
              <div
                className={`score score-${report.score >= 65 ? 'good' : report.score >= 40 ? 'mid' : 'low'}`}
                aria-label={`Score ${report.score} out of 100`}
              >
                <span className="score-number">{report.score}</span>
                <span className="score-meta">
                  <span className="score-of">out of 100</span>
                  <span className="score-word">{scoreWord(report.score)}</span>
                  <span className="score-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(0, Math.min(100, report.score))}%` }} />
                  </span>
                </span>
              </div>
            </div>

            <p className="counts">
              <span className="count count-pass">{report.counts.pass} pass</span>
              <span className="count count-warning">{report.counts.warning} warning</span>
              <span className="count count-fail">{report.counts.fail} fail</span>
              {report.counts.notApplicable > 0 && (
                <span className="count count-na">{report.counts.notApplicable} not applicable</span>
              )}
              <span className="counts-note">
                Scoring: each check has a weight, pass earns full, warning earns half, fail earns
                zero. Checks that do not apply under {report.frameworkLabel} are excluded and the
                score is normalised over the rest, so it is always out of 100.
              </span>
            </p>

            {report.notes.map((note) => (
              <p key={note} className="note">
                {note}
              </p>
            ))}

            {report.trackers.length > 0 && (
              <div className="trackers">
                <h3>Trackers found in the page source</h3>
                <ul>
                  {report.trackers.map((t) => (
                    <li key={t.name}>
                      <strong>{t.name}</strong> <span className="host">{t.host}</span>
                      {t.sessionReplay && <span className="flag">session replay</span>}
                      {t.privacyFriendly && <span className="flag flag-good">privacy friendly</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="fix-list">
              <h3>Fix these first</h3>
              {fixes.length === 0 ? (
                <p>Nothing flagged by this first check. Keep the policy current as the site changes.</p>
              ) : (
                <ol>
                  {fixes.map((check) => (
                    <li key={check.id}>
                      <span className={`pill pill-${check.status}`}>{statusLabel(check.status)}</span>
                      <div>
                        <strong>{check.title}.</strong> {check.fix}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {groups.map(([group, checks]) => (
              <div key={group} className="group">
                <h3>{group}</h3>
                {checks.map((check) => (
                  <article key={check.id} className="finding">
                    <div className="finding-head">
                      <h4>{check.title}</h4>
                      <span className={`pill pill-${check.status}`}>{statusLabel(check.status)}</span>
                      <span className="weight">
                        {check.status === 'not-applicable'
                          ? 'excluded from score'
                          : `${check.points} of ${check.weight} points`}
                      </span>
                    </div>
                    <p className="finding-text">{check.finding}</p>
                    {check.frameworks.length > 0 && (
                      <p className="applies">
                        Applies under: {check.frameworks.join(', ')}
                      </p>
                    )}
                    <p className="why">
                      <strong>Why it matters:</strong> {check.why}
                    </p>
                    {check.status !== 'pass' && check.status !== 'not-applicable' && (
                      <p className="fix">
                        <strong>Fix:</strong> {check.fix}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ))}

            <div className="report-actions">
              <button type="button" className="primary" onClick={copySummary}>
                {copied ? 'Summary copied' : 'Copy report summary'}
              </button>
              <button type="button" className="secondary" onClick={downloadJson}>
                Download report JSON
              </button>
            </div>
            <p className="disclaimer">
              This is an educational first check based on one page and its privacy policy page,
              judged against {report.frameworkLabel}. It is not legal advice and not certification
              under any law. For a full audit, talk to a qualified privacy professional or a lawyer
              who knows the law where your visitors live.
            </p>
          </section>
        )}

        {history.length > 0 && (
          <section className="history" aria-labelledby="history-title">
            <div className="history-head">
              <h2 id="history-title">Past reports on this device</h2>
              <button type="button" className="secondary" onClick={clearHistory}>
                Clear history
              </button>
            </div>
            <ul>
              {history.map((item) => (
                <li key={item.id}>
                  <button type="button" className="history-item" onClick={() => showReport(item, false)}>
                    <span className="history-score">{item.score}</span>
                    <span className="history-url">{item.url || 'Pasted page'}</span>
                    <span className="history-meta">
                      {item.frameworkLabel}, {item.source} check,{' '}
                      {new Date(item.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="about" aria-labelledby="about-title">
          <h2 id="about-title">How this checker works</h2>
          <div className="about-grid">
            <p>
              <strong>Evidence, not vibes.</strong> A URL scan fetches the page source and reads
              the links, forms and script hosts that are really there. A tracker is only named
              when its known host appears in the source. Nothing is guessed about a business.
            </p>
            <p>
              <strong>Safe by design.</strong> The scan server accepts only public http and https
              addresses, blocks private and local networks even after redirects, caps the
              download size, and never executes page scripts.
            </p>
            <p>
              <strong>Honest limits.</strong> One page cannot prove compliance under any law, and
              laws differ: California centres on opting out of sale or sharing, GDPR-style regimes
              on prior consent. Rights and retention wording often lives on the privacy page, so
              warnings tell you where to confirm instead of pretending certainty.
            </p>
          </div>
        </section>
      </main>

      <footer className="footer">
        <p>
          Built by Tawfeeqoh Hamzat. It started with a hand audit of 27 Nigerian business
          websites and now checks sites worldwide against eight privacy frameworks. React and
          TypeScript in the browser, Python and SQL on the server. Educational first check only,
          not legal advice.
        </p>
      </footer>
    </div>
  );
}
