import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type {
  AppState,
  QuestionAttempt,
  QuestionItem,
  SessionRecord,
  SpeakingStats,
  SpeakingTurn,
  VocabProgress,
} from "../types.ts";
import {
  ERROR_REASON_LABELS,
  PART_LABELS,
  addDaysIso,
  buildDiagnosticSummary,
  computeReviewProgress,
  computeStreakDays,
  createCountdownTimer,
  createDefaultAppState,
  createDefaultLocalSecrets,
  createErrorLogEntry,
  createVocabProgress,
  daysUntilExam,
  evaluateAnswer,
  evaluateRoleplayTurn,
  evaluateShadowing,
  formatMmSs,
  getDueErrorEntries,
  getDueVocabWords,
  getElapsedSeconds,
  getRemainingSeconds,
  isTimerExpired,
  needsErrorLog,
  normalizeEnglishText,
  parseAndValidateBackupJson,
  recordErrorReviewOutcome,
  recordVocabOutcome,
  serializeBackupJson,
  shuffleQuestionChoices,
  summarizeAttempts,
  todayIsoLocal,
  updateSpeakingStats,
  upsertErrorLogEntries,
} from "./index.ts";

function makeQuestion(overrides: Partial<QuestionItem> = {}): QuestionItem {
  return {
    id: "q-p5-1",
    part: "part5",
    prompt: "The logistics team will _____ the shipment by Friday.",
    choices: ["confirm", "confirmation", "confirming", "confirmed"],
    answerIndex: 0,
    explanationTh: "หลัง will ต้องตามด้วยกริยาช่อง 1 (V.infinitive)",
    suggestedReason: "grammar",
    ruleToRememberTh: "modal verb (will/can/must) + V.infinitive",
    eliminationHintTh: "ตัดคำนาม -tion และรูปเติม -ing/-ed ออกก่อน",
    ...overrides,
  };
}

function makeSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: "sess-1",
    date: "2026-05-10",
    startedAt: "2026-05-10T09:00:00.000Z",
    finishedAt: "2026-05-10T09:30:00.000Z",
    type: "part5",
    titleTh: "ฝึก Part 5 จับเวลา",
    examSeconds: 600,
    reviewSeconds: 600,
    reviewRatioMet: true,
    correctCount: 12,
    totalCount: 15,
    scorePercent: 80,
    guessedCount: 2,
    ...overrides,
  };
}

describe("timer & Iron Rule #1/#2", () => {
  it("1. creates wall-clock countdown timer and computes remaining seconds", () => {
    const startMs = 1_700_000_000_000;
    const timer = createCountdownTimer(900, startMs);
    assert.equal(timer.startedAtMs, startMs);
    assert.equal(timer.durationSec, 900);
    assert.equal(timer.deadlineMs, startMs + 900_000);
    assert.equal(getRemainingSeconds(timer, startMs), 900);
    assert.equal(isTimerExpired(timer, startMs), false);
  });

  it("2. continues running across background time jumps (Iron Rule #2)", () => {
    const startMs = 1_700_000_000_000;
    const timer = createCountdownTimer(600, startMs);
    // Simulate app backgrounded for 4m 30s (270,000 ms) + 400 ms
    const resumedMs = startMs + 270_400;
    assert.equal(getRemainingSeconds(timer, resumedMs), 330);
    assert.equal(getElapsedSeconds(timer.startedAtMs, resumedMs), 270);
    assert.equal(isTimerExpired(timer, resumedMs), false);
  });

  it("3. detects timer expiration cleanly and clamps remaining seconds to 0", () => {
    const startMs = 1_700_000_000_000;
    const timer = createCountdownTimer(60, startMs);
    assert.equal(isTimerExpired(timer, timer.deadlineMs - 1), false);
    assert.equal(getRemainingSeconds(timer, timer.deadlineMs - 1), 1);
    assert.equal(isTimerExpired(timer, timer.deadlineMs), true);
    assert.equal(getRemainingSeconds(timer, timer.deadlineMs), 0);
    assert.equal(getRemainingSeconds(timer, timer.deadlineMs + 90_000), 0);
    assert.equal(getElapsedSeconds(startMs, startMs - 5_000), 0);
  });

  it("4. formats mm:ss with leading zeros and clamps negatives", () => {
    assert.equal(formatMmSs(0), "00:00");
    assert.equal(formatMmSs(5), "00:05");
    assert.equal(formatMmSs(309), "05:09");
    assert.equal(formatMmSs(3605), "60:05");
    assert.equal(formatMmSs(-12), "00:00");
  });

  it("5. computes 1:1 review ratio when review time is below exam time", () => {
    const half = computeReviewProgress(600, 300);
    assert.equal(half.requiredSeconds, 600);
    assert.equal(half.reviewSeconds, 300);
    assert.equal(half.ratio, 0.5);
    assert.equal(half.percent, 50);
    assert.equal(half.isMet, false);
    assert.equal(half.remainingSeconds, 300);

    // 1 second short must NOT show 100% or isMet
    const almost = computeReviewProgress(600, 599);
    assert.equal(almost.isMet, false);
    assert.equal(almost.percent, 99);
    assert.equal(almost.remainingSeconds, 1);
  });

  it("6. computes 1:1 review ratio for exact 1:1, exceeded > 1:1, and 0 exam seconds", () => {
    const exact = computeReviewProgress(600, 600);
    assert.equal(exact.ratio, 1);
    assert.equal(exact.percent, 100);
    assert.equal(exact.isMet, true);
    assert.equal(exact.remainingSeconds, 0);

    const exceeded = computeReviewProgress(600, 900);
    assert.equal(exceeded.ratio, 1.5);
    assert.equal(exceeded.percent, 100);
    assert.equal(exceeded.isMet, true);
    assert.equal(exceeded.remainingSeconds, 0);

    const zeroExam = computeReviewProgress(0, 0);
    assert.equal(zeroExam.requiredSeconds, 0);
    assert.equal(zeroExam.ratio, 1);
    assert.equal(zeroExam.percent, 100);
    assert.equal(zeroExam.isMet, true);
    assert.equal(zeroExam.remainingSeconds, 0);
  });
});

