import {
  FRAMEWORKS,
  frameworkProfile,
  type FrameworkId,
  type FrameworkProfile,
} from './frameworks';
import type { CheckResult, CheckStatus, Report, ReportSource, TrackerFinding } from './types';

export { FRAMEWORKS, frameworkProfile };
export type { FrameworkId, FrameworkProfile };

/**
 * The privacy first-check rules, in one place, worldwide.
 *
 * Scoring is deliberately boring and transparent:
 * every check has a weight, pass earns the full weight, warning earns
 * half, fail earns zero. A framework-specific check that does not apply
 * (the California do-not-sell check elsewhere) is shown as not
 * applicable and excluded, and the score is normalised over the
 * applicable weights so every framework still scores out of 100.
 * The Python backend in server/app/checks.py mirrors these rules so a
 * URL scan and a pasted-HTML check agree with each other.
 */

interface CheckDef {
  id: string;
  group: string;
  title: string;
  weight: number;
  why: string;
  fix: string;
}

export const CHECK_DEFS: CheckDef[] = [
  {
    id: 'https',
    group: 'Connection',
    title: 'Secure connection (HTTPS)',
    weight: 10,
    why: 'Privacy laws everywhere expect appropriate technical measures to keep personal data safe. Anything typed into a plain HTTP page travels in the open.',
    fix: 'Turn on the free SSL certificate from your host, force HTTPS redirects, and update old http:// links.',
  },
  {
    id: 'privacy-policy',
    group: 'Transparency',
    title: 'Privacy policy page linked',
    weight: 14,
    why: 'People must be told who is collecting their data and why, before or at the point of collection. A linked privacy policy is where that notice lives.',
    fix: 'Publish a privacy policy page and link it in the footer of every page, not only on the homepage.',
  },
  {
    id: 'cookie-consent',
    group: 'Transparency',
    title: 'Cookie consent notice',
    weight: 10,
    why: 'Cookies that track people for marketing or analytics are personal data processing. Visitors should be told and given a real choice, not a notice that only says OK.',
    fix: 'Add a consent banner that lets visitors accept or reject non-essential cookies, and load trackers only after consent.',
  },
  {
    id: 'contact-details',
    group: 'Transparency',
    title: 'Contact details present',
    weight: 8,
    why: 'People have the right to reach the business holding their data. A working email address or phone number is the minimum route in.',
    fix: 'Put a monitored email address and phone number in the footer and on the privacy page.',
  },
  {
    id: 'data-rights',
    group: 'People and their rights',
    title: 'Rights mentioned',
    weight: 12,
    why: 'People have rights over their data, such as access, correction and deletion. Your notice should name the rights that apply, in words a customer understands.',
    fix: 'Add a short rights section to your privacy policy naming access, correction, deletion and withdrawal of consent, plus how to ask.',
  },
  {
    id: 'lawful-basis',
    group: 'People and their rights',
    title: 'Purpose and basis stated',
    weight: 10,
    why: 'Collecting data with no stated purpose or basis is collecting it on hope. Say why each thing is collected and what allows it.',
    fix: 'For each thing you collect, state the purpose and the lawful basis in your privacy policy, for example consent for marketing emails.',
  },
  {
    id: 'trackers',
    group: 'Tracking',
    title: 'Third-party trackers',
    weight: 10,
    why: 'Every tracker shares your visitors with another company. Session replay tools can record what people type. You are still responsible for data you hand to processors.',
    fix: 'Remove trackers you do not actively use, name the rest in your privacy policy, and gate them behind cookie consent.',
  },
  {
    id: 'do-not-sell',
    group: 'Tracking',
    title: 'Do not sell or share opt-out',
    weight: 6,
    why: 'California gives consumers the right to opt out of the sale or sharing of their personal information, and the route to do it must be easy to find.',
    fix: 'Add a clear "Do Not Sell or Share My Personal Information" link in the footer, honour browser privacy signals, and make the opt-out work without an account.',
  },
  {
    id: 'forms-privacy',
    group: 'Forms and collection',
    title: 'Privacy notice near personal-data forms',
    weight: 8,
    why: 'The moment a form asks for a name, email or phone number is the moment the notice duty bites. A footer link three scrolls away is easy to miss.',
    fix: 'Put one short line under every form saying why you need the details, with a link to the privacy policy.',
  },
  {
    id: 'email-signup',
    group: 'Forms and collection',
    title: 'Email signup signals',
    weight: 4,
    why: 'Newsletter signups need consent and a working way out. An unsubscribe route and a real business address are basic trust signals.',
    fix: 'Use double opt-in where you can, and include an unsubscribe link and your business address in every marketing email.',
  },
  {
    id: 'retention',
    group: 'Keeping data',
    title: 'Data retention mentioned',
    weight: 4,
    why: 'Personal data should not be kept longer than necessary. If you never say how long, you probably keep it forever.',
    fix: 'State a retention period per data type, for example enquiry emails deleted after 12 months, and actually delete on schedule.',
  },
  {
    id: 'childrens-data',
    group: 'Keeping data',
    title: "Children's data mentioned",
    weight: 4,
    why: 'Children get extra protection under most privacy laws. Even a service for adults should say where it stands.',
    fix: 'Add one line to your privacy policy on whether your service is for children, and how a parent can ask for a child record to be removed.',
  },
];

