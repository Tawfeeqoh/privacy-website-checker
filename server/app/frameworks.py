"""Privacy framework profiles, worldwide. Mirrors src/frameworks.ts.

Educational and general on purpose: no fines, no article numbers, no
regulator claims. A first check, not legal advice or certification.
"""

from __future__ import annotations

FRAMEWORKS = [{'id': 'global',
  'label': 'Global baseline',
  'short_label': 'Global baseline',
  'region': 'Worldwide',
  'law_name': 'the common baseline shared by privacy laws worldwide',
  'summary': 'The common denominator: tell people what you collect and why, give them a real '
             'choice, name their rights, and keep data secure. Pick a specific law below when you '
             'know where your visitors are.',
  'expected_rights': ['access', 'correction', 'deletion', 'objection', 'withdraw consent'],
  'key_rights': [],
  'rights_title': 'Rights mentioned',
  'basis_title': 'Purpose and basis stated',
  'cookie_model': 'choice',
  'cookie_expectation': 'Visitors should be told about non-essential cookies and given a real '
                        'choice, not a notice that only says OK.',
  'officer_label': None,
  'children_note': 'Most privacy laws give children extra protection and expect a parent or '
                   'guardian to be involved. Even a service for adults should say where it stands.',
  'transfer_note': 'Trackers and cloud tools often move visitor data to other countries. Name the '
                   'tools you use so people can see where their data goes.',
  'do_not_sell_applies': False},
 {'id': 'gdpr',
  'label': 'EU and UK GDPR',
  'short_label': 'GDPR',
  'region': 'European Union and United Kingdom',
  'law_name': 'the EU and UK General Data Protection Regulation (GDPR)',
  'summary': 'For visitors in the EU and UK. Prior opt-in consent for non-essential cookies, a '
             'named set of rights including portability, and a data protection officer where one '
             'is required.',
  'expected_rights': ['access',
                      'correction',
                      'deletion',
                      'restriction',
                      'portability',
                      'objection',
                      'withdraw consent'],
  'key_rights': ['portability'],
  'rights_title': 'Data subject rights mentioned',
  'basis_title': 'Lawful basis and purpose stated',
  'cookie_model': 'prior-consent',
  'cookie_expectation': 'Under GDPR-style rules, non-essential cookies need prior opt-in consent: '
                        'trackers stay off until the visitor agrees, and rejecting must be as easy '
                        'as accepting.',
  'officer_label': 'data protection officer',
  'children_note': 'GDPR gives children specific protection. The age at which a child can consent '
                   'alone varies by country, broadly from 13 to 16, so the notice should state the '
                   'position clearly.',
  'transfer_note': 'Sending personal data outside the EU or UK needs a recognised safeguard or an '
                   'adequacy route. Name your processors and where data is hosted.',
  'do_not_sell_applies': False},
 {'id': 'ccpa',
  'label': 'California CCPA/CPRA',
  'short_label': 'CCPA/CPRA',
  'region': 'California, United States',
  'law_name': 'the California Consumer Privacy Act as amended by the CPRA',
  'summary': 'For California consumers. The centre of gravity is different: know what is '
             'collected, delete or correct it, and opt out of the sale or sharing of personal '
             'information.',
  'expected_rights': ['know', 'access', 'correction', 'deletion', 'opt out', 'limit sensitive'],
  'key_rights': ['opt out'],
  'rights_title': 'Consumer rights mentioned',
  'basis_title': 'Purpose and categories stated',
  'cookie_model': 'opt-out',
  'cookie_expectation': 'California works on opt-out rather than prior consent: tell people what '
                        'is collected and make opting out of sale or sharing, including through a '
                        'browser privacy signal, easy to find and honour.',
  'officer_label': None,
  'children_note': 'California adds extra opt-in rules before selling or sharing the personal '
                   'information of consumers under 16. A notice aimed at families should say so.',
  'transfer_note': 'Sharing visitor data with advertising and analytics companies can count as a '
                   'sale or sharing under California law, even when no money changes hands. Name '
                   'the categories you share.',
  'do_not_sell_applies': True},
 {'id': 'ndpa',
  'label': 'Nigeria NDPA',
  'short_label': 'NDPA',
  'region': 'Nigeria',
  'law_name': 'the Nigeria Data Protection Act (NDPA)',
  'summary': 'For visitors in Nigeria. This is where the checker started: Tawfeeqoh audited 27 '
             'Nigerian business websites by hand before building it for businesses everywhere.',
  'expected_rights': ['access', 'correction', 'deletion', 'objection', 'withdraw consent'],
  'key_rights': ['withdraw consent'],
  'rights_title': 'Data subject rights mentioned',
  'basis_title': 'Lawful basis and purpose stated',
  'cookie_model': 'prior-consent',
  'cookie_expectation': 'Cookies that track people for marketing or analytics are personal data '
                        'processing. Visitors should be told and given a real choice before '
                        'tracking starts, not a notice that only says OK.',
  'officer_label': 'data protection officer',
  'children_note': 'The NDPA gives children extra protection and expects consent from a parent or '
                   'guardian. Even a service for adults should say where it stands.',
  'transfer_note': 'Moving personal data out of Nigeria has conditions under the NDPA. Name the '
                   'foreign tools and processors your site hands visitor data to.',
  'do_not_sell_applies': False},
 {'id': 'lgpd',
  'label': 'Brazil LGPD',
  'short_label': 'LGPD',
  'region': 'Brazil',
  'law_name': "Brazil's Lei Geral de Proteção de Dados (LGPD)",
  'summary': 'For visitors in Brazil. Rights include confirmation and access, anonymisation or '
             'deletion, portability, and information about who data is shared with.',
  'expected_rights': ['confirmation',
                      'access',
                      'correction',
                      'deletion',
                      'portability',
                      'information on sharing',
                      'revoke consent'],
  'key_rights': ['portability'],
  'rights_title': 'Data subject rights mentioned',
  'basis_title': 'Legal basis and purpose stated',
  'cookie_model': 'prior-consent',
  'cookie_expectation': 'Non-essential cookies should wait for clear consent, with rejecting as '
                        'easy as accepting and the choice recorded.',
  'officer_label': 'data protection officer (encarregado)',
  'children_note': "The LGPD treats children's data as a best-interests question and expects "
                   'specific consent from a parent or legal guardian.',
  'transfer_note': 'International transfers under the LGPD need a recognised basis or safeguard. '
                   'Name the processors and countries involved.',
  'do_not_sell_applies': False},
 {'id': 'pipeda',
  'label': 'Canada PIPEDA',
  'short_label': 'PIPEDA',
  'region': 'Canada',
  'law_name': "Canada's Personal Information Protection and Electronic Documents Act (PIPEDA)",
  'summary': 'For visitors in Canada, where federal law applies. Identified purposes, meaningful '
             'consent, an accountable privacy officer, and the right to challenge compliance.',
  'expected_rights': ['access', 'correction', 'withdraw consent', 'challenge compliance'],
  'key_rights': ['challenge compliance'],
  'rights_title': 'Individual rights mentioned',
  'basis_title': 'Identified purposes and consent stated',
  'cookie_model': 'choice',
  'cookie_expectation': 'Consent in Canada must be meaningful: explain what tracking does in plain '
                        'words and let people say no without losing the whole service where that '
                        'is reasonable.',
  'officer_label': 'privacy officer',
  'children_note': 'Consent for children depends on capacity and sensitivity in Canada, so a plain '
                   'statement of where the service stands matters.',
  'transfer_note': 'When personal information is transferred to another organisation or country '
                   'for processing, PIPEDA expects comparable protection by contract or other '
                   'means. Say who processes the data.',
  'do_not_sell_applies': False},
 {'id': 'popia',
  'label': 'South Africa POPIA',
  'short_label': 'POPIA',
  'region': 'South Africa',
  'law_name': "South Africa's Protection of Personal Information Act (POPIA)",
  'summary': 'For visitors in South Africa. Lawful processing conditions, data subject rights '
             'including objection, and a registered information officer.',
  'expected_rights': ['access', 'correction', 'deletion', 'objection'],
  'key_rights': ['objection'],
  'rights_title': 'Data subject rights mentioned',
  'basis_title': 'Lawful basis and purpose stated',
  'cookie_model': 'prior-consent',
  'cookie_expectation': 'Tracking cookies are processing of personal information. Get consent '
                        'first, make rejecting easy, and do not load trackers before the choice.',
  'officer_label': 'information officer',
  'children_note': 'POPIA gives children extra protection and expects consent from a competent '
                   'person, such as a parent or guardian.',
  'transfer_note': 'Transfers of personal information outside South Africa have conditions under '
                   'POPIA. Name the foreign processors your site uses.',
  'do_not_sell_applies': False},
 {'id': 'dpdp',
  'label': 'India DPDP Act',
  'short_label': 'DPDP Act',
  'region': 'India',
  'law_name': "India's Digital Personal Data Protection Act (DPDP Act)",
  'summary': 'For visitors in India. Consent-based processing with a clear notice, rights to '
             'access, correct and erase, grievance redressal, and extra care for children under '
             '18.',
  'expected_rights': ['access', 'correction', 'deletion', 'grievance', 'nominate'],
  'key_rights': ['grievance'],
  'rights_title': 'Data principal rights mentioned',
  'basis_title': 'Purpose and consent stated',
  'cookie_model': 'prior-consent',
  'cookie_expectation': 'Consent should be free, specific and informed, given through a clear '
                        'affirmative action. Pre-ticked boxes and bundled consent do not count.',
  'officer_label': 'grievance officer',
  'children_note': 'The DPDP Act treats everyone under 18 as a child and expects verifiable '
                   'consent from a parent or lawful guardian, with no tracking or targeted '
                   'advertising aimed at children.',
  'transfer_note': 'Personal data can generally be transferred outside India except to countries '
                   'the government restricts, so the notice should still say where data is '
                   'processed.',
  'do_not_sell_applies': False}]

FRAMEWORK_BY_ID = {f["id"]: f for f in FRAMEWORKS}


def framework_profile(framework_id: str | None) -> dict:
    return FRAMEWORK_BY_ID.get(framework_id or "global", FRAMEWORKS[0])