describe("scoring, diagnostic, shuffle & streaks", () => {
  it("7. evaluates standard MCQ answers accurately", () => {
    const q = makeQuestion({ answerIndex: 2 });
    assert.equal(evaluateAnswer(q, 2), true);
    assert.equal(evaluateAnswer(q, 0), false);
    assert.equal(evaluateAnswer(q, null), false);
  });

  it("8. evaluates Cloze answers ignoring case, whitespace, and punctuation", () => {
    const clozeQ = makeQuestion({
      part: "listening",
      clozeAnswer: "shipment",
      answerIndex: 1,
      choices: ["schedule", "shipment", "invoice", "budget"],
    });
    assert.equal(evaluateAnswer(clozeQ, null, "  Shipment! "), true);
    assert.equal(evaluateAnswer(clozeQ, null, "SHIPMENT."), true);
    assert.equal(evaluateAnswer(clozeQ, null, "invoice"), false);
    assert.equal(evaluateAnswer(clozeQ, null, "   "), false);
    // Fallback to selectedIndex when user answered via MCQ choices without typing
    assert.equal(evaluateAnswer(clozeQ, 1), true);
    assert.equal(evaluateAnswer(clozeQ, 0), false);
  });

  it("9. flags wrong AND guessed-correct attempts for the error log", () => {
    assert.equal(needsErrorLog({ isCorrect: false, guessed: false }), true);
    assert.equal(needsErrorLog({ isCorrect: false, guessed: true }), true);
    assert.equal(needsErrorLog({ isCorrect: true, guessed: true }), true);
    assert.equal(needsErrorLog({ isCorrect: true, guessed: false }), false);
  });

  it("10. summarizes attempts with partBreakdown, hardestPart, and mostGuessedPart", () => {
    const attempts: QuestionAttempt[] = [
      // part5: 3/4 correct (75%), 3 guessed
      { questionId: "p5-1", part: "part5", selectedIndex: 0, isCorrect: true, guessed: true, spentSeconds: 20 },
      { questionId: "p5-2", part: "part5", selectedIndex: 1, isCorrect: true, guessed: true, spentSeconds: 25 },
      { questionId: "p5-3", part: "part5", selectedIndex: 2, isCorrect: true, guessed: false, spentSeconds: 18 },
      { questionId: "p5-4", part: "part5", selectedIndex: 3, isCorrect: false, guessed: true, spentSeconds: 30 },
      // part7: 1/3 correct (33%), 1 guessed
      { questionId: "p7-1", part: "part7", selectedIndex: 0, isCorrect: true, guessed: false, spentSeconds: 50 },
      { questionId: "p7-2", part: "part7", selectedIndex: 1, isCorrect: false, guessed: false, spentSeconds: 60 },
      { questionId: "p7-3", part: "part7", selectedIndex: 2, isCorrect: false, guessed: true, spentSeconds: 55 },
    ];

    const summary = summarizeAttempts(attempts);
    assert.equal(summary.correctCount, 4);
    assert.equal(summary.totalCount, 7);
    assert.equal(summary.scorePercent, 57);
    assert.equal(summary.guessedCount, 4);
    assert.deepEqual(summary.partBreakdown.part5, { correct: 3, total: 4, guessed: 3 });
    assert.deepEqual(summary.partBreakdown.part7, { correct: 1, total: 3, guessed: 1 });
    assert.equal(summary.hardestPart, "part7");
    assert.equal(summary.mostGuessedPart, "part5");
  });

  it("11. builds DiagnosticSummary splitting Part 5 vs Reading with conservative TOEIC estimate", () => {
    const confidentAttempts: QuestionAttempt[] = [
      ...Array.from({ length: 15 }, (_, i) => ({
        questionId: `p5-${i}`,
        part: "part5" as const,
        selectedIndex: 0,
        isCorrect: i < 12, // 12/15
        guessed: false,
        spentSeconds: 20,
      })),
      ...Array.from({ length: 3 }, (_, i) => ({
        questionId: `p6-${i}`,
        part: "part6" as const,
        selectedIndex: 0,
        isCorrect: i < 2, // 2/3
        guessed: false,
        spentSeconds: 40,
      })),
      ...Array.from({ length: 7 }, (_, i) => ({
        questionId: `p7-${i}`,
        part: "part7" as const,
        selectedIndex: 0,
        isCorrect: i < 3, // 3/7
        guessed: i === 0 || i === 1,
        spentSeconds: 55,
      })),
    ];

    const diag = buildDiagnosticSummary(
      "diag-1",
      "2026-05-10T10:00:00.000Z",
      confidentAttempts,
      1200,
      1260,
    );
    assert.equal(diag.sessionId, "diag-1");
    assert.equal(diag.part5Correct, 12);
    assert.equal(diag.part5Total, 15);
    assert.equal(diag.readingCorrect, 5);
    assert.equal(diag.readingTotal, 10);
    assert.equal(diag.totalCorrect, 17);
    assert.equal(diag.totalQuestions, 25);
    assert.equal(diag.guessedCount, 2);
    assert.equal(diag.hardestPart, "part7");
    assert.equal(diag.mostGuessedPart, "part7");
    assert.equal(diag.estimatedToeicReading % 5, 0);
    assert.ok(diag.estimatedToeicReading >= 5 && diag.estimatedToeicReading <= 495);

    // Same raw score but ALL correct answers were guessed -> strictly lower conservative estimate
    const heavilyGuessed = confidentAttempts.map((a) => ({
      ...a,
      guessed: a.isCorrect,
    }));
    const diagGuessed = buildDiagnosticSummary(
      "diag-2",
      "2026-05-10T11:00:00.000Z",
      heavilyGuessed,
      1200,
      1200,
    );
    assert.ok(diagGuessed.estimatedToeicReading < diag.estimatedToeicReading);

    // 100% confident score stays within [5, 495] and conservative (< 495)
    const perfectAttempts = confidentAttempts.map((a) => ({
      ...a,
      isCorrect: true,
      guessed: false,
    }));
    const diagPerfect = buildDiagnosticSummary(
      "diag-3",
      "2026-05-10T12:00:00.000Z",
      perfectAttempts,
      1000,
      1000,
    );
    assert.ok(diagPerfect.estimatedToeicReading <= 470);
    assert.equal(diagPerfect.estimatedToeicReading % 5, 0);
  });

  it("12. deterministically shuffles choices while preserving correct answer mapping", () => {
    const q = makeQuestion({ answerIndex: 2 });
    const runA = shuffleQuestionChoices(q, 101);
    const runB = shuffleQuestionChoices(q, 101);

    assert.deepEqual(runA, runB);
    assert.equal(runA.choices.length, 4);
    assert.equal(runA.choices[runA.answerIndex], q.choices[q.answerIndex]);
    assert.deepEqual([...runA.originalIndexMap].sort(), [0, 1, 2, 3]);
    runA.originalIndexMap.forEach((origIdx, newIdx) => {
      assert.equal(runA.choices[newIdx], q.choices[origIdx]);
    });

    // Across several seeds, at least one shuffle changes order
    const orders = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((s) =>
        shuffleQuestionChoices(q, s).originalIndexMap.join(","),
      ),
    );
    assert.ok(orders.size > 1);
  });

  it("13. computes active streaks ending today or yesterday and deduplicates same-day sessions", () => {
    assert.equal(computeStreakDays([], "2026-05-10"), 0);

    const endingToday = [
      makeSession({ id: "s1", date: "2026-05-10" }),
      makeSession({ id: "s2", date: "2026-05-10" }), // duplicate day
      makeSession({ id: "s3", date: "2026-05-09" }),
      makeSession({ id: "s4", date: "2026-05-08" }),
      makeSession({ id: "s5", date: "2026-05-06" }), // gap on May 7
    ];
    assert.equal(computeStreakDays(endingToday, "2026-05-10"), 3);

    // Active streak continues if last session was yesterday
    const endingYesterday = [
      makeSession({ id: "s3", date: "2026-05-09" }),
      makeSession({ id: "s4", date: "2026-05-08" }),
    ];
    assert.equal(computeStreakDays(endingYesterday, "2026-05-10"), 2);

    // Broken streak if last session was 2 days ago
    const broken = [makeSession({ id: "s4", date: "2026-05-08" })];
    assert.equal(computeStreakDays(broken, "2026-05-10"), 0);
  });

  it("14. calculates daysUntilExam and exports Thai label maps", () => {
    assert.equal(daysUntilExam(null, "2026-05-10"), null);
    assert.equal(daysUntilExam("2026-05-10", "2026-05-10"), 0);
    assert.equal(daysUntilExam("2026-07-05", "2026-05-10"), 56);
    assert.equal(daysUntilExam("2026-05-07", "2026-05-10"), -3);
    assert.equal(daysUntilExam("not-a-date", "2026-05-10"), null);

    assert.equal(ERROR_REASON_LABELS.vocab, "คำศัพท์");
    assert.equal(ERROR_REASON_LABELS.grammar, "แกรมมาร์");
    assert.equal(ERROR_REASON_LABELS.time, "เวลาไม่พอ");
    assert.equal(ERROR_REASON_LABELS.careless, "สะเพร่า");
    assert.ok(PART_LABELS.part5.includes("Part 5"));
    assert.ok(PART_LABELS.listening.includes("Listening"));
  });
});

