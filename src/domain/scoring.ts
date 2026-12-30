import type {
  DiagnosticSummary,
  ErrorReason,
  QuestionAttempt,
  QuestionItem,
  QuestionPart,
  SessionRecord,
} from "../types.ts";
import { addDaysIso, diffDaysIso, isValidIsoDate } from "./spacedRepetition.ts";

export const ERROR_REASON_LABELS: Record<ErrorReason, string> = {
  vocab: "คำศัพท์",
  grammar: "แกรมมาร์",
  time: "เวลาไม่พอ",
  careless: "สะเพร่า",
};

export const PART_LABELS: Record<QuestionPart, string> = {
  part5: "Part 5 (แกรมมาร์ & คำศัพท์)",
  part6: "Part 6 (เติมบทความ)",
  part7: "Part 7 (อ่านจับใจความ)",
  listening: "Listening (ฝึกฟัง)",
};

export interface PartBreakdownStats {
  correct: number;
  total: number;
  guessed: number;
}

export interface AttemptsSummary {
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  guessedCount: number;
  partBreakdown: Record<string, PartBreakdownStats>;
  hardestPart: string | null;
  mostGuessedPart: string | null;
}

export interface ShuffledChoices {
  choices: string[];
  answerIndex: number;
  originalIndexMap: number[];
}

function normalizeClozeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Evaluates either a Cloze text answer (case-insensitive, punctuation-stripped)
 * or an MCQ selected index.
 */
export function evaluateAnswer(
  question: QuestionItem,
  selectedIndex: number | null,
  textAnswer?: string,
): boolean {
  const hasCloze =
    typeof question.clozeAnswer === "string" &&
    question.clozeAnswer.trim().length > 0;

  if (
    hasCloze &&
    typeof textAnswer === "string" &&
    (textAnswer.trim().length > 0 || selectedIndex === null)
  ) {
    return (
      normalizeClozeText(textAnswer) ===
      normalizeClozeText(question.clozeAnswer!)
    );
  }

  return selectedIndex !== null && selectedIndex === question.answerIndex;
}

/**
 * Any wrong OR guessed-correct attempt MUST enter the error log and review queue.
 */
export function needsErrorLog(
  attempt: Pick<QuestionAttempt, "isCorrect" | "guessed">,
): boolean {
  return !attempt.isCorrect || attempt.guessed;
}

const PART_SORT_ORDER: Record<string, number> = {
  part5: 0,
  part6: 1,
  part7: 2,
  listening: 3,
};

export function summarizeAttempts(attempts: QuestionAttempt[]): AttemptsSummary {
  const totalCount = attempts.length;
  let correctCount = 0;
  let guessedCount = 0;
  const partBreakdown: Record<string, PartBreakdownStats> = {};

  for (const attempt of attempts) {
    if (attempt.isCorrect) correctCount += 1;
    if (attempt.guessed) guessedCount += 1;

    const bucket = partBreakdown[attempt.part] ?? {
      correct: 0,
      total: 0,
      guessed: 0,
    };
    bucket.total += 1;
    if (attempt.isCorrect) bucket.correct += 1;
    if (attempt.guessed) bucket.guessed += 1;
    partBreakdown[attempt.part] = bucket;
  }

  const scorePercent =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  const partEntries = Object.entries(partBreakdown).filter(
    ([, stats]) => stats.total > 0,
  );

  let hardestPart: string | null = null;
  const weakParts = partEntries.filter(
    ([, stats]) => stats.correct < stats.total || stats.guessed > 0,
  );
  if (weakParts.length > 0) {
    weakParts.sort(([partA, a], [partB, b]) => {
      const accA = a.correct / a.total;
      const accB = b.correct / b.total;
      if (accA !== accB) return accA - accB;

      const wrongDiff = b.total - b.correct - (a.total - a.correct);
      if (wrongDiff !== 0) return wrongDiff;

      const guessRateDiff = b.guessed / b.total - a.guessed / a.total;
      if (guessRateDiff !== 0) return guessRateDiff;

      return (PART_SORT_ORDER[partA] ?? 99) - (PART_SORT_ORDER[partB] ?? 99);
    });
    hardestPart = weakParts[0][0];
  }

  let mostGuessedPart: string | null = null;
  const guessedParts = partEntries.filter(([, stats]) => stats.guessed > 0);
  if (guessedParts.length > 0) {
    guessedParts.sort(([partA, a], [partB, b]) => {
      if (b.guessed !== a.guessed) return b.guessed - a.guessed;
      const rateDiff = b.guessed / b.total - a.guessed / a.total;
      if (rateDiff !== 0) return rateDiff;
      return (PART_SORT_ORDER[partA] ?? 99) - (PART_SORT_ORDER[partB] ?? 99);
    });
    mostGuessedPart = guessedParts[0][0];
  }

  return {
    correctCount,
    totalCount,
    scorePercent,
    guessedCount,
    partBreakdown,
    hardestPart,
    mostGuessedPart,
  };
}