const DEF_BY_ID = new Map(CHECK_DEFS.map((d) => [d.id, d]));

interface TrackerSignature {
  match: string;
  name: string;
  sessionReplay?: boolean;
  privacyFriendly?: boolean;
}

/** Known script hosts. A tracker is only reported when its host is really in the page. */
export const TRACKER_SIGNATURES: TrackerSignature[] = [
  { match: 'googletagmanager.com', name: 'Google Tag Manager' },
  { match: 'google-analytics.com', name: 'Google Analytics' },
  { match: 'connect.facebook.net', name: 'Meta Pixel' },
  { match: 'static.hotjar.com', name: 'Hotjar', sessionReplay: true },
  { match: 'clarity.ms', name: 'Microsoft Clarity', sessionReplay: true },
  { match: 'fullstory.com', name: 'FullStory', sessionReplay: true },
  { match: 'mouseflow.com', name: 'Mouseflow', sessionReplay: true },
  { match: 'smartlook.com', name: 'Smartlook', sessionReplay: true },
  { match: 'luckyorange.com', name: 'Lucky Orange', sessionReplay: true },
  { match: 'cdn.mxpnl.com', name: 'Mixpanel' },
  { match: 'cdn.segment.com', name: 'Segment' },
  { match: 'js.intercomcdn.com', name: 'Intercom' },
  { match: 'client.crisp.chat', name: 'Crisp chat' },
  { match: 'embed.tawk.to', name: 'Tawk.to chat' },
  { match: 'js.hs-scripts.com', name: 'HubSpot' },
  { match: 'snap.licdn.com', name: 'LinkedIn Insight Tag' },
  { match: 'analytics.tiktok.com', name: 'TikTok Pixel' },
  { match: 'sc-static.net', name: 'Snapchat Pixel' },
  { match: 'static.ads-twitter.com', name: 'X Ads pixel' },
  { match: 'cdn.amplitude.com', name: 'Amplitude' },
  { match: 'cdn.heapanalytics.com', name: 'Heap' },
  { match: 'cdn.posthog.com', name: 'PostHog' },
  { match: 'cdn.cookielaw.org', name: 'OneTrust consent' },
  { match: 'consent.cookiebot.com', name: 'Cookiebot consent' },
  { match: 'plausible.io', name: 'Plausible Analytics', privacyFriendly: true },
  { match: 'cloudflareinsights.com', name: 'Cloudflare Web Analytics', privacyFriendly: true },
];

function pointsFor(status: CheckStatus, weight: number): number {
  if (status === 'pass') return weight;
  if (status === 'warning') return weight / 2;
  return 0;
}

const ALL_FRAMEWORK_LABELS = FRAMEWORKS.map((f) => f.shortLabel);

