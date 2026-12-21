import { describe, expect, it } from 'vitest';
import {
  analyseHtml,
  CHECK_DEFS,
  checklistQuestions,
  detectTrackers,
  fixList,
  FRAMEWORKS,
  reportFromChecklist,
  reportSummaryText,
  scoreChecks,
} from './checker';
import { SAMPLE_HTML, SAMPLE_URL } from './sample';

const GOOD_HTML = `<!doctype html><html><head><title>Good Co</title>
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
</footer></body></html>`;

const BAD_HTML = `<!doctype html><html><head><title>Bad Co</title>
<script src="https://connect.facebook.net/en_US/fbevents.js"></script>
<script src="https://static.hotjar.com/c/hotjar-1.js"></script></head><body>
<h1>Buy now</h1>
<form><label>Phone number <input type="tel" name="phone"></label>
<button>Send</button></form>
</body></html>`;

function byId(report: ReturnType<typeof analyseHtml>, id: string) {
  const check = report.checks.find((c) => c.id === id);
  if (!check) throw new Error(`missing check ${id}`);
  return check;
}

describe('scoring', () => {
  it('weights total exactly 100', () => {
    expect(CHECK_DEFS.reduce((sum, d) => sum + d.weight, 0)).toBe(100);
  });

  it('pass earns full, warning half, fail zero', () => {
    const report = analyseHtml(GOOD_HTML, { url: 'https://good.example' });
    expect(scoreChecks(report.checks)).toBe(report.score);
    for (const check of report.checks) {
      if (check.status === 'pass') expect(check.points).toBe(check.weight);
      if (check.status === 'warning') expect(check.points).toBe(check.weight / 2);
      if (check.status === 'fail') expect(check.points).toBe(0);
    }
  });
});

describe('analyseHtml', () => {
  it('scores a careful site high', () => {
    const report = analyseHtml(GOOD_HTML, { url: 'https://good.example' });
    expect(report.score).toBeGreaterThanOrEqual(90);
    expect(byId(report, 'privacy-policy').status).toBe('pass');
    expect(byId(report, 'data-rights').status).toBe('pass');
    expect(byId(report, 'trackers').status).toBe('pass');
  });

  it('flags the classic leaks on a careless site', () => {
    const report = analyseHtml(BAD_HTML, { url: 'http://bad.example' });
    expect(report.score).toBeLessThan(35);
    expect(byId(report, 'https').status).toBe('fail');
    expect(byId(report, 'privacy-policy').status).toBe('fail');
    expect(byId(report, 'cookie-consent').status).toBe('fail');
    expect(byId(report, 'forms-privacy').status).toBe('fail');
    expect(byId(report, 'trackers').status).toBe('fail');
    expect(byId(report, 'childrens-data').status).toBe('warning');
  });

  it('never invents trackers that are not in the source', () => {
    expect(detectTrackers('<html><body><p>No scripts here.</p></body></html>')).toEqual([]);
    const names = detectTrackers(BAD_HTML).map((t) => t.name);
    expect(names).toContain('Meta Pixel');
    expect(names).toContain('Hotjar');
    expect(names).not.toContain('Google Analytics');
  });

  it('warns on HTTPS when no address is given for pasted HTML', () => {
    const report = analyseHtml(GOOD_HTML);
    expect(byId(report, 'https').status).toBe('warning');
    expect(report.notes.join(' ')).toContain('pasted HTML');
  });

  it('sample report is mixed and names its trackers', () => {
    const report = analyseHtml(SAMPLE_HTML, { url: SAMPLE_URL, source: 'sample' });
    expect(report.score).toBeGreaterThan(15);
    expect(report.score).toBeLessThan(75);
    expect(report.trackers.map((t) => t.name)).toEqual(
      expect.arrayContaining(['Google Tag Manager', 'Meta Pixel', 'Hotjar']),
    );
    expect(byId(report, 'email-signup').status).toBe('warning');
  });
});

describe('fix list and summary', () => {
  it('orders failures before warnings, heaviest first', () => {
    const report = analyseHtml(BAD_HTML, { url: 'http://bad.example' });
    const fixes = fixList(report);
    const firstWarning = fixes.findIndex((c) => c.status === 'warning');
    const lastFail = fixes.map((c) => c.status).lastIndexOf('fail');
    expect(lastFail).toBeLessThan(firstWarning);
    expect(fixes[0].weight).toBeGreaterThanOrEqual(fixes[1].weight);
  });

  it('summary text carries score, fixes and the disclaimer', () => {
    const report = analyseHtml(BAD_HTML, { url: 'http://bad.example' });
    const text = reportSummaryText(report);
    expect(text).toContain(`Score: ${report.score} out of 100`);
    expect(text).toContain('Not legal advice');
    expect(text).not.toContain('—');
  });
});