describe("spaced repetition (Iron Rule #3: Day 3 / Day 7 / Day 14)", () => {
  it("15. handles local ISO date formatting and leap-year / year-end day addition", () => {
    const sampleDate = new Date(2026, 4, 7, 23, 55, 0); // May 7, 2026 local
    assert.equal(todayIsoLocal(sampleDate), "2026-05-07");
    assert.equal(addDaysIso("2026-12-30", 3), "2027-01-02");
    assert.equal(addDaysIso("2028-02-28", 3), "2028-03-02"); // 2028 is a leap year
    assert.equal(addDaysIso("2026-03-01", -1), "2026-02-28");
  });

  it("16. creates initial ErrorLogEntry with exact Day 3 / 7 / 14 schedule", () => {
    const q = makeQuestion({ id: "q-p5-9", suggestedReason: "vocab" });
    const entry = createErrorLogEntry({
      id: "err-1",
      question: q,
      attempt: {
        questionId: q.id,
        part: q.part,
        selectedIndex: 0,
        isCorrect: true,
        guessed: true,
        spentSeconds: 42,
      },
      createdDate: "2026-05-01",
      sourceSet: "Diagnostic",
    });

    assert.equal(entry.stage, "day3");
    assert.equal(entry.day3Date, "2026-05-04");
    assert.equal(entry.day7Date, "2026-05-08");
    assert.equal(entry.day14Date, "2026-05-15");
    assert.equal(entry.nextDueDate, "2026-05-04");
    assert.equal(entry.day3Result, "pending");
    assert.equal(entry.day7Result, "pending");
    assert.equal(entry.day14Result, "pending");
    assert.equal(entry.closed, false);
    assert.equal(entry.closedAt, null);
    assert.equal(entry.lapses, 0);
    assert.equal(entry.wasGuessed, true);
    assert.equal(entry.wasWrong, false);
    assert.equal(entry.reason, "vocab");
  });

  it("17. upserts duplicate open questionId by resetting schedule and incrementing lapses", () => {
    const q = makeQuestion({ id: "q-dup" });
    const original = createErrorLogEntry({
      id: "err-orig",
      question: q,
      attempt: {
        questionId: q.id,
        part: q.part,
        selectedIndex: 2,
        isCorrect: false,
        guessed: false,
        spentSeconds: 30,
      },
      createdDate: "2026-05-01",
      sourceSet: "Diagnostic",
    });
    const advanced = recordErrorReviewOutcome(original, true, "2026-05-04");
    assert.equal(advanced.stage, "day7");

    const reMissed = createErrorLogEntry({
      id: "err-new",
      question: q,
      attempt: {
        questionId: q.id,
        part: q.part,
        selectedIndex: 3,
        isCorrect: false,
        guessed: true,
        spentSeconds: 28,
      },
      createdDate: "2026-05-06",
      sourceSet: "Part 5 Drill",
    });

    const merged = upsertErrorLogEntries([advanced], [reMissed]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, "err-orig");
    assert.equal(merged[0].lapses, 1);
    assert.equal(merged[0].stage, "day3");
    assert.equal(merged[0].day3Date, "2026-05-09");
    assert.equal(merged[0].day7Date, "2026-05-13");
    assert.equal(merged[0].day14Date, "2026-05-20");
    assert.equal(merged[0].day3Result, "pending");
  });

  it("18. filters due unclosed error entries and sorts oldest due date first", () => {
    const q = makeQuestion();
    const baseAttempt: QuestionAttempt = {
      questionId: q.id,
      part: "part5",
      selectedIndex: 1,
      isCorrect: false,
      guessed: false,
      spentSeconds: 25,
    };
    const dueOlder = createErrorLogEntry({
      id: "e-old",
      question: { ...q, id: "q1" },
      attempt: { ...baseAttempt, questionId: "q1" },
      createdDate: "2026-05-01", // due 2026-05-04
      sourceSet: "Set A",
    });
    const dueToday = createErrorLogEntry({
      id: "e-today",
      question: { ...q, id: "q2" },
      attempt: { ...baseAttempt, questionId: "q2" },
      createdDate: "2026-05-03", // due 2026-05-06
      sourceSet: "Set B",
    });
    const notYetDue = createErrorLogEntry({
      id: "e-future",
      question: { ...q, id: "q3" },
      attempt: { ...baseAttempt, questionId: "q3" },
      createdDate: "2026-05-05", // due 2026-05-08
      sourceSet: "Set C",
    });
    const closedEntry = {
      ...dueOlder,
      id: "e-closed",
      closed: true,
      stage: "closed" as const,
      nextDueDate: null,
    };

    const due = getDueErrorEntries(
      [notYetDue, dueToday, closedEntry, dueOlder],
      "2026-05-06",
    );
    assert.deepEqual(
      due.map((e) => e.id),
      ["e-old", "e-today"],
    );
  });

  it("19. progresses on-time error review day3 -> day7 -> day14 -> closed", () => {
    const q = makeQuestion();
    const initial = createErrorLogEntry({
      id: "e-flow",
      question: q,
      attempt: {
        questionId: q.id,
        part: q.part,
        selectedIndex: 1,
        isCorrect: false,
        guessed: false,
        spentSeconds: 20,
      },
      createdDate: "2026-05-01",
      sourceSet: "Diagnostic",
    });

    const afterDay3 = recordErrorReviewOutcome(initial, true, "2026-05-04");
    assert.equal(afterDay3.day3Result, "pass");
    assert.equal(afterDay3.stage, "day7");
    assert.equal(afterDay3.nextDueDate, "2026-05-08");
    assert.equal(afterDay3.closed, false);

    const afterDay7 = recordErrorReviewOutcome(afterDay3, true, "2026-05-08");
    assert.equal(afterDay7.day7Result, "pass");
    assert.equal(afterDay7.stage, "day14");
    assert.equal(afterDay7.nextDueDate, "2026-05-15");
    assert.equal(afterDay7.closed, false);

    const afterDay14 = recordErrorReviewOutcome(afterDay7, true, "2026-05-15");
    assert.equal(afterDay14.day14Result, "pass");
    assert.equal(afterDay14.stage, "closed");
    assert.equal(afterDay14.nextDueDate, null);
    assert.equal(afterDay14.closed, true);
    assert.equal(afterDay14.closedAt, "2026-05-15");
  });

  it("20. adjusts nextDueDate when a review is completed late", () => {
    const q = makeQuestion();
    const initial = createErrorLogEntry({
      id: "e-late",
      question: q,
      attempt: {
        questionId: q.id,
        part: q.part,
        selectedIndex: 1,
        isCorrect: false,
        guessed: false,
        spentSeconds: 20,
      },
      createdDate: "2026-05-01", // day3=05-04, day7=05-08, day14=05-15
      sourceSet: "Diagnostic",
    });

    // Reviewed Day 3 late on 2026-05-10 (past original day7Date 2026-05-08) -> +4 days = 2026-05-14
    const afterLateDay3 = recordErrorReviewOutcome(initial, true, "2026-05-10");
    assert.equal(afterLateDay3.stage, "day7");
    assert.equal(afterLateDay3.nextDueDate, "2026-05-14");

    // Reviewed Day 7 late on 2026-05-16 (past original day14Date 2026-05-15) -> +7 days = 2026-05-23
    const afterLateDay7 = recordErrorReviewOutcome(afterLateDay3, true, "2026-05-16");
    assert.equal(afterLateDay7.stage, "day14");
    assert.equal(afterLateDay7.nextDueDate, "2026-05-23");
  });

  it("21. resets failed or guessed review back to day3 and increments lapses", () => {
    const q = makeQuestion();
    const initial = createErrorLogEntry({
      id: "e-fail",
      question: q,
      attempt: {
        questionId: q.id,
        part: q.part,
        selectedIndex: 1,
        isCorrect: false,
        guessed: false,
        spentSeconds: 20,
      },
      createdDate: "2026-05-01",
      sourceSet: "Diagnostic",
    });

    const atDay7 = recordErrorReviewOutcome(initial, true, "2026-05-04");
    const reset = recordErrorReviewOutcome(atDay7, false, "2026-05-08");

    assert.equal(reset.lapses, 1);
    assert.equal(reset.stage, "day3");
    assert.equal(reset.day3Date, "2026-05-11");
    assert.equal(reset.day7Date, "2026-05-15");
    assert.equal(reset.day14Date, "2026-05-22");
    assert.equal(reset.day3Result, "pending");
    assert.equal(reset.day7Result, "pending");
    assert.equal(reset.day14Result, "pending");
    assert.equal(reset.nextDueDate, "2026-05-11");
    assert.equal(reset.closed, false);
    assert.equal(reset.closedAt, null);
  });

  it("22. runs vocabulary Day 3/7/14 spaced repetition and due filtering", () => {
    const fresh = createVocabProgress("allocate");
    assert.equal(fresh.status, "new");

    // Remembered immediately on first sight -> mastered/closed
    const instantMastered = recordVocabOutcome(
      undefined,
      "confirm",
      true,
      "2026-05-01",
      "2026-05-01T08:00:00.000Z",
    );
    assert.equal(instantMastered.status, "mastered");
    assert.equal(instantMastered.stage, "closed");
    assert.equal(instantMastered.nextDueDate, null);

    // Forgotten -> enters reviewing day3 (+3/+7/+14)
    const v1 = recordVocabOutcome(
      fresh,
      "allocate",
      false,
      "2026-05-01",
      "2026-05-01T08:05:00.000Z",
    );
    assert.equal(v1.status, "reviewing");
    assert.equal(v1.stage, "day3");
    assert.equal(v1.lapses, 1);
    assert.equal(v1.nextDueDate, "2026-05-04");

    assert.equal(getDueVocabWords([v1, instantMastered], "2026-05-03").length, 0);
    const dueList: VocabProgress[] = getDueVocabWords([v1, instantMastered], "2026-05-04");
    assert.deepEqual(dueList.map((w) => w.word), ["allocate"]);

    const v2 = recordVocabOutcome(v1, "allocate", true, "2026-05-04", "2026-05-04T09:00:00.000Z");
    assert.equal(v2.stage, "day7");
    assert.equal(v2.nextDueDate, "2026-05-08");

    const v3 = recordVocabOutcome(v2, "allocate", true, "2026-05-08", "2026-05-08T09:00:00.000Z");
    assert.equal(v3.stage, "day14");
    assert.equal(v3.nextDueDate, "2026-05-15");

    const v4 = recordVocabOutcome(v3, "allocate", true, "2026-05-15", "2026-05-15T09:00:00.000Z");
    assert.equal(v4.status, "mastered");
    assert.equal(v4.stage, "closed");
    assert.equal(v4.nextDueDate, null);
  });
});