/** Framework-specific title, why and fix. This is where the law changes the report. */
function frameworkCopy(
  id: string,
  profile: FrameworkProfile,
): { title?: string; why?: string; fix?: string } {
  const law = profile.lawName;
  switch (id) {
    case 'privacy-policy':
      return {
        why: `Under ${law}, people must be told who is collecting their data and why, before or at the point of collection. A linked privacy policy is where that notice lives.`,
      };
    case 'cookie-consent':
      return {
        why: profile.cookieExpectation,
        fix:
          profile.cookieModel === 'opt-out'
            ? 'Add a clear cookie and privacy choices route, link the do-not-sell or share opt-out from the footer, and honour browser privacy signals.'
            : profile.cookieModel === 'prior-consent'
              ? 'Add a consent banner that lets visitors accept or reject non-essential cookies with equal ease, and load trackers only after prior consent.'
              : 'Add a consent banner that lets visitors accept or reject non-essential cookies, and load trackers only after consent.',
      };
    case 'contact-details':
      return profile.officerLabel
        ? {
            why: `People have the right to reach the business holding their data. Under ${law} the notice should also name the ${profile.officerLabel} or how to reach them.`,
            fix: `Put a monitored email address and phone number in the footer and on the privacy page, and name the ${profile.officerLabel} or their contact route.`,
          }
        : {
            why: `People must have a clear way to reach the business and make a privacy request under ${law}. A working email address or phone number is the minimum route in.`,
          };
    case 'data-rights':
      return {
        title: profile.rightsTitle,
        why: `Under ${law}, the notice should name these rights in plain words: ${profile.expectedRights.join(', ')}.`,
        fix: `Add a short rights section to your privacy policy naming ${profile.expectedRights.join(', ')}, plus how to ask and how long an answer takes.`,
      };
    case 'lawful-basis':
      return {
        title: profile.basisTitle,
        why:
          profile.id === 'ccpa'
            ? 'California notices must state the categories of personal information collected and the purposes for each. Collecting first and explaining never is the classic gap.'
            : profile.id === 'pipeda'
              ? 'PIPEDA starts with identified purposes and meaningful consent. If the purpose is not stated before collection, the consent is not meaningful.'
              : profile.id === 'dpdp'
                ? 'The DPDP Act is consent based: the notice must state the personal data collected and the purpose, in clear language, before consent is taken.'
                : `Under ${law}, each use of personal data needs a stated purpose and a lawful basis such as consent, contract or legitimate interests.`,
      };
    case 'trackers':
      return {
        why: `Every tracker shares your visitors with another company, and session replay tools can record what people type. ${profile.transferNote}`,
      };
    case 'childrens-data':
      return { why: profile.childrenNote };
    default:
      return {};
  }
}

function makeCheck(
  id: string,
  status: CheckStatus,
  finding: string,
  frameworkId: FrameworkId = 'global',
): CheckResult {
  const def = DEF_BY_ID.get(id);
  if (!def) throw new Error(`Unknown check: ${id}`);
  const profile = frameworkProfile(frameworkId);
  const copy = frameworkCopy(id, profile);
  return {
    id: def.id,
    group: def.group,
    title: copy.title ?? def.title,
    status,
    weight: def.weight,
    points: pointsFor(status, def.weight),
    finding,
    why: copy.why ?? def.why,
    fix: copy.fix ?? def.fix,
    frameworks: id === 'do-not-sell' ? ['CCPA/CPRA'] : [...ALL_FRAMEWORK_LABELS],
  };
}

/** Score out of 100 over applicable checks. Not-applicable checks are excluded. */
export function scoreChecks(checks: CheckResult[]): number {
  const applicable = checks.filter((c) => c.status !== 'not-applicable');
  const totalWeight = applicable.reduce((sum, c) => sum + c.weight, 0);
  if (totalWeight === 0) return 0;
  const earned = applicable.reduce((sum, c) => sum + c.points, 0);
  return Math.round((earned / totalWeight) * 100);
}

function buildReport(
  url: string,
  source: ReportSource,
  checks: CheckResult[],
  trackers: TrackerFinding[],
  notes: string[],
  frameworkId: FrameworkId = 'global',
): Report {
  const counts = { pass: 0, warning: 0, fail: 0, notApplicable: 0 };
  for (const c of checks) {
    if (c.status === 'not-applicable') counts.notApplicable += 1;
    else counts[c.status] += 1;
  }
  const profile = frameworkProfile(frameworkId);
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    url,
    source,
    framework: profile.id,
    frameworkLabel: profile.label,
    createdAt: new Date().toISOString(),
    score: scoreChecks(checks),
    checks,
    trackers,
    counts,
    notes,
  };
}

/** Fix list: failures first, then warnings, heaviest checks first inside each band. */
export function fixList(report: Report): CheckResult[] {
  const rank: Record<CheckStatus, number> = { fail: 0, warning: 1, pass: 2, 'not-applicable': 3 };
  return report.checks
    .filter((c) => c.status === 'fail' || c.status === 'warning')
    .sort((a, b) => rank[a.status] - rank[b.status] || b.weight - a.weight);
}

