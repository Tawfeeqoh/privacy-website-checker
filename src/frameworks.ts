/**
 * Privacy framework profiles, worldwide.
 *
 * One profile per regime the checker can report against. The profile
 * genuinely changes the report: which rights are expected, how cookie
 * consent is judged, whether a named privacy officer is expected, the
 * children and cross-border notes, and whether the California
 * do-not-sell check applies at all.
 *
 * Wording is deliberately general and educational. No fines, no article
 * numbers, no regulator claims. This is a first check, not legal advice
 * and not certification under any law.
 * The Python backend mirrors this file in server/app/frameworks.py.
 */

export type FrameworkId =
  | 'global'
  | 'gdpr'
  | 'ccpa'
  | 'ndpa'
  | 'lgpd'
  | 'pipeda'
  | 'popia'
  | 'dpdp';

export interface FrameworkProfile {
  id: FrameworkId;
  /** Selector label, for example "EU and UK GDPR". */
  label: string;
  /** Short label used in findings, for example "GDPR". */
  shortLabel: string;
  region: string;
  /** Full law name used in report copy. */
  lawName: string;
  summary: string;
  /** Rights labels this framework expects a notice to name. */
  expectedRights: string[];
  /** Rights that must be named for the rights check to pass. */
  keyRights: string[];
  rightsTitle: string;
  basisTitle: string;
  cookieModel: 'prior-consent' | 'opt-out' | 'choice';
  cookieExpectation: string;
  /** Named role expected in the notice, or null where contact routes are the point. */
  officerLabel: string | null;
  childrenNote: string;
  transferNote: string;
  doNotSellApplies: boolean;
}

