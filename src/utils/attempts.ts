import type { TestAttempt } from '../types/exam';

/**
 * Per-question attempt log, kept in its own localStorage key so the main store stays small.
 *
 * A question seen in a submitted test or practice is not served again by generated tests
 * (custom tests, PYQ mocks) for REPEAT_BLOCK_DAYS days. The log also remembers the last result,
 * so "wrong last time" / "skipped" filters keep working after the 6 days are over.
 */
export const REPEAT_BLOCK_DAYS = 6;
export const REPEAT_BLOCK_MS = REPEAT_BLOCK_DAYS * 24 * 60 * 60 * 1000;

const LOG_KEY = 'rrb_attempt_log_v1';
const MAX_ENTRIES = 30000;

/** Result of the last attempt: 1 correct, 0 wrong, 2 seen but not answered. */
export type AttemptResult = 0 | 1 | 2;

/** [last attempt time (ms since epoch), last result, times correct, times wrong, times skipped] */
export type AttemptEntry = [number, AttemptResult, number, number, number];

/** question id → attempt entry */
export type AttemptLog = Record<string, AttemptEntry>;

function isEntry(v: unknown): v is AttemptEntry {
  return (
    Array.isArray(v) &&
    v.length === 5 &&
    typeof v[0] === 'number' &&
    (v[1] === 0 || v[1] === 1 || v[1] === 2) &&
    typeof v[2] === 'number' &&
    typeof v[3] === 'number' &&
    typeof v[4] === 'number'
  );
}

function nextEntry(prev: AttemptEntry | undefined, t: number, r: AttemptResult): AttemptEntry {
  const [, , c, w, s] = prev ?? [0, 2, 0, 0, 0];
  return [t, r, c + (r === 1 ? 1 : 0), w + (r === 0 ? 1 : 0), s + (r === 2 ? 1 : 0)];
}

export interface AttemptSummary {
  last: number;
  lastResult: AttemptResult;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
}

export function attemptSummary(entry: AttemptEntry | undefined): AttemptSummary | null {
  if (!entry) return null;
  const [last, lastResult, correct, wrong, skipped] = entry;
  return { last, lastResult, correct, wrong, skipped, total: correct + wrong + skipped };
}

/** Rebuild a log from saved test history (first run after this feature shipped). */
function logFromHistory(history: TestAttempt[]): AttemptLog {
  const log: AttemptLog = {};
  // oldest first, so the newest attempt wins
  for (const attempt of [...history].reverse()) {
    const t = Date.parse(attempt.completedAt);
    if (!Number.isFinite(t)) continue;
    for (const d of attempt.details) {
      if (!d.isAttempted) continue; // older history does not say which skipped questions were opened
      log[d.questionId] = nextEntry(log[d.questionId], t, d.isCorrect ? 1 : 0);
    }
  }
  return log;
}

export function loadAttemptLog(history: TestAttempt[]): AttemptLog {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (raw === null) return logFromHistory(history);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const log: AttemptLog = {};
    for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (isEntry(entry)) log[id] = entry;
    }
    return log;
  } catch {
    return {};
  }
}

export function saveAttemptLog(log: AttemptLog): void {
  let entries = Object.entries(log);
  if (entries.length > MAX_ENTRIES) {
    entries = entries.sort((a, b) => b[1][0] - a[1][0]).slice(0, MAX_ENTRIES);
  }
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // quota exceeded: keep the newest half so the 6-day window still works
    try {
      const half = entries.sort((a, b) => b[1][0] - a[1][0]).slice(0, Math.floor(entries.length / 2));
      localStorage.setItem(LOG_KEY, JSON.stringify(Object.fromEntries(half)));
    } catch {
      /* give up silently: tracking is best effort */
    }
  }
}

/** Add the questions opened in a submitted test to the log. */
export function recordAttempt(
  log: AttemptLog,
  attempt: TestAttempt,
  visitedIds: string[],
  now: number,
): AttemptLog {
  const details = new Map(attempt.details.map((d) => [d.questionId, d]));
  const next: AttemptLog = { ...log };
  const ids = new Set(visitedIds);
  // an answered question always counts, even if the palette state says otherwise
  for (const d of attempt.details) if (d.isAttempted) ids.add(d.questionId);
  for (const id of ids) {
    const d = details.get(id);
    const result: AttemptResult = d?.isAttempted ? (d.isCorrect ? 1 : 0) : 2;
    next[id] = nextEntry(log[id], now, result);
  }
  return next;
}

/** Questions attempted inside the block window → time (ms) when they become available again. */
export function recentAttempts(log: AttemptLog, now: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const [id, [t]] of Object.entries(log)) {
    if (now - t < REPEAT_BLOCK_MS) out.set(id, t + REPEAT_BLOCK_MS);
  }
  return out;
}

/** "today", "yesterday", "3 days ago" */
export function daysAgoLabel(t: number, now: number): string {
  const days = Math.floor((now - t) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** "in 2 days" / "tomorrow" / "later today" */
export function availableAgainLabel(until: number, now: number): string {
  const hours = Math.ceil((until - now) / (60 * 60 * 1000));
  if (hours <= 12) return 'later today';
  const days = Math.ceil(hours / 24);
  return days <= 1 ? 'tomorrow' : `in ${days} days`;
}