describe("speaking evaluation (Shadowing & Roleplay)", () => {
  it("23. normalizes English contractions, casing, and punctuation", () => {
    assert.equal(
      normalizeEnglishText("I'm sure we'll confirm it's ready, don't worry!"),
      "i am sure we will confirm it is ready do not worry",
    );
    assert.equal(
      normalizeEnglishText("We can't postpone, and cannot cancel."),
      "we can not postpone and can not cancel",
    );
  });

  it("24. evaluates shadowing accuracy word-by-word with filler tolerance", () => {
    const perfect = evaluateShadowing(
      "We'll confirm the shipment schedule today.",
      "We will confirm the shipment schedule today",
    );
    assert.equal(perfect.accuracyPercent, 100);
    assert.deepEqual(perfect.missingWords, []);
    assert.ok(perfect.tokens.every((t) => t.matched));

    const partial = evaluateShadowing(
      "Please submit the revised invoice before Friday.",
      "um please submit invoice before friday",
    );
    assert.equal(partial.accuracyPercent, Math.round((5 / 7) * 100));
    assert.deepEqual(partial.missingWords, ["the", "revised"]);
    assert.ok(partial.feedbackTh.includes("revised"));

    const silent = evaluateShadowing("Please confirm today.", "");
    assert.equal(silent.accuracyPercent, 0);
    assert.deepEqual(silent.missingWords, ["please", "confirm", "today"]);
  });

  it("25. evaluates roleplay turn key phrases with word-boundary accuracy", () => {
    const turn: SpeakingTurn = {
      id: "rp-1-t1",
      coachEn: "Could we move Friday's client meeting?",
      coachTh: "เราขอเลื่อนประชุมลูกค้าวันศุกร์ได้ไหม",
      hintTh: "ตอบรับและเสนอวันอังคารหน้า",
      sampleAnswerEn: "Sure, we can reschedule the meeting to next Tuesday morning.",
      sampleAnswerTh: "ได้เลยครับ เราเลื่อนประชุมเป็นเช้าวันอังคารหน้าได้",
      keyPhrases: ["reschedule", "next Tuesday"],
      timeLimitSec: 25,
    };

    const good = evaluateRoleplayTurn(
      turn,
      "Sure, I can reschedule the call to next Tuesday afternoon.",
    );
    assert.equal(good.passed, true);
    assert.equal(good.scorePercent, 100);
    assert.deepEqual(good.matchedPhrases, ["reschedule", "next Tuesday"]);
    assert.deepEqual(good.missingPhrases, []);

    // Missing both key phrases fails even with long sentence; "Tuesday" alone must NOT match "next Tuesday"
    const miss = evaluateRoleplayTurn(
      turn,
      "I will be in the office on Tuesday afternoon for another project.",
    );
    assert.equal(miss.passed, false);
    assert.deepEqual(miss.matchedPhrases, []);
    assert.deepEqual(miss.missingPhrases, ["reschedule", "next Tuesday"]);
  });

  it("26. updates SpeakingStats running average and deduplicated weakPhrases cap", () => {
    const init: SpeakingStats = {
      totalPracticed: 0,
      avgAccuracyPercent: 0,
      lastPracticedAt: null,
      weakPhrases: [],
    };
    const s1 = updateSpeakingStats(
      init,
      80,
      ["Schedule", "invoice"],
      "2026-05-10T09:00:00.000Z",
    );
    assert.equal(s1.totalPracticed, 1);
    assert.equal(s1.avgAccuracyPercent, 80);
    assert.deepEqual(s1.weakPhrases, ["schedule", "invoice"]);

    const manyWords = Array.from({ length: 25 }, (_, i) => `word${i}`);
    const s2 = updateSpeakingStats(
      s1,
      100,
      ["invoice", ...manyWords],
      "2026-05-10T09:05:00.000Z",
    );
    assert.equal(s2.totalPracticed, 2);
    assert.equal(s2.avgAccuracyPercent, 90);
    assert.equal(s2.weakPhrases.length, 20);
    assert.equal(s2.weakPhrases[0], "invoice");
  });
});

