import type {
  ErrorLogEntry,
  ErrorReason,
  QuestionAttempt,
  QuestionItem,
  VocabProgress,
} from "../types.ts";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseIsoDateParts(dateIso: string): [number, number, number] | null {
  const match = ISO_DATE_RE.exec(dateIso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return [year, month, day];
}

export function isValidIsoDate(dateIso: string): boolean {
  return parseIsoDateParts(dateIso) !== null;
}

/**
 * Local calendar YYYY-MM-DD (avoids UTC offset midnight shifts).
 */
export function todayIsoLocal(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = pad2(now.getMonth() + 1);
  const day = pad2(now.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Pure calendar day arithmetic on YYYY-MM-DD strings without DST artifacts.
 */
export function addDaysIso(dateIso: string, days: number): string {
  const parts = parseIsoDateParts(dateIso);
  if (!parts) {
    throw new Error(`Invalid ISO date: ${dateIso}`);
  }
  const [year, month, day] = parts;
  const target = new Date(Date.UTC(year, month - 1, day + Math.trunc(days)));
  return `${target.getUTCFullYear()}-${pad2(target.getUTCMonth() + 1)}-${pad2(target.getUTCDate())}`;
}

export function diffDaysIso(fromDateIso: string, toDateIso: string): number | null {
  const fromParts = parseIsoDateParts(fromDateIso);
  const toParts = parseIsoDateParts(toDateIso);
  if (!fromParts || !toParts) return null;
  const fromMs = Date.UTC(fromParts[0], fromParts[1] - 1, fromParts[2]);
  const toMs = Date.UTC(toParts[0], toParts[1] - 1, toParts[2]);
  return Math.round((toMs - fromMs) / 86_400_000);
}

export interface CreateErrorLogEntryParams {
  id: string;
  question: QuestionItem;
  attempt: QuestionAttempt;
  createdDate: string;
  sourceSet: string;
  reason?: ErrorReason;
  causeNoteTh?: string;
  eliminationStrategyTh?: string;
}

/**
 * Iron Rule #3 — Every wrong or guessed item enters the Day 3 / Day 7 / Day 14 queue.
 */
export function createErrorLogEntry(
  params: CreateErrorLogEntryParams,
): ErrorLogEntry {
  const {
    id,
    question,
    attempt,
    createdDate,
    sourceSet,
    reason,
    causeNoteTh,
    eliminationStrategyTh,
  } = params;

  const day3Date = addDaysIso(createdDate, 3);
  const day7Date = addDaysIso(createdDate, 7);
  const day14Date = addDaysIso(createdDate, 14);

  const defaultCause =
    attempt.isCorrect && attempt.guessed
      ? "ตอบถูกแต่เดา — ต้องทวนให้มั่นใจโดยไม่เดา"
      : "ตอบผิด — ต้องแกะสาเหตุและทวนซ้ำตามรอบ";

  return {
    id,
    questionId: question.id,
    createdDate,
    sourceSet,
    part: question.part,
    wasGuessed: attempt.guessed,
    wasWrong: !attempt.isCorrect,
    selectedIndex: attempt.selectedIndex,
    reason: reason ?? attempt.reason ?? question.suggestedReason ?? "grammar",
    causeNoteTh: causeNoteTh ?? defaultCause,
    ruleToRememberTh: question.ruleToRememberTh ?? question.explanationTh,
    eliminationStrategyTh:
      eliminationStrategyTh ??
      attempt.eliminationNoteTh ??
      question.eliminationHintTh ??
      "",
    spentSeconds: Number.isFinite(attempt.spentSeconds)
      ? Math.max(0, Math.floor(attempt.spentSeconds))
      : 0,
    stage: "day3",
    day3Date,
    day3Result: "pending",
    day7Date,
    day7Result: "pending",
    day14Date,
    day14Result: "pending",
    nextDueDate: day3Date,
    closed: false,
    closedAt: null,
    lapses: 0,
  };
}

/**
 * Upserts new error entries. If an open entry for the same questionId already
 * exists, resets its Day 3/7/14 schedule and increments lapses instead of duplicating.
 */
export function upsertErrorLogEntries(
  existing: ErrorLogEntry[],
  newEntries: ErrorLogEntry[],
): ErrorLogEntry[] {
  const result = existing.map((item) => ({ ...item }));

  for (const incoming of newEntries) {
    const openIdx = result.findIndex(
      (entry) => !entry.closed && entry.questionId === incoming.questionId,
    );

    if (openIdx >= 0) {
      const prev = result[openIdx];
      const day3Date = addDaysIso(incoming.createdDate, 3);
      const day7Date = addDaysIso(incoming.createdDate, 7);
      const day14Date = addDaysIso(incoming.createdDate, 14);

      result[openIdx] = {
        ...prev,
        sourceSet: incoming.sourceSet,
        wasGuessed: incoming.wasGuessed,
        wasWrong: incoming.wasWrong,
        selectedIndex: incoming.selectedIndex,
        reason: incoming.reason,
        causeNoteTh: incoming.causeNoteTh || prev.causeNoteTh,
        ruleToRememberTh: incoming.ruleToRememberTh || prev.ruleToRememberTh,
        eliminationStrategyTh:
          incoming.eliminationStrategyTh || prev.eliminationStrategyTh,
        spentSeconds: incoming.spentSeconds,
        stage: "day3",
        day3Date,
        day3Result: "pending",
        day7Date,
        day7Result: "pending",
        day14Date,
        day14Result: "pending",
        nextDueDate: day3Date,
        closed: false,
        closedAt: null,
        lapses: prev.lapses + 1,
      };
    } else {
      result.push({ ...incoming });
    }
  }

  return result;
}

/**
 * Returns unclosed entries due on or before todayIso, sorted oldest due first.
 */
export function getDueErrorEntries(
  entries: ErrorLogEntry[],
  todayIso: string,
): ErrorLogEntry[] {
  return entries
    .filter(
      (entry) =>
        !entry.closed &&
        entry.nextDueDate !== null &&
        entry.nextDueDate <= todayIso,
    )
    .sort((a, b) => {
      const dueDiff = (a.nextDueDate ?? "").localeCompare(b.nextDueDate ?? "");
      if (dueDiff !== 0) return dueDiff;
      const createdDiff = a.createdDate.localeCompare(b.createdDate);
      if (createdDiff !== 0) return createdDiff;
      return a.id.localeCompare(b.id);
    });
}

/**
 * Advances or resets an error entry along the Day 3 -> Day 7 -> Day 14 -> closed pipeline.
 */
export function recordErrorReviewOutcome(
  entry: ErrorLogEntry,
  passedWithoutGuess: boolean,
  reviewDateIso: string,
): ErrorLogEntry {
  if (!passedWithoutGuess) {
    const day3Date = addDaysIso(reviewDateIso, 3);
    const day7Date = addDaysIso(reviewDateIso, 7);
    const day14Date = addDaysIso(reviewDateIso, 14);
    return {
      ...entry,
      lapses: entry.lapses + 1,
      stage: "day3",
      day3Date,
      day7Date,
      day14Date,
      day3Result: "pending",
      day7Result: "pending",
      day14Result: "pending",
      nextDueDate: day3Date,
      closed: false,
      closedAt: null,
    };
  }

  if (entry.stage === "day3") {
    const nextDue =
      entry.day7Date > reviewDateIso
        ? entry.day7Date
        : addDaysIso(reviewDateIso, 4);
    return {
      ...entry,
      day3Result: "pass",
      stage: "day7",
      day7Date: nextDue,
      nextDueDate: nextDue,
    };
  }

  if (entry.stage === "day7") {
    const nextDue =
      entry.day14Date > reviewDateIso
        ? entry.day14Date
        : addDaysIso(reviewDateIso, 7);
    return {
      ...entry,
      day7Result: "pass",
      stage: "day14",
      day14Date: nextDue,
      nextDueDate: nextDue,
    };
  }

  if (entry.stage === "day14") {
    return {
      ...entry,
      day14Result: "pass",
      stage: "closed",
      nextDueDate: null,
      closed: true,
      closedAt: reviewDateIso,
    };
  }

  return { ...entry };
}

export function createVocabProgress(word: string): VocabProgress {
  return {
    word,
    status: "new",
    stage: "day3",
    day3Date: null,
    day7Date: null,
    day14Date: null,
    nextDueDate: null,
    lastReviewedAt: null,
    lapses: 0,
  };
}

/**
 * Vocabulary Day 3 / Day 7 / Day 14 spaced repetition progression.
 */
export function recordVocabOutcome(
  prev: VocabProgress | undefined,
  word: string,
  remembered: boolean,
  todayIso: string,
  nowIso: string,
): VocabProgress {
  const base = prev ? { ...prev } : createVocabProgress(word);

  if (!remembered) {
    const day3Date = addDaysIso(todayIso, 3);
    const day7Date = addDaysIso(todayIso, 7);
    const day14Date = addDaysIso(todayIso, 14);
    return {
      ...base,
      word: base.word || word,
      status: "reviewing",
      stage: "day3",
      day3Date,
      day7Date,
      day14Date,
      nextDueDate: day3Date,
      lastReviewedAt: nowIso,
      lapses: base.lapses + 1,
    };
  }

  if (base.status === "new" || base.status === "mastered" || base.stage === "closed") {
    return {
      ...base,
      word: base.word || word,
      status: "mastered",
      stage: "closed",
      nextDueDate: null,
      lastReviewedAt: nowIso,
    };
  }

  if (base.stage === "day3") {
    const nextDue =
      base.day7Date && base.day7Date > todayIso
        ? base.day7Date
        : addDaysIso(todayIso, 4);
    return {
      ...base,
      status: "reviewing",
      stage: "day7",
      day7Date: nextDue,
      nextDueDate: nextDue,
      lastReviewedAt: nowIso,
    };
  }

  if (base.stage === "day7") {
    const nextDue =
      base.day14Date && base.day14Date > todayIso
        ? base.day14Date
        : addDaysIso(todayIso, 7);
    return {
      ...base,
      status: "reviewing",
      stage: "day14",
      day14Date: nextDue,
      nextDueDate: nextDue,
      lastReviewedAt: nowIso,
    };
  }

  return {
    ...base,
    status: "mastered",
    stage: "closed",
    nextDueDate: null,
    lastReviewedAt: nowIso,
  };
}

export function getDueVocabWords(
  progressList: VocabProgress[],
  todayIso: string,
): VocabProgress[] {
  return progressList
    .filter(
      (item) =>
        item.status === "reviewing" &&
        item.stage !== "closed" &&
        item.nextDueDate !== null &&
        item.nextDueDate <= todayIso,
    )
    .sort((a, b) => {
      const dueDiff = (a.nextDueDate ?? "").localeCompare(b.nextDueDate ?? "");
      if (dueDiff !== 0) return dueDiff;
      return a.word.localeCompare(b.word);
    });
}