describe('checklist mode', () => {
  it('all yes scores 100, all no scores low but children and retention only warn', () => {
    const yes = Object.fromEntries(CHECK_DEFS.map((d) => [d.id, 'yes' as const]));
    const no = Object.fromEntries(CHECK_DEFS.map((d) => [d.id, 'no' as const]));
    expect(reportFromChecklist('https://x.example', yes).score).toBe(100);
    const noReport = reportFromChecklist('', no);
    expect(noReport.score).toBe(4);
    expect(byId(noReport, 'childrens-data').status).toBe('warning');
  });

  it('unsure answers warn instead of failing, California check excluded globally', () => {
    const report = reportFromChecklist('', {});
    expect(report.counts.warning).toBe(CHECK_DEFS.length - 1);
    expect(report.counts.notApplicable).toBe(1);
    expect(report.score).toBe(50);
  });
});

describe('worldwide frameworks', () => {
  it('offers eight frameworks with Nigeria as one among several', () => {
    expect(FRAMEWORKS.map((f) => f.id)).toEqual([
      'global',
      'gdpr',
      'ccpa',
      'ndpa',
      'lgpd',
      'pipeda',
      'popia',
      'dpdp',
    ]);
  });

  it('global baseline excludes the California check from scoring', () => {
    const report = analyseHtml(BAD_HTML, { url: 'http://bad.example', framework: 'global' });
    const check = byId(report, 'do-not-sell');
    expect(check.status).toBe('not-applicable');
    expect(check.frameworks).toEqual(['CCPA/CPRA']);
    expect(report.counts.notApplicable).toBe(1);
    expect(fixList(report).map((c) => c.id)).not.toContain('do-not-sell');
    const applicableWeight = report.checks
      .filter((c) => c.status !== 'not-applicable')
      .reduce((sum, c) => sum + c.weight, 0);
    expect(applicableWeight).toBe(94);
  });

  it('California gets the do-not-sell check and opt-out rights wording', () => {
    const bad = analyseHtml(BAD_HTML, { url: 'http://bad.example', framework: 'ccpa' });
    expect(bad.frameworkLabel).toBe('California CCPA/CPRA');
    expect(byId(bad, 'do-not-sell').status).toBe('fail');
    expect(byId(bad, 'data-rights').title).toBe('Consumer rights mentioned');
    expect(byId(bad, 'data-rights').why).toContain('opt out');
    expect(byId(bad, 'cookie-consent').why).toContain('opt-out');
    const good = analyseHtml(GOOD_HTML, { url: 'https://good.example', framework: 'ccpa' });
    expect(byId(good, 'do-not-sell').status).toBe('pass');
    expect(good.score).toBeGreaterThanOrEqual(90);
  });

  it('GDPR gets prior-consent and portability wording', () => {
    const report = analyseHtml(BAD_HTML, { url: 'http://bad.example', framework: 'gdpr' });
    expect(byId(report, 'cookie-consent').why).toContain('prior opt-in consent');
    expect(byId(report, 'cookie-consent').fix).toContain('prior consent');
    expect(byId(report, 'data-rights').why).toContain('portability');
    expect(byId(report, 'data-rights').finding).toContain('portability');
    expect(byId(report, 'contact-details').why).toContain('data protection officer');
    expect(byId(report, 'childrens-data').why).toContain('13 to 16');
  });

  it('NDPA still works as its own framework', () => {
    const report = analyseHtml(SAMPLE_HTML, {
      url: SAMPLE_URL,
      source: 'sample',
      framework: 'ndpa',
    });
    expect(report.frameworkLabel).toBe('Nigeria NDPA');
    expect(byId(report, 'do-not-sell').status).toBe('not-applicable');
    expect(byId(report, 'data-rights').why).toContain('withdraw consent');
    expect(reportSummaryText(report)).toContain('Framework: Nigeria NDPA');
  });

  it('every finding names the frameworks it relates to', () => {
    const report = analyseHtml(GOOD_HTML, { url: 'https://good.example', framework: 'lgpd' });
    for (const check of report.checks) {
      expect(check.frameworks.length).toBeGreaterThan(0);
    }
    expect(byId(report, 'privacy-policy').frameworks).toContain('GDPR');
    expect(byId(report, 'privacy-policy').frameworks).toContain('DPDP Act');
  });

  it('checklist questions adapt to the framework', () => {
    const globalIds = checklistQuestions('global').map((q) => q.id);
    const ccpaIds = checklistQuestions('ccpa').map((q) => q.id);
    expect(globalIds).not.toContain('do-not-sell');
    expect(ccpaIds).toContain('do-not-sell');
    const ccpa = reportFromChecklist('', {}, 'ccpa');
    expect(ccpa.counts.notApplicable).toBe(0);
    expect(ccpa.counts.warning).toBe(CHECK_DEFS.length);
  });

  it('officer expectation changes the contact verdict', () => {
    const html = '<html><body><a href="mailto:hi@x.example">hi@x.example</a></body></html>';
    const global = analyseHtml(html, { url: 'https://x.example', framework: 'global' });
    const popia = analyseHtml(html, { url: 'https://x.example', framework: 'popia' });
    expect(byId(global, 'contact-details').status).toBe('pass');
    expect(byId(popia, 'contact-details').status).toBe('warning');
    expect(byId(popia, 'contact-details').finding).toContain('information officer');
  });
});