/**
 * Conservatively estimates a TOEIC Reading band (multiple of 5, range 5..495)
 * from diagnostic performance, discounting guessed-correct items and never
 * claiming a guaranteed exam score.
 */
function estimateConservativeToeicReading(
  attempts: QuestionAttempt[],
): number {
  const totalQuestions = attempts.length;
  if (totalQuestions === 0) return 5;

  let totalCorrect = 0;
  let guessedCorrect = 0;
  for (const attempt of attempts) {
    if (attempt.isCorrect) {
      totalCorrect += 1;
      if (attempt.guessed) guessedCorrect += 1;
    }
  }

  if (totalCorrect === 0) return 5;

  const effectiveCorrect = Math.max(0, totalCorrect - guessedCorrect * 0.4);
  const effectiveRatio = effectiveCorrect / totalQuestions;
  const rawEstimate = 5 + effectiveRatio * 450;
  const rounded = Math.round(rawEstimate / 5) * 5;
  return Math.max(5, Math.min(495, rounded));
}

export function buildDiagnosticSummary(
  sessionId: string,
  completedAtIso: string,
  attempts: QuestionAttempt[],
  examSeconds: number,
  reviewSeconds: number,
): DiagnosticSummary {
  const summary = summarizeAttempts(attempts);

  let part5Correct = 0;
  let part5Total = 0;
  let readingCorrect = 0;
  let readingTotal = 0;

  for (const attempt of attempts) {
    if (attempt.part === "part5") {
      part5Total += 1;
      if (attempt.isCorrect) part5Correct += 1;
    } else if (attempt.part === "part6" || attempt.part === "part7") {
      readingTotal += 1;
      if (attempt.isCorrect) readingCorrect += 1;
    }
  }

  return {
    completedAt: completedAtIso,
    sessionId,
    totalCorrect: summary.correctCount,
    totalQuestions: summary.totalCount,
    estimatedToeicReading: estimateConservativeToeicReading(attempts),
    part5Correct,
    part5Total,
    readingCorrect,
    readingTotal,
    guessedCount: summary.guessedCount,
    examSeconds: Number.isFinite(examSeconds)
      ? Math.max(0, Math.floor(examSeconds))
      : 0,
    reviewSeconds: Number.isFinite(reviewSeconds)
      ? Math.max(0, Math.floor(reviewSeconds))
      : 0,
    hardestPart: summary.hardestPart ?? "ไม่มี",
    mostGuessedPart: summary.mostGuessedPart ?? "ไม่มี",
  };
}

function createSeededRandom(seed: number): () => number {
  const normalized = Number.isFinite(seed) ? Math.trunc(seed) : 0;
  let state = (Math.imul(normalized >>> 0, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic seeded Fisher-Yates shuffle of question choices so Error Queue
 * re-tests cannot be gamed by memorizing option positions (A/B/C/D).
 */
export function shuffleQuestionChoices(
  question: QuestionItem,
  seed: number,
): ShuffledChoices {
  const originalIndexMap = question.choices.map((_, idx) => idx);
  const nextRandom = createSeededRandom(seed);

  for (let i = originalIndexMap.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom() * (i + 1));
    const tmp = originalIndexMap[i];
    originalIndexMap[i] = originalIndexMap[j];
    originalIndexMap[j] = tmp;
  }

  const choices = originalIndexMap.map((origIdx) => question.choices[origIdx]);
  const answerIndex = originalIndexMap.indexOf(question.answerIndex);

  return {
    choices,
    answerIndex,
    originalIndexMap,
  };
}

/**
 * Consecutive calendar days with >= 1 completed session.
 * Streak stays active if the most recent session was today or yesterday.
 */
export function computeStreakDays(
  sessions: SessionRecord[],
  todayIso: string,
): number {
  if (!isValidIsoDate(todayIso) || sessions.length === 0) return 0;

  const activeDates = new Set<string>();
  for (const session of sessions) {
    if (typeof session.date === "string") {
      const candidate = session.date.slice(0, 10);
      if (isValidIsoDate(candidate) && candidate <= todayIso) {
        activeDates.add(candidate);
      }
    }
  }

  let cursor: string;
  if (activeDates.has(todayIso)) {
    cursor = todayIso;
  } else {
    const yesterdayIso = addDaysIso(todayIso, -1);
    if (activeDates.has(yesterdayIso)) {
      cursor = yesterdayIso;
    } else {
      return 0;
    }
  }

  let streak = 0;
  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return streak;
}

export function daysUntilExam(
  examDateIso: string | null,
  todayIso: string,
): number | null {
  if (!examDateIso) return null;
  return diffDaysIso(todayIso, examDateIso);
}
