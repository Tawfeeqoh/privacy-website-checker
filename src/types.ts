import type { FrameworkId } from './frameworks';

export type { FrameworkId };
export type CheckStatus = 'pass' | 'warning' | 'fail' | 'not-applicable';
export type ReportSource = 'api' | 'paste' | 'checklist' | 'sample';

export interface TrackerFinding {
  name: string;
  host: string;
  sessionReplay: boolean;
  privacyFriendly: boolean;
}

export interface CheckResult {
  id: string;
  group: string;
  title: string;
  status: CheckStatus;
  /** Points this check is worth. Applicable weights are normalised to 100. */
  weight: number;
  /** Points earned: full weight for pass, half for warning, zero otherwise. */
  points: number;
  /** What the checker found, in plain English. */
  finding: string;
  /** Why it matters under the selected framework. */
  why: string;
  /** One concrete next step. */
  fix: string;
  /** Frameworks this check relates to, by short label. */
  frameworks: string[];
}

export interface Report {
  id: string;
  url: string;
  source: ReportSource;
  /** Framework the report was judged against. */
  framework: FrameworkId;
  frameworkLabel: string;
  createdAt: string;
  score: number;
  checks: CheckResult[];
  trackers: TrackerFinding[];
  counts: { pass: number; warning: number; fail: number; notApplicable: number };
  notes: string[];
}