export function reportSummaryText(report: Report): string {
  const lines: string[] = [
    `Privacy website first check for ${report.url || 'pasted page'}`,
    `Framework: ${report.frameworkLabel}`,
    `Score: ${report.score} out of 100 (${report.counts.pass} pass, ${report.counts.warning} warning, ${report.counts.fail} fail)`,
    '',
    'Fix first:',
  ];
  const fixes = fixList(report);
  if (fixes.length === 0) lines.push('- Nothing flagged by this first check. Keep it that way.');
  for (const c of fixes) {
    lines.push(`- [${c.status.toUpperCase()}] ${c.title}: ${c.finding}`);
    lines.push(`  Fix: ${c.fix}`);
  }
  if (report.trackers.length > 0) {
    lines.push('', `Trackers found: ${report.trackers.map((t) => t.name).join(', ')}`);
  }
  lines.push(
    '',
    'Educational first check only. Not legal advice and not certification under any law.',
    'Checked with the Privacy Website Checker by Tawfeeqoh Hamzat.',
  );
  return lines.join('\n');
}

/* ---------------- HTML analysis (no DOM, so it runs in tests too) ---------------- */

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function attrValues(html: string, tag: string, attr: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*\\b${attr}\\s*=\\s*["']([^"']+)["']`, 'gi');
  const values: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) values.push(m[1]);
  return values;
}

function anchors(html: string): { href: string; text: string }[] {
  const re = /<a\b[^>]*\bhref\s*=\s*["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const out: { href: string; text: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    out.push({ href: m[1], text: stripTags(m[2]).toLowerCase() });
  }
  return out;
}

export function detectTrackers(html: string): TrackerFinding[] {
  const sources = [...attrValues(html, 'script', 'src'), ...attrValues(html, 'img', 'src')];
  const found = new Map<string, TrackerFinding>();
  for (const src of sources) {
    const lower = src.toLowerCase();
    for (const sig of TRACKER_SIGNATURES) {
      if (lower.includes(sig.match) && !found.has(sig.name)) {
        let host = sig.match;
        try {
          host = new URL(src.startsWith('//') ? `https:${src}` : src).hostname;
        } catch {
          host = sig.match;
        }
        found.set(sig.name, {
          name: sig.name,
          host,
          sessionReplay: Boolean(sig.sessionReplay),
          privacyFriendly: Boolean(sig.privacyFriendly),
        });
      }
    }
  }
  return [...found.values()];
}

const RIGHTS_TERMS: { label: string; terms: string[] }[] = [
  { label: 'access', terms: ['right to access', 'access your data', 'access your personal'] },
  { label: 'correction', terms: ['rectification', 'correct your', 'correction of'] },
  { label: 'deletion', terms: ['erasure', 'delete your data', 'deletion of your', 'right to be forgotten'] },
  { label: 'portability', terms: ['portability'] },
  { label: 'objection', terms: ['right to object', 'object to the processing'] },
  { label: 'withdraw consent', terms: ['withdraw consent', 'withdraw your consent'] },
  { label: 'know', terms: ['right to know', 'know what personal information'] },
  { label: 'opt out', terms: ['opt out of the sale', 'opt-out of sale', 'do not sell', 'do not share my'] },
  { label: 'limit sensitive', terms: ['limit the use of my sensitive', 'limit use of sensitive'] },
  { label: 'confirmation', terms: ['confirmation of the existence', 'confirm whether we process'] },
  { label: 'information on sharing', terms: ['information about sharing', 'who we share', 'entities with which'] },
  { label: 'revoke consent', terms: ['revoke consent', 'revocation of consent'] },
  { label: 'challenge compliance', terms: ['challenge compliance', 'challenge our compliance'] },
  { label: 'restriction', terms: ['restriction of processing', 'restrict processing'] },
  { label: 'grievance', terms: ['grievance', 'grievance officer', 'grievance redressal'] },
  { label: 'nominate', terms: ['nominate another person', 'right to nominate'] },
];

export interface AnalyseOptions {
  url?: string;
  source?: ReportSource;
  framework?: FrameworkId;
  /** Extra page text, for example the privacy policy page fetched by the backend. */
  extraText?: string;
  notes?: string[];
}

export function analyseHtml(html: string, options: AnalyseOptions = {}): Report {
  const url = (options.url ?? '').trim();
  const source = options.source ?? 'paste';
  const frameworkId = options.framework ?? 'global';
  const profile = frameworkProfile(frameworkId);
  const notes = [...(options.notes ?? [])];
  const text = `${stripTags(html)} ${options.extraText ?? ''}`.toLowerCase();
  const rawLower = html.toLowerCase();
  const links = anchors(html);
  const trackers = detectTrackers(html);
  const checks: CheckResult[] = [];
  const mc = (id: string, status: CheckStatus, finding: string) =>
    makeCheck(id, status, finding, frameworkId);

  // HTTPS
  if (!url) {
    checks.push(
      mc('https', 'warning', 'No site address was given, so the connection type could not be confirmed from pasted HTML alone.'),
    );
  } else if (url.toLowerCase().startsWith('https://')) {
    checks.push(mc('https', 'pass', 'The site address uses HTTPS, so data typed into the page is encrypted in transit.'));
  } else {
    checks.push(mc('https', 'fail', 'The site address does not use HTTPS. Form details can be read while they travel.'));
  }

  // Privacy policy link
  const privacyLink = links.find(
    (l) => l.href.toLowerCase().includes('privacy') || l.text.includes('privacy'),
  );
  if (privacyLink) {
    checks.push(mc('privacy-policy', 'pass', `A privacy policy is linked from the page (${privacyLink.href}).`));
  } else if (text.includes('privacy policy') || text.includes('privacy notice')) {
    checks.push(mc('privacy-policy', 'warning', 'A privacy policy is mentioned in the text, but no link to it was found on this page.'));
  } else {
    checks.push(mc('privacy-policy', 'fail', 'No privacy policy link or mention was found on this page.'));
  }

  // Cookie consent
  const consentTool = /(cookiebot|onetrust|cookieyes|termly|iubenda|complianz|cookielaw)/.test(rawLower);
  const choiceWords =
    text.includes('cookie') &&
    /(reject|preferences|manage|only necessary|opt out|opt-out|privacy choices)/.test(text);
  const acceptOnly =
    text.includes('cookie') && /(accept|allow all|got it|\bok\b)/.test(text) && !choiceWords;
  if (consentTool || choiceWords) {
    checks.push(
      mc(
        'cookie-consent',
        'pass',
        profile.cookieModel === 'opt-out'
          ? 'A cookie or privacy choices route was found. Confirm it honours opt-outs and browser privacy signals.'
          : 'A cookie consent notice with a real choice was found on the page. Confirm trackers wait for consent.',
      ),
    );
  } else if (acceptOnly) {
    checks.push(
      mc(
        'cookie-consent',
        'warning',
        profile.cookieModel === 'prior-consent'
          ? 'A cookie notice was found, but no reject or preferences choice. Prior-consent regimes expect rejecting to be as easy as accepting.'
          : 'A cookie notice was found, but no clear opt-out or preferences route.',
      ),
    );
  } else if (trackers.some((t) => !t.privacyFriendly)) {
    checks.push(
      mc('cookie-consent', 'fail', 'Tracking scripts load on this page, but no cookie consent notice was found.'),
    );
  } else if (text.includes('cookie')) {
    checks.push(mc('cookie-consent', 'warning', 'Cookies are mentioned, but no clear accept or reject choice was found.'));
  } else {
    checks.push(mc('cookie-consent', 'warning', 'No cookie consent notice was found. That is only safe if the site truly sets no non-essential cookies.'));
  }

  // Contact details
  const hasMailto = links.some((l) => l.href.toLowerCase().startsWith('mailto:'));
  const hasTel = links.some((l) => l.href.toLowerCase().startsWith('tel:'));
  const hasEmailText = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.test(text);
  const hasContactLink = links.some((l) => l.href.toLowerCase().includes('contact') || l.text === 'contact');
  const officerNamed =
    /(data protection officer|privacy officer|information officer|grievance officer|encarregado|dpo\b)/.test(text);
  if ((hasMailto || hasTel || hasEmailText) && (!profile.officerLabel || officerNamed)) {
    checks.push(
      mc(
        'contact-details',
        'pass',
        officerNamed
          ? 'A direct contact route is visible and a privacy officer role is named.'
          : 'A direct email or phone contact route is visible on the page.',
      ),
    );
  } else if (hasMailto || hasTel || hasEmailText) {
    checks.push(
      mc(
        'contact-details',
        'warning',
        `A direct contact route is visible, but no ${profile.officerLabel} is named. ${profile.shortLabel} notices should name that role or how to reach it.`,
      ),
    );
  } else if (hasContactLink) {
    checks.push(mc('contact-details', 'warning', 'There is a contact page link, but no direct email or phone number on this page.'));
  } else {
    checks.push(mc('contact-details', 'fail', 'No email address, phone number or contact link was found.'));
  }

  // Data subject rights
  const rightsFound = RIGHTS_TERMS.filter((r) => r.terms.some((t) => text.includes(t))).map((r) => r.label);
  const expectedFound = profile.expectedRights.filter((r) => rightsFound.includes(r));
  const missingKey = profile.keyRights.filter((r) => !rightsFound.includes(r));
  const rightsGeneric =
    text.includes('data subject rights') || text.includes('your rights') || text.includes('consumer rights');
  if (expectedFound.length >= 3 && missingKey.length === 0) {
    checks.push(
      mc('data-rights', 'pass', `Rights named for ${profile.shortLabel} include: ${expectedFound.join(', ')}.`),
    );
  } else if (rightsFound.length >= 1 || rightsGeneric) {
    const named = rightsFound.length > 0 ? ` Named so far: ${rightsFound.join(', ')}.` : '';
    const missing =
      missingKey.length > 0
        ? ` Still missing for ${profile.shortLabel}: ${missingKey.join(', ')}.`
        : ` Expected under ${profile.shortLabel}: ${profile.expectedRights.join(', ')}.`;
    checks.push(mc('data-rights', 'warning', `Rights are mentioned only briefly.${named}${missing}`));
  } else {
    checks.push(
      mc(
        'data-rights',
        'fail',
        `No ${profile.shortLabel} rights were found. Expected: ${profile.expectedRights.join(', ')}.`,
      ),
    );
  }

  // Lawful basis and purpose
  const basisTerms = ['lawful basis', 'legal basis', 'legitimate interest', 'performance of a contract', 'legal obligation', 'categories of personal information', 'identified purposes', 'meaningful consent'];
  const purposeTerms = ['purpose of', 'purposes for which', 'we collect', 'we use your', 'why we collect'];
  const hasBasis = basisTerms.some((t) => text.includes(t));
  const hasPurpose = purposeTerms.some((t) => text.includes(t));
  if (hasBasis && hasPurpose) {
    checks.push(mc('lawful-basis', 'pass', `The page states both a purpose for collecting data and a basis that fits ${profile.shortLabel}.`));
  } else if (hasBasis || hasPurpose || text.includes('consent')) {
    checks.push(mc('lawful-basis', 'warning', `Purpose or consent is mentioned, but the full ${profile.shortLabel} basis for each use was not found.`));
  } else {
    checks.push(mc('lawful-basis', 'fail', `No purpose or basis for collecting personal data was found for ${profile.shortLabel}.`));
  }

  // Trackers
  const replay = trackers.filter((t) => t.sessionReplay);
  const ordinary = trackers.filter((t) => !t.sessionReplay && !t.privacyFriendly);
  if (replay.length > 0) {
    checks.push(
      mc(
        'trackers',
        'fail',
        `Session replay tooling found: ${replay.map((t) => t.name).join(', ')}. These can record clicks, scrolling and sometimes typed text.`,
      ),
    );
  } else if (ordinary.length >= 3) {
    checks.push(
      mc('trackers', 'warning', `${ordinary.length} third-party trackers found: ${ordinary.map((t) => t.name).join(', ')}.`),
    );
  } else if (ordinary.length >= 1) {
    checks.push(
      mc('trackers', 'warning', `Third-party tracker found: ${ordinary.map((t) => t.name).join(', ')}. Make sure it is named in the privacy policy and gated by consent.`),
    );
  } else if (trackers.length > 0) {
    checks.push(mc('trackers', 'pass', `Only privacy-friendly analytics found: ${trackers.map((t) => t.name).join(', ')}.`));
  } else {
    checks.push(mc('trackers', 'pass', 'No known third-party tracking scripts were found in the page source.'));
  }

  // California do-not-sell or share opt-out. Not applicable elsewhere.
  if (!profile.doNotSellApplies) {
    checks.push(
      mc(
        'do-not-sell',
        'not-applicable',
        `Not applicable under ${profile.label}. This check only applies to California CCPA/CPRA, so it is excluded from the score.`,
      ),
    );
  } else {
    const optOutRoute =
      /(do not sell|do not share|your privacy choices|opt out of the sale|opt-out of sale|limit the use of my sensitive)/.test(
        text,
      ) || links.some((l) => /(do-not-sell|privacy-choices|opt-out)/.test(l.href.toLowerCase()));
    if (optOutRoute) {
      checks.push(mc('do-not-sell', 'pass', 'A do-not-sell or share opt-out route is visible. Confirm it works without an account and honours browser privacy signals.'));
    } else if (trackers.some((t) => !t.privacyFriendly)) {
      checks.push(mc('do-not-sell', 'fail', 'Advertising or analytics trackers load here, which can count as sale or sharing in California, but no do-not-sell or share opt-out route was found.'));
    } else {
      checks.push(mc('do-not-sell', 'warning', 'No do-not-sell or share opt-out route was found. That is only safe if the business truly does not sell or share personal information.'));
    }
  }

  // Forms collecting personal data
  const formBlocks = html.match(/<form[\s\S]*?<\/form>/gi) ?? [];
  const personalForms = formBlocks.filter((form) => {
    const f = form.toLowerCase();
    return (
      /type\s*=\s*["'](email|tel|password)["']/.test(f) ||
      /name\s*=\s*["'][^"']*(email|phone|name|password|address)[^"']*["']/.test(f) ||
      /(your name|full name|phone number|email address)/.test(stripTags(form).toLowerCase())
    );
  });
  if (personalForms.length === 0) {
    checks.push(mc('forms-privacy', 'pass', 'No form collecting personal data was found on this page.'));
  } else {
    const noticeNearForm = personalForms.some((form) => stripTags(form).toLowerCase().includes('privacy'));
    if (noticeNearForm) {
      checks.push(mc('forms-privacy', 'pass', 'A privacy notice sits inside or beside the personal-data form.'));
    } else if (privacyLink) {
      checks.push(
        mc('forms-privacy', 'warning', 'A form collects personal data and a privacy policy is linked somewhere on the page, but no privacy line sits near the form itself.'),
      );
    } else {
      checks.push(mc('forms-privacy', 'fail', 'A form collects personal data with no privacy notice near it and no privacy policy link on the page.'));
    }
  }

  // Email signup signals
  const signupForm = formBlocks.some((form) => {
    const f = stripTags(form).toLowerCase();
    return /(newsletter|subscribe|mailing list|join our list)/.test(f) && /type\s*=\s*["']email["']/.test(form.toLowerCase());
  });
  if (!signupForm) {
    checks.push(mc('email-signup', 'pass', 'No newsletter or email signup form was found on this page.'));
  } else if (text.includes('unsubscribe')) {
    checks.push(mc('email-signup', 'pass', 'An email signup form is present and unsubscribe is mentioned.'));
  } else {
    checks.push(mc('email-signup', 'warning', 'An email signup form is present, but unsubscribe and business address signals were not found on the page.'));
  }

  // Retention
  if (/(retention|retain your|keep your data for|stored for|delete after|deleted after)/.test(text)) {
    checks.push(mc('retention', 'pass', 'How long data is kept is mentioned.'));
  } else {
    checks.push(mc('retention', 'warning', 'No data retention period was found. This often lives in the privacy policy, so confirm it is stated there.'));
  }

  // Children's data: warning only, never a fail, because many services are adult-only.
  if (/(children|child|minor|parental|under 13|under 16|under 18)/.test(text)) {
    checks.push(mc('childrens-data', 'pass', "Children's data or age limits are mentioned."));
  } else {
    checks.push(mc('childrens-data', 'warning', "No mention of children's data was found. One clear line in the privacy policy covers this."));
  }

  if (source === 'paste') {
    notes.push('Checked from pasted HTML for one page. Rights, retention and lawful basis often live on the privacy policy page, so a warning here means confirm it there.');
  }
  return buildReport(url, source, checks, trackers, notes, frameworkId);
}

/* ---------------- Manual checklist mode ---------------- */

export type ChecklistAnswer = 'yes' | 'no' | 'unsure';
export type ChecklistAnswers = Record<string, ChecklistAnswer>;

export interface ChecklistQuestion {
  id: string;
  question: string;
  hint: string;
}

/** Checklist questions adapt to the framework, like the report does. */
export function checklistQuestions(frameworkId: FrameworkId = 'global'): ChecklistQuestion[] {
  const profile = frameworkProfile(frameworkId);
  const questions: ChecklistQuestion[] = [
    { id: 'https', question: 'Does your site address start with https:// and show a padlock?', hint: 'Check the address bar on your phone.' },
    { id: 'privacy-policy', question: 'Is a privacy policy page linked in the footer of every page?', hint: 'Not only on the homepage.' },
    {
      id: 'cookie-consent',
      question:
        profile.cookieModel === 'opt-out'
          ? 'Can California visitors find and use an opt-out for sale or sharing?'
          : profile.cookieModel === 'prior-consent'
            ? 'Do trackers wait for consent, and can visitors reject as easily as accept?'
            : 'Can visitors reject non-essential cookies, not only accept?',
      hint:
        profile.cookieModel === 'opt-out'
          ? 'Including browser privacy signals, not only a banner.'
          : 'A banner with only an OK button does not count.',
    },
    {
      id: 'contact-details',
      question: profile.officerLabel
        ? `Is a monitored contact visible, and is the ${profile.officerLabel} named?`
        : 'Is a monitored email or phone number visible on the site?',
      hint: 'Somewhere a customer can actually reach you.',
    },
    {
      id: 'data-rights',
      question: `Does your privacy policy name the ${profile.shortLabel} rights: ${profile.expectedRights.join(', ')}?`,
      hint: 'In plain words, with how to ask.',
    },
    {
      id: 'lawful-basis',
      question:
        profile.id === 'ccpa'
          ? 'Does the notice state the categories collected and the purpose for each?'
          : profile.id === 'pipeda'
            ? 'Are purposes identified before collection, with meaningful consent?'
            : profile.id === 'dpdp'
              ? 'Does the notice state the data and purpose clearly before consent?'
              : 'Does it state why you collect each type of data and on what basis?',
      hint: 'Consent, contract, legal obligation, legitimate interests, as they apply.',
    },
    { id: 'trackers', question: 'Have you listed every analytics, pixel and chat tool in the policy?', hint: 'Google Analytics, Meta Pixel, Hotjar, chat widgets and friends.' },
  ];
  if (profile.doNotSellApplies) {
    questions.push({
      id: 'do-not-sell',
      question: 'Is a "Do Not Sell or Share My Personal Information" link in the footer?',
      hint: 'It must work without an account.',
    });
  }
  questions.push(
    { id: 'forms-privacy', question: 'Does every form have a short privacy line beside it?', hint: 'Why you need the details, plus a policy link.' },
    { id: 'email-signup', question: 'If you collect emails for marketing, can people unsubscribe easily?', hint: 'Answer yes if you have no signup form at all.' },
    { id: 'retention', question: 'Does the policy say how long you keep personal data?', hint: 'A period per data type, not forever.' },
    { id: 'childrens-data', question: "Does the policy say where you stand on children's data?", hint: profile.childrenNote },
  );
  return questions;
}

export const CHECKLIST_QUESTIONS: ChecklistQuestion[] = checklistQuestions('global');

export function reportFromChecklist(
  url: string,
  answers: ChecklistAnswers,
  frameworkId: FrameworkId = 'global',
): Report {
  const profile = frameworkProfile(frameworkId);
  const checks = CHECK_DEFS.map((def) => {
    if (def.id === 'do-not-sell' && !profile.doNotSellApplies) {
      return makeCheck(
        def.id,
        'not-applicable',
        `Not applicable under ${profile.label}. This check only applies to California CCPA/CPRA, so it is excluded from the score.`,
        frameworkId,
      );
    }
    const answer = answers[def.id] ?? 'unsure';
    if (answer === 'yes') {
      return makeCheck(def.id, 'pass', 'You confirmed this is in place. Spot-check it on the live site before relying on it.', frameworkId);
    }
    if (answer === 'no') {
      const status: CheckStatus = def.id === 'childrens-data' || def.id === 'retention' ? 'warning' : 'fail';
      return makeCheck(def.id, status, 'You confirmed this is not in place yet.', frameworkId);
    }
    return makeCheck(def.id, 'warning', 'You were not sure. Treat this as a job to verify on the live site.', frameworkId);
  });
  return buildReport(
    url.trim(),
    'checklist',
    checks,
    [],
    [
      `Built from your checklist answers for ${profile.label}, not from scanning the site. Use a URL scan or pasted HTML for evidence from the page itself.`,
    ],
    frameworkId,
  );
}