export const FRAMEWORKS: FrameworkProfile[] = [
  {
    id: 'global',
    label: 'Global baseline',
    shortLabel: 'Global baseline',
    region: 'Worldwide',
    lawName: 'the common baseline shared by privacy laws worldwide',
    summary:
      'The common denominator: tell people what you collect and why, give them a real choice, name their rights, and keep data secure. Pick a specific law below when you know where your visitors are.',
    expectedRights: ['access', 'correction', 'deletion', 'objection', 'withdraw consent'],
    keyRights: [],
    rightsTitle: 'Rights mentioned',
    basisTitle: 'Purpose and basis stated',
    cookieModel: 'choice',
    cookieExpectation:
      'Visitors should be told about non-essential cookies and given a real choice, not a notice that only says OK.',
    officerLabel: null,
    childrenNote:
      'Most privacy laws give children extra protection and expect a parent or guardian to be involved. Even a service for adults should say where it stands.',
    transferNote:
      'Trackers and cloud tools often move visitor data to other countries. Name the tools you use so people can see where their data goes.',
    doNotSellApplies: false,
  },
  {
    id: 'gdpr',
    label: 'EU and UK GDPR',
    shortLabel: 'GDPR',
    region: 'European Union and United Kingdom',
    lawName: 'the EU and UK General Data Protection Regulation (GDPR)',
    summary:
      'For visitors in the EU and UK. Prior opt-in consent for non-essential cookies, a named set of rights including portability, and a data protection officer where one is required.',
    expectedRights: [
      'access',
      'correction',
      'deletion',
      'restriction',
      'portability',
      'objection',
      'withdraw consent',
    ],
    keyRights: ['portability'],
    rightsTitle: 'Data subject rights mentioned',
    basisTitle: 'Lawful basis and purpose stated',
    cookieModel: 'prior-consent',
    cookieExpectation:
      'Under GDPR-style rules, non-essential cookies need prior opt-in consent: trackers stay off until the visitor agrees, and rejecting must be as easy as accepting.',
    officerLabel: 'data protection officer',
    childrenNote:
      'GDPR gives children specific protection. The age at which a child can consent alone varies by country, broadly from 13 to 16, so the notice should state the position clearly.',
    transferNote:
      'Sending personal data outside the EU or UK needs a recognised safeguard or an adequacy route. Name your processors and where data is hosted.',
    doNotSellApplies: false,
  },
  {
    id: 'ccpa',
    label: 'California CCPA/CPRA',
    shortLabel: 'CCPA/CPRA',
    region: 'California, United States',
    lawName: 'the California Consumer Privacy Act as amended by the CPRA',
    summary:
      'For California consumers. The centre of gravity is different: know what is collected, delete or correct it, and opt out of the sale or sharing of personal information.',
    expectedRights: ['know', 'access', 'correction', 'deletion', 'opt out', 'limit sensitive'],
    keyRights: ['opt out'],
    rightsTitle: 'Consumer rights mentioned',
    basisTitle: 'Purpose and categories stated',
    cookieModel: 'opt-out',
    cookieExpectation:
      'California works on opt-out rather than prior consent: tell people what is collected and make opting out of sale or sharing, including through a browser privacy signal, easy to find and honour.',
    officerLabel: null,
    childrenNote:
      'California adds extra opt-in rules before selling or sharing the personal information of consumers under 16. A notice aimed at families should say so.',
    transferNote:
      'Sharing visitor data with advertising and analytics companies can count as a sale or sharing under California law, even when no money changes hands. Name the categories you share.',
    doNotSellApplies: true,
  },
  {
    id: 'ndpa',
    label: 'Nigeria NDPA',
    shortLabel: 'NDPA',
    region: 'Nigeria',
    lawName: 'the Nigeria Data Protection Act (NDPA)',
    summary:
      'For visitors in Nigeria. This is where the checker started: Tawfeeqoh audited 27 Nigerian business websites by hand before building it for businesses everywhere.',
    expectedRights: ['access', 'correction', 'deletion', 'objection', 'withdraw consent'],
    keyRights: ['withdraw consent'],
    rightsTitle: 'Data subject rights mentioned',
    basisTitle: 'Lawful basis and purpose stated',
    cookieModel: 'prior-consent',
    cookieExpectation:
      'Cookies that track people for marketing or analytics are personal data processing. Visitors should be told and given a real choice before tracking starts, not a notice that only says OK.',
    officerLabel: 'data protection officer',
    childrenNote:
      'The NDPA gives children extra protection and expects consent from a parent or guardian. Even a service for adults should say where it stands.',
    transferNote:
      'Moving personal data out of Nigeria has conditions under the NDPA. Name the foreign tools and processors your site hands visitor data to.',
    doNotSellApplies: false,
  },
  {
    id: 'lgpd',
    label: 'Brazil LGPD',
    shortLabel: 'LGPD',
    region: 'Brazil',
    lawName: 'Brazil\'s Lei Geral de Proteção de Dados (LGPD)',
    summary:
      'For visitors in Brazil. Rights include confirmation and access, anonymisation or deletion, portability, and information about who data is shared with.',
    expectedRights: [
      'confirmation',
      'access',
      'correction',
      'deletion',
      'portability',
      'information on sharing',
      'revoke consent',
    ],
    keyRights: ['portability'],
    rightsTitle: 'Data subject rights mentioned',
    basisTitle: 'Legal basis and purpose stated',
    cookieModel: 'prior-consent',
    cookieExpectation:
      'Non-essential cookies should wait for clear consent, with rejecting as easy as accepting and the choice recorded.',
    officerLabel: 'data protection officer (encarregado)',
    childrenNote:
      'The LGPD treats children\'s data as a best-interests question and expects specific consent from a parent or legal guardian.',
    transferNote:
      'International transfers under the LGPD need a recognised basis or safeguard. Name the processors and countries involved.',
    doNotSellApplies: false,
  },
  {
    id: 'pipeda',
    label: 'Canada PIPEDA',
    shortLabel: 'PIPEDA',
    region: 'Canada',
    lawName: 'Canada\'s Personal Information Protection and Electronic Documents Act (PIPEDA)',
    summary:
      'For visitors in Canada, where federal law applies. Identified purposes, meaningful consent, an accountable privacy officer, and the right to challenge compliance.',
    expectedRights: ['access', 'correction', 'withdraw consent', 'challenge compliance'],
    keyRights: ['challenge compliance'],
    rightsTitle: 'Individual rights mentioned',
    basisTitle: 'Identified purposes and consent stated',
    cookieModel: 'choice',
    cookieExpectation:
      'Consent in Canada must be meaningful: explain what tracking does in plain words and let people say no without losing the whole service where that is reasonable.',
    officerLabel: 'privacy officer',
    childrenNote:
      'Consent for children depends on capacity and sensitivity in Canada, so a plain statement of where the service stands matters.',
    transferNote:
      'When personal information is transferred to another organisation or country for processing, PIPEDA expects comparable protection by contract or other means. Say who processes the data.',
    doNotSellApplies: false,
  },
  {
    id: 'popia',
    label: 'South Africa POPIA',
    shortLabel: 'POPIA',
    region: 'South Africa',
    lawName: 'South Africa\'s Protection of Personal Information Act (POPIA)',
    summary:
      'For visitors in South Africa. Lawful processing conditions, data subject rights including objection, and a registered information officer.',
    expectedRights: ['access', 'correction', 'deletion', 'objection'],
    keyRights: ['objection'],
    rightsTitle: 'Data subject rights mentioned',
    basisTitle: 'Lawful basis and purpose stated',
    cookieModel: 'prior-consent',
    cookieExpectation:
      'Tracking cookies are processing of personal information. Get consent first, make rejecting easy, and do not load trackers before the choice.',
    officerLabel: 'information officer',
    childrenNote:
      'POPIA gives children extra protection and expects consent from a competent person, such as a parent or guardian.',
    transferNote:
      'Transfers of personal information outside South Africa have conditions under POPIA. Name the foreign processors your site uses.',
    doNotSellApplies: false,
  },
  {
    id: 'dpdp',
    label: 'India DPDP Act',
    shortLabel: 'DPDP Act',
    region: 'India',
    lawName: 'India\'s Digital Personal Data Protection Act (DPDP Act)',
    summary:
      'For visitors in India. Consent-based processing with a clear notice, rights to access, correct and erase, grievance redressal, and extra care for children under 18.',
    expectedRights: ['access', 'correction', 'deletion', 'grievance', 'nominate'],
    keyRights: ['grievance'],
    rightsTitle: 'Data principal rights mentioned',
    basisTitle: 'Purpose and consent stated',
    cookieModel: 'prior-consent',
    cookieExpectation:
      'Consent should be free, specific and informed, given through a clear affirmative action. Pre-ticked boxes and bundled consent do not count.',
    officerLabel: 'grievance officer',
    childrenNote:
      'The DPDP Act treats everyone under 18 as a child and expects verifiable consent from a parent or lawful guardian, with no tracking or targeted advertising aimed at children.',
    transferNote:
      'Personal data can generally be transferred outside India except to countries the government restricts, so the notice should still say where data is processed.',
    doNotSellApplies: false,
  },
];

export const FRAMEWORK_BY_ID = new Map(FRAMEWORKS.map((f) => [f.id, f]));

export function frameworkProfile(id: FrameworkId | undefined): FrameworkProfile {
  return FRAMEWORK_BY_ID.get(id ?? 'global') ?? FRAMEWORKS[0];
}

export function isFrameworkId(value: unknown): value is FrameworkId {
  return typeof value === 'string' && FRAMEWORK_BY_ID.has(value as FrameworkId);
}