describe("storage backup serialization, validation & secret isolation", () => {
  it("27. round-trips full AppState through serializeBackupJson and parseAndValidateBackupJson", () => {
    const state: AppState = {
      ...createDefaultAppState(),
      settings: {
        targetScore: 750,
        examDate: "2026-07-15",
        dailyMinutes: 60,
        themeMode: "dark",
        ttsRate: 0.95,
      },
      sessions: [makeSession()],
      vocabularyState: [
        recordVocabOutcome(undefined, "invoice", false, "2026-05-10", "2026-05-10T09:00:00.000Z"),
      ],
      speakingStats: {
        totalPracticed: 3,
        avgAccuracyPercent: 88,
        lastPracticedAt: "2026-05-10T09:30:00.000Z",
        weakPhrases: ["postpone"],
      },
    };

    const json = serializeBackupJson(state);
    const restored = parseAndValidateBackupJson(json);
    assert.equal(restored.ok, true);
    if (restored.ok) {
      assert.deepEqual(restored.state, state);
    }
  });

  it("28. guarantees LocalSecrets are NEVER serialized into backup JSON", () => {
    const secrets = createDefaultLocalSecrets();
    assert.equal(secrets.syncEndpointUrl, "");
    assert.equal(secrets.syncAuthToken, "");
    assert.equal(secrets.geminiApiKey, "");

    // Intentionally pollute a state object with secret fields at runtime
    const pollutedState = {
      ...createDefaultAppState(),
      syncEndpointUrl: "https://secret.example.com/hook",
      syncAuthToken: "super-secret-bearer-token-123",
      geminiApiKey: "AIzaSySecretKeyDoNotLeak",
      settings: {
        ...createDefaultAppState().settings,
        geminiApiKey: "AIzaSyNestedSecretKey",
        syncAuthToken: "nested-token",
      },
    } as unknown as AppState;

    const json = serializeBackupJson(pollutedState);
    assert.equal(json.includes("super-secret-bearer-token-123"), false);
    assert.equal(json.includes("AIzaSySecretKeyDoNotLeak"), false);
    assert.equal(json.includes("AIzaSyNestedSecretKey"), false);
    assert.equal(json.includes("syncEndpointUrl"), false);
    assert.equal(json.includes("syncAuthToken"), false);
    assert.equal(json.includes("geminiApiKey"), false);
  });

  it("29. rejects invalid/corrupted backup JSON gracefully and sanitizes out-of-range settings", () => {
    assert.equal(parseAndValidateBackupJson("").ok, false);
    assert.equal(parseAndValidateBackupJson("{not valid json").ok, false);
    assert.equal(parseAndValidateBackupJson("[]").ok, false);
    assert.equal(parseAndValidateBackupJson('{"unrelated":true}').ok, false);
    assert.equal(
      parseAndValidateBackupJson('{"schemaVersion":99,"sessions":[]}').ok,
      false,
    );
    assert.equal(
      parseAndValidateBackupJson('{"schemaVersion":1,"sessions":"corrupted"}').ok,
      false,
    );

    const clamped = parseAndValidateBackupJson(
      JSON.stringify({
        schemaVersion: 1,
        settings: {
          targetScore: 1500,
          examDate: "2026-02-30", // invalid calendar date -> null
          dailyMinutes: 2,
          themeMode: "neon",
          ttsRate: 9.9,
        },
      }),
    );
    assert.equal(clamped.ok, true);
    if (clamped.ok) {
      assert.equal(clamped.state.settings.targetScore, 990);
      assert.equal(clamped.state.settings.examDate, null);
      assert.equal(clamped.state.settings.dailyMinutes, 5);
      assert.equal(clamped.state.settings.themeMode, "system");
      assert.equal(clamped.state.settings.ttsRate, 1.5);
    }
  });
});
