import assert from "node:assert/strict";
import test from "node:test";
import type {
  AppState,
  ContentPack,
  QuestionItem,
  SpeakingScenario,
  VocabItem,
} from "../types.ts";
import {
  DEFAULT_CONTENT_PACK_URL,
  fetchContentPack,
  mergeContentWithPack,
  shouldApplyContentPack,
  validateContentPack,
} from "./contentPackSync.ts";
import {
  buildMuseExportPayload,
  buildMuseThaiSummary,
  buildShareBundleText,
  enqueueUplinkPayload,
  flushUplinkQueue,
  isHttpsEndpointEnabled,
  validateHttpsEndpoint,
} from "./museExport.ts";
import {
  GEMINI_FREE_TALK_URL,
  parseFreeTalkJson,
  sendFreeTalkMessage,
} from "./speakingAiClient.ts";

const minimalPackRaw = {
  schemaVersion: 1,
  packVersion: 1,
  updatedAt: "2026-12-30T17:47:00+07:00",
  coachMessage: "เริ่มจากทำชุด Diagnostic จับเวลาจริงก่อน",
  ironRules: [
    "ตรวจ 1 ต่อ 1",
    "จับเวลาทุกบล็อก",
    "ทวนซ้ำ Day 3 / Day 7 / Day 14",
  ],
  weeklyPlan: [
    {
      week: 1,
      focus: "วัดระดับและตั้งฐาน",
      tasks: ["ทำ Diagnostic", "ตรวจละเอียด 1:1"],
    },
  ],
  dailyTasks: [
    {
      id: "diagnostic-001",
      title: "ทำชุด Diagnostic จับเวลาจริง",
      type: "diagnostic",
      minutes: 60,
      reviewMinutes: 60,
    },
  ],
  vocabulary: [],
  questions: [],
};

const fullPackRaw = {
  ...minimalPackRaw,
  packVersion: 3,
  updatedAt: "2027-01-05T09:00:00+07:00",
  coachMessage: "สัปดาห์นี้เน้น Part 5 tense และ Reading จับเวลา",
  vocabulary: [
    {
      word: "Allocate",
      meaningTh: "จัดสรร",
      example: "We need to allocate more time to review.",
    },
    {
      id: "vocab:custom-01",
      word: "streamline",
      partOfSpeech: "v.",
      meaningTh: "ปรับกระบวนการให้คล่องตัว",
      example: "The software will streamline invoicing.",
      toeicTipTh: "พบบ่อยในบทอ่านธุรกิจ",
    },
  ],
  questions: [
    {
      id: "pack-q-1",
      part: "part5",
      prompt: "All staff must submit expense claims _____ Friday.",
      choices: ["by", "until", "during", "between"],
      answerIndex: 0,
      explanationTh: "ใช้ by กับเส้นตาย",
      suggestedReason: "grammar",
    },
  ],
  speakingScenarios: [
    {
      id: "pack-spk-1",
      titleTh: "ยืนยันตารางประชุม",
      contextTh: "ยืนยันเวลานัดกับทีมลูกค้า",
      category: "work",
      turns: [
        {
          id: "t1",
          coachEn: "Are we still on for 3 PM?",
          coachTh: "บ่ายสามโมงยังนัดเดิมไหม",
          hintTh: "ยืนยันและถามว่าต้องเตรียมอะไรเพิ่มไหม",
          sampleAnswerEn: "Yes, 3 PM still works for me.",
          sampleAnswerTh: "ใช่ครับ บ่ายสามโมงยังสะดวกครับ",
          keyPhrases: ["3 PM", "works for me"],
          timeLimitSec: 30,
        },
      ],
    },
  ],
};

function makeSampleAppState(): AppState {
  return {
    schemaVersion: 1,
    settings: {
      targetScore: 780,
      examDate: "2027-03-20",
      dailyMinutes: 90,
      themeMode: "dark",
      ttsRate: 0.95,
    },
    diagnostic: {
      completedAt: "2026-12-30T11:00:00.000Z",
      sessionId: "sess-diag-1",
      totalCorrect: 18,
      totalQuestions: 25,
      estimatedToeicReading: 340,
      part5Correct: 11,
      part5Total: 15,
      readingCorrect: 7,
      readingTotal: 10,
      guessedCount: 4,
      examSeconds: 1800,
      reviewSeconds: 1920,
      hardestPart: "part7",
      mostGuessedPart: "part5",
    },
    sessions: [
      {
        id: "sess-1",
        date: "2026-12-26",
        startedAt: "2026-12-26T10:00:00.000Z",
        finishedAt: "2026-12-26T11:00:00.000Z",
        type: "part5",
        titleTh: "Part 5 ชุด 1",
        examSeconds: 900,
        reviewSeconds: 960,
        reviewRatioMet: true,
        correctCount: 12,
        totalCount: 15,
        scorePercent: 80,
        guessedCount: 2,
      },
      {
        id: "sess-2",
        date: "2026-12-27",
        startedAt: "2026-12-27T10:00:00.000Z",
        finishedAt: "2026-12-27T11:00:00.000Z",
        type: "reading",
        titleTh: "Reading ชุด 1",
        examSeconds: 1200,
        reviewSeconds: 600,
        reviewRatioMet: false,
        correctCount: 7,
        totalCount: 10,
        scorePercent: 70,
        guessedCount: 3,
      },
      {
        id: "sess-3",
        date: "2026-12-28",
        startedAt: "2026-12-28T10:00:00.000Z",
        finishedAt: "2026-12-28T11:00:00.000Z",
        type: "listening",
        titleTh: "Listening ชุด 1",
        examSeconds: 600,
        reviewSeconds: 600,
        reviewRatioMet: true,
        correctCount: 8,
        totalCount: 10,
        scorePercent: 80,
        guessedCount: 1,
      },
      {
        id: "sess-4",
        date: "2026-12-29",
        startedAt: "2026-12-29T10:00:00.000Z",
        finishedAt: "2026-12-29T11:00:00.000Z",
        type: "part5",
        titleTh: "Part 5 ชุด 2",
        examSeconds: 900,
        reviewSeconds: 950,
        reviewRatioMet: true,
        correctCount: 13,
        totalCount: 15,
        scorePercent: 87,
        guessedCount: 1,
      },
      {
        id: "sess-5",
        date: "2026-12-30",
        startedAt: "2026-12-30T10:00:00.000Z",
        finishedAt: "2026-12-30T11:00:00.000Z",
        type: "diagnostic",
        titleTh: "Diagnostic รอบแรก",
        examSeconds: 1800,
        reviewSeconds: 1920,
        reviewRatioMet: true,
        correctCount: 18,
        totalCount: 25,
        scorePercent: 72,
        guessedCount: 4,
      },
      {
        id: "sess-6",
        date: "2026-12-31",
        startedAt: "2026-12-31T10:00:00.000Z",
        finishedAt: "2026-12-31T11:00:00.000Z",
        type: "reading",
        titleTh: "Reading ชุด 2",
        examSeconds: 1200,
        reviewSeconds: 1300,
        reviewRatioMet: true,
        correctCount: 9,
        totalCount: 10,
        scorePercent: 90,
        guessedCount: 0,
      },
    ],
    errorLog: [
      {
        id: "err-1",
        questionId: "q-1",
        createdDate: "2026-12-30",
        sourceSet: "diagnostic",
        part: "part5",
        wasGuessed: false,
        wasWrong: true,
        selectedIndex: 1,
        reason: "grammar",
        causeNoteTh: "สับสน tense",
        ruleToRememberTh: "ดูคำบอกเวลา",
        eliminationStrategyTh: "ตัดรูปที่ไม่ตรงประธาน",
        spentSeconds: 40,
        stage: "day3",
        day3Date: "2027-01-02",
        day3Result: "pending",
        day7Date: "2027-01-06",
        day7Result: "pending",
        day14Date: "2027-01-13",
        day14Result: "pending",
        nextDueDate: "2027-01-02",
        closed: false,
        closedAt: null,
        lapses: 0,
      },
      {
        id: "err-2",
        questionId: "q-2",
        createdDate: "2026-12-28",
        sourceSet: "part5",
        part: "part5",
        wasGuessed: true,
        wasWrong: false,
        selectedIndex: 0,
        reason: "grammar",
        causeNoteTh: "เดาถูกแต่ไม่ชัวร์",
        ruleToRememberTh: "by + deadline",
        eliminationStrategyTh: "ตัดคำเชื่อมเวลา",
        spentSeconds: 30,
        stage: "closed",
        day3Date: "2026-12-31",
        day3Result: "pass",
        day7Date: "2027-01-04",
        day7Result: "pass",
        day14Date: "2027-01-11",
        day14Result: "pass",
        nextDueDate: null,
        closed: true,
        closedAt: "2027-01-11",
        lapses: 0,
      },
      {
        id: "err-3",
        questionId: "q-3",
        createdDate: "2026-12-30",
        sourceSet: "reading",
        part: "part7",
        wasGuessed: false,
        wasWrong: true,
        selectedIndex: 3,
        reason: "time",
        causeNoteTh: "อ่านไม่ทัน",
        ruleToRememberTh: "สแกนคำถามก่อนอ่าน",
        eliminationStrategyTh: "ตัดคำตอบนอกบทความ",
        spentSeconds: 90,
        stage: "day7",
        day3Date: "2027-01-02",
        day3Result: "pass",
        day7Date: "2027-01-06",
        day7Result: "pending",
        day14Date: "2027-01-13",
        day14Result: "pending",
        nextDueDate: "2027-01-06",
        closed: false,
        closedAt: null,
        lapses: 1,
      },
    ],
    vocabularyState: [
      {
        word: "allocate",
        status: "mastered",
        stage: "closed",
        day3Date: null,
        day7Date: null,
        day14Date: null,
        nextDueDate: null,
        lastReviewedAt: "2026-12-30T10:00:00.000Z",
        lapses: 0,
      },
      {
        word: "streamline",
        status: "reviewing",
        stage: "day3",
        day3Date: "2027-01-02",
        day7Date: "2027-01-06",
        day14Date: "2027-01-13",
        nextDueDate: "2027-01-02",
        lastReviewedAt: "2026-12-30T10:00:00.000Z",
        lapses: 1,
      },
      {
        word: "compliance",
        status: "new",
        stage: "day3",
        day3Date: null,
        day7Date: null,
        day14Date: null,
        nextDueDate: null,
        lastReviewedAt: null,
        lapses: 0,
      },
    ],
    speakingStats: {
      totalPracticed: 8,
      avgAccuracyPercent: 86,
      lastPracticedAt: "2026-12-30T12:00:00.000Z",
      weakPhrases: ["reschedule", "follow up"],
    },
    cachedContentPack: validateContentPack(minimalPackRaw).ok
      ? (validateContentPack(minimalPackRaw) as { ok: true; pack: ContentPack }).pack
      : null,
    syncStatus: {
      lastContentSyncAt: "2026-12-30T10:00:00.000Z",
      cachedPackVersion: 1,
      lastUplinkSyncAt: null,
      lastUplinkError: null,
      pendingUplinkQueueCount: 0,
    },
  };
}

test("validateContentPack accepts minimal pack matching root content-pack.json", () => {
  const res = validateContentPack(minimalPackRaw);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.pack.schemaVersion, 1);
    assert.equal(res.pack.packVersion, 1);
    assert.equal(res.pack.dailyTasks.length, 1);
    assert.equal(res.pack.speakingScenarios, undefined);
  }
});

test("validateContentPack accepts full pack and normalizes missing vocabulary id", () => {
  const res = validateContentPack(fullPackRaw);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.pack.vocabulary.length, 2);
    assert.equal(res.pack.vocabulary[0].id, "vocab:allocate");
    assert.equal(res.pack.vocabulary[1].id, "vocab:custom-01");
    assert.equal(res.pack.questions.length, 1);
    assert.equal(res.pack.speakingScenarios?.length, 1);
  }
});

test("validateContentPack rejects wrong schemaVersion and invalid fields", () => {
  assert.equal(validateContentPack(null).ok, false);
  assert.equal(validateContentPack([]).ok, false);
  assert.equal(validateContentPack({ ...minimalPackRaw, schemaVersion: 2 }).ok, false);
  assert.equal(validateContentPack({ ...minimalPackRaw, packVersion: 0 }).ok, false);
  assert.equal(validateContentPack({ ...minimalPackRaw, packVersion: 1.5 }).ok, false);
  assert.equal(validateContentPack({ ...minimalPackRaw, updatedAt: "" }).ok, false);
  assert.equal(
    validateContentPack({
      ...minimalPackRaw,
      vocabulary: [{ word: "only-word" }],
    }).ok,
    false,
  );
  assert.equal(
    validateContentPack({
      ...minimalPackRaw,
      questions: [
        {
          id: "q1",
          part: "part5",
          prompt: "Test?",
          choices: ["A", "B"],
          answerIndex: 5,
          explanationTh: "อธิบาย",
        },
      ],
    }).ok,
    false,
  );
  assert.equal(
    validateContentPack({
      ...minimalPackRaw,
      questions: [
        {
          id: "q1",
          part: "invalid-part",
          prompt: "Test?",
          choices: ["A", "B"],
          answerIndex: 0,
          explanationTh: "อธิบาย",
        },
      ],
    }).ok,
    false,
  );
  assert.equal(
    validateContentPack({
      ...minimalPackRaw,
      speakingScenarios: [{ id: "s1", titleTh: "x", contextTh: "y", category: "bad", turns: [] }],
    }).ok,
    false,
  );
});

test("shouldApplyContentPack enforces strict version bump by default and allows equal on force", () => {
  assert.equal(shouldApplyContentPack(0, 1), true);
  assert.equal(shouldApplyContentPack(1, 2), true);
  assert.equal(shouldApplyContentPack(2, 2), false);
  assert.equal(shouldApplyContentPack(2, 2, { force: true }), true);
  assert.equal(shouldApplyContentPack(3, 2), false);
  assert.equal(shouldApplyContentPack(3, 2, { force: true }), false);
  assert.equal(shouldApplyContentPack(0, 0), false);
});

test("mergeContentWithPack merges coach fields and deduplicates/appends questions, vocab, scenarios", () => {
  const basePack = (validateContentPack(minimalPackRaw) as { ok: true; pack: ContentPack }).pack;
  const syncedPack = (validateContentPack(fullPackRaw) as { ok: true; pack: ContentPack }).pack;

  const baseQuestions: QuestionItem[] = [
    {
      id: "pack-q-1",
      part: "part5",
      prompt: "Old prompt",
      choices: ["a", "b"],
      answerIndex: 0,
      explanationTh: "old",
    },
    {
      id: "base-q-2",
      part: "part7",
      prompt: "Base reading question",
      choices: ["Yes", "No"],
      answerIndex: 1,
      explanationTh: "อธิบายฐาน",
    },
  ];
  const baseVocab: VocabItem[] = [
    {
      id: "vocab:allocate",
      word: "allocate",
      meaningTh: "แบ่งสรร (เก่า)",
      example: "Old example",
      toeicTipTh: "เก็บ tip เดิมไว้ได้",
    },
  ];
  const baseScenarios: SpeakingScenario[] = [
    {
      id: "base-spk-1",
      titleTh: "แนะนำตัว",
      contextTh: "สัมภาษณ์งาน",
      category: "work",
      turns: [
        {
          id: "bt1",
          coachEn: "Tell me about yourself.",
          coachTh: "แนะนำตัวหน่อย",
          hintTh: "บอกตำแหน่งและประสบการณ์",
          sampleAnswerEn: "I am a software engineer.",
          sampleAnswerTh: "ผมเป็นวิศวกรซอฟต์แวร์",
          keyPhrases: ["software engineer"],
          timeLimitSec: 30,
        },
      ],
    },
  ];

  const nullMerged = mergeContentWithPack(basePack, baseQuestions, baseVocab, baseScenarios, null);
  assert.equal(nullMerged.packVersion, 1);
  assert.equal(nullMerged.questions.length, 2);
  assert.equal(nullMerged.vocabulary.length, 1);
  assert.equal(nullMerged.speakingScenarios.length, 1);

  const merged = mergeContentWithPack(
    basePack,
    baseQuestions,
    baseVocab,
    baseScenarios,
    syncedPack,
  );
  assert.equal(merged.packVersion, 3);
  assert.equal(merged.coachMessage, syncedPack.coachMessage);
  assert.equal(merged.questions.length, 2); // pack-q-1 updated in place, base-q-2 preserved
  assert.equal(merged.questions[0].prompt, syncedPack.questions[0].prompt);
  assert.equal(merged.vocabulary.length, 2); // allocate deduped by word, streamline appended
  assert.equal(merged.vocabulary[0].meaningTh, "จัดสรร");
  assert.equal(merged.vocabulary[0].toeicTipTh, "เก็บ tip เดิมไว้ได้");
  assert.equal(merged.vocabulary[1].word, "streamline");
  assert.equal(merged.speakingScenarios.length, 2); // base-spk-1 + pack-spk-1
});

test("mergeContentWithPack falls back to base coachMessage/ironRules/plans when synced fields are empty", () => {
  const basePack = (validateContentPack(minimalPackRaw) as { ok: true; pack: ContentPack }).pack;
  const sparseSynced: ContentPack = {
    schemaVersion: 1,
    packVersion: 4,
    updatedAt: "2027-01-10T00:00:00Z",
    coachMessage: "",
    ironRules: [],
    weeklyPlan: [],
    dailyTasks: [],
    vocabulary: [],
    questions: [],
  };

  const merged = mergeContentWithPack(basePack, [], [], [], sparseSynced);
  assert.equal(merged.packVersion, 4);
  assert.equal(merged.coachMessage, basePack.coachMessage);
  assert.deepEqual(merged.ironRules, basePack.ironRules);
  assert.deepEqual(merged.weeklyPlan, basePack.weeklyPlan);
  assert.deepEqual(merged.dailyTasks, basePack.dailyTasks);
});

test("fetchContentPack enforces HTTPS, uses cache-buster + no-cache, and validates response", async () => {
  let called = false;
  const badUrlRes = await fetchContentPack("http://updates.krusabai.com/content-pack.json", (async () => {
    called = true;
    return new Response("{}");
  }) as typeof fetch);
  assert.equal(badUrlRes.ok, false);
  assert.equal(called, false);

  let seenUrl = "";
  let seenCacheControl = "";
  const okRes = await fetchContentPack(DEFAULT_CONTENT_PACK_URL, (async (input, init) => {
    seenUrl = String(input);
    const headers = init?.headers as Record<string, string> | undefined;
    seenCacheControl = headers?.["Cache-Control"] ?? "";
    return new Response(JSON.stringify(minimalPackRaw), { status: 200 });
  }) as typeof fetch);

  assert.equal(okRes.ok, true);
  assert.match(seenUrl, /^https:\/\/updates\.krusabai\.com\/english-practice\/content-pack\.json\?t=\d+$/);
  assert.equal(seenCacheControl, "no-cache");

  const httpErrRes = await fetchContentPack(DEFAULT_CONTENT_PACK_URL, (async () => {
    return new Response("Not Found", { status: 404 });
  }) as typeof fetch);
  assert.equal(httpErrRes.ok, false);
});

test("buildMuseExportPayload outputs exact schema and NEVER leaks secrets or cachedContentPack", () => {
  const pollutedState = {
    ...makeSampleAppState(),
    syncEndpointUrl: "https://secret-endpoint.example.com/ingest",
    syncAuthToken: "FAKE_TEST_SYNC_TOKEN_999",
    geminiApiKey: "FAKE_TEST_GEMINI_KEY_123",
    localSecrets: {
      syncEndpointUrl: "https://secret-endpoint.example.com/ingest",
      syncAuthToken: "FAKE_TEST_SYNC_TOKEN_999",
      geminiApiKey: "FAKE_TEST_GEMINI_KEY_123",
    },
  } as unknown as AppState;

  const payload = buildMuseExportPayload(pollutedState, "2026-12-31T08:00:00.000Z");

  assert.deepEqual(Object.keys(payload).sort(), [
    "diagnostic",
    "errorLog",
    "exportedAt",
    "schemaVersion",
    "sessions",
    "settings",
    "speakingSummary",
    "vocabularyState",
  ]);
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.exportedAt, "2026-12-31T08:00:00.000Z");
  assert.deepEqual(Object.keys(payload.settings).sort(), [
    "dailyMinutes",
    "examDate",
    "targetScore",
  ]);
  assert.equal(payload.speakingSummary.totalPracticed, 8);
  assert.equal(payload.speakingSummary.avgAccuracyPercent, 86);

  const serialized = JSON.stringify(payload);
  assert.equal(serialized.includes("syncEndpointUrl"), false);
  assert.equal(serialized.includes("syncAuthToken"), false);
  assert.equal(serialized.includes("geminiApiKey"), false);
  assert.equal(serialized.includes("FAKE_TEST_SYNC_TOKEN"), false);
  assert.equal(serialized.includes("FAKE_TEST_GEMINI_KEY"), false);
  assert.equal(serialized.includes("cachedContentPack"), false);
  assert.equal(serialized.includes("themeMode"), false);
  assert.equal(serialized.includes("ttsRate"), false);
});

test("buildMuseThaiSummary and buildShareBundleText include all coaching sections and JSON block", () => {
  const payload = buildMuseExportPayload(makeSampleAppState(), "2026-12-31T08:00:00.000Z");
  const summary = buildMuseThaiSummary(payload);

  assert.match(summary, /780 คะแนน/);
  assert.match(summary, /2027-03-20/);
  assert.match(summary, /90 นาที\/วัน/);
  assert.match(summary, /Part 5 ได้ 11\/15/);
  assert.match(summary, /Reading ได้ 7\/10/);
  assert.match(summary, /พาร์ตตึงมือ: part7/);
  assert.match(summary, /พาร์ตเดาเยอะ: part5/);
  // Should show 5 latest sessions (sess-6 down to sess-2), excluding oldest sess-1
  assert.match(summary, /Reading ชุด 2/);
  assert.match(summary, /ผ่าน 1:1/);
  assert.match(summary, /ตรวจยังไม่ครบ 1:1/);
  assert.equal(summary.includes("Part 5 ชุด 1"), false);
  // Error log open/closed + top reason
  assert.match(summary, /ค้างทวน 2 ข้อ \| ปิดจุดผิดแล้ว 1 ข้อ/);
  assert.match(summary, /แกรมมาร์ \(2 ข้อ\)/);
  // Vocab & speaking
  assert.match(summary, /จำได้แล้ว 1 คำ \| กำลังทวน 1 คำ \| คำใหม่ 1 คำ/);
  assert.match(summary, /ฝึกแล้ว 8 ครั้ง \| ความแม่นยำเฉลี่ย 86%/);

  const bundle = buildShareBundleText(payload);
  assert.ok(bundle.includes("--- JSON สำหรับ Muse ---\n"));
  const jsonPart = bundle.split("--- JSON สำหรับ Muse ---\n")[1];
  const reparsed = JSON.parse(jsonPart);
  assert.equal(reparsed.schemaVersion, 1);
  assert.equal(reparsed.settings.targetScore, 780);
});

test("buildMuseThaiSummary renders cleanly for a fresh empty state", () => {
  const emptyState: AppState = {
    schemaVersion: 1,
    settings: {
      targetScore: null,
      examDate: null,
      dailyMinutes: null,
      themeMode: "system",
      ttsRate: 1.0,
    },
    diagnostic: null,
    sessions: [],
    errorLog: [],
    vocabularyState: [],
    speakingStats: {
      totalPracticed: 0,
      avgAccuracyPercent: 0,
      lastPracticedAt: null,
      weakPhrases: [],
    },
    cachedContentPack: null,
    syncStatus: {
      lastContentSyncAt: null,
      cachedPackVersion: 0,
      lastUplinkSyncAt: null,
      lastUplinkError: null,
      pendingUplinkQueueCount: 0,
    },
  };

  const payload = buildMuseExportPayload(emptyState, "2026-12-30T00:00:00.000Z");
  const summary = buildMuseThaiSummary(payload);
  assert.match(summary, /ยังไม่ตั้ง/);
  assert.match(summary, /ยังไม่ได้ทำชุด Diagnostic/);
  assert.match(summary, /ยังไม่มีประวัติการฝึก/);
  assert.match(summary, /ค้างทวน 0 ข้อ \| ปิดจุดผิดแล้ว 0 ข้อ/);
  assert.match(summary, /ฝึกแล้ว 0 ครั้ง/);
});

test("validateHttpsEndpoint allows empty (disabled) and HTTPS, rejects HTTP and malformed URLs", () => {
  assert.equal(validateHttpsEndpoint(""), true);
  assert.equal(validateHttpsEndpoint("   "), true);
  assert.equal(validateHttpsEndpoint("https://sync.example.com/hook"), true);
  assert.equal(validateHttpsEndpoint("http://sync.example.com/hook"), false);
  assert.equal(validateHttpsEndpoint("ftp://sync.example.com/hook"), false);
  assert.equal(validateHttpsEndpoint("not a url"), false);

  assert.equal(isHttpsEndpointEnabled(""), false);
  assert.equal(isHttpsEndpointEnabled("https://sync.example.com/hook"), true);
  assert.equal(isHttpsEndpointEnabled("http://sync.example.com/hook"), false);
});

test("enqueueUplinkPayload creates unique idempotency keys and caps queue to maxItems", () => {
  const baseState = makeSampleAppState();
  let queue: ReturnType<typeof enqueueUplinkPayload> = [];
  for (let i = 1; i <= 12; i++) {
    const p = buildMuseExportPayload(baseState, `2026-12-30T10:00:${String(i).padStart(2, "0")}.000Z`);
    queue = enqueueUplinkPayload(queue, p, 10);
  }
  assert.equal(queue.length, 10);
  assert.equal(queue[0].payload.exportedAt, "2026-12-30T10:00:03.000Z");
  assert.equal(queue[9].payload.exportedAt, "2026-12-30T10:00:12.000Z");
  const keys = new Set(queue.map((q) => q.idempotencyKey));
  assert.equal(keys.size, 10);
});

test("flushUplinkQueue sends POST with idempotency + optional Bearer token and clears on 2xx", async () => {
  const payload = buildMuseExportPayload(makeSampleAppState(), "2026-12-31T08:00:00.000Z");
  const queue = enqueueUplinkPayload([], payload);

  const capturedHeaders: Record<string, string>[] = [];
  const capturedBodies: string[] = [];
  const mockFetch = (async (_url, init) => {
    capturedHeaders.push({ ...(init?.headers as Record<string, string>) });
    capturedBodies.push(String(init?.body ?? ""));
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  const resWithToken = await flushUplinkQueue(
    queue,
    { syncEndpointUrl: "https://sync.example.com/muse", syncAuthToken: "tok-123" },
    mockFetch,
  );
  assert.equal(resWithToken.sentCount, 1);
  assert.equal(resWithToken.remaining.length, 0);
  assert.equal(resWithToken.lastError, null);
  assert.ok(resWithToken.lastSyncedAt !== null);
  assert.equal(capturedHeaders[0]["Content-Type"], "application/json");
  assert.equal(capturedHeaders[0]["X-Idempotency-Key"], queue[0].idempotencyKey);
  assert.equal(capturedHeaders[0].Authorization, "Bearer tok-123");
  assert.equal(JSON.parse(capturedBodies[0]).schemaVersion, 1);

  // Without auth token: Authorization header must be omitted
  const resNoToken = await flushUplinkQueue(
    queue,
    { syncEndpointUrl: "https://sync.example.com/muse", syncAuthToken: "   " },
    mockFetch,
  );
  assert.equal(resNoToken.sentCount, 1);
  assert.equal("Authorization" in capturedHeaders[1], false);
});

test("flushUplinkQueue preserves unsent items on failure/offline and skips when endpoint disabled", async () => {
  const state = makeSampleAppState();
  let queue = enqueueUplinkPayload([], buildMuseExportPayload(state, "2026-12-31T08:00:00.000Z"));
  queue = enqueueUplinkPayload(queue, buildMuseExportPayload(state, "2026-12-31T08:05:00.000Z"));

  // Disabled endpoint: does not call fetch, keeps queue intact with no error
  let fetchCalled = false;
  const disabledRes = await flushUplinkQueue(
    queue,
    { syncEndpointUrl: "", syncAuthToken: "" },
    (async () => {
      fetchCalled = true;
      return new Response("", { status: 200 });
    }) as typeof fetch,
  );
  assert.equal(fetchCalled, false);
  assert.equal(disabledRes.remaining.length, 2);
  assert.equal(disabledRes.sentCount, 0);
  assert.equal(disabledRes.lastError, null);

  // First item succeeds, second item fails with HTTP 503 -> item 2 stays in remaining with attempts=1
  let callNum = 0;
  const partialRes = await flushUplinkQueue(
    queue,
    { syncEndpointUrl: "https://sync.example.com/muse", syncAuthToken: "" },
    (async () => {
      callNum += 1;
      if (callNum === 1) return new Response("ok", { status: 201 });
      return new Response("unavailable", { status: 503 });
    }) as typeof fetch,
  );
  assert.equal(partialRes.sentCount, 1);
  assert.equal(partialRes.remaining.length, 1);
  assert.equal(partialRes.remaining[0].idempotencyKey, queue[1].idempotencyKey);
  assert.equal(partialRes.remaining[0].attempts, 1);
  assert.match(partialRes.lastError ?? "", /503/);

  // Network exception keeps item queued with incremented attempts
  const offlineRes = await flushUplinkQueue(
    partialRes.remaining,
    { syncEndpointUrl: "https://sync.example.com/muse", syncAuthToken: "" },
    (async () => {
      throw new Error("Network offline");
    }) as typeof fetch,
  );
  assert.equal(offlineRes.sentCount, 0);
  assert.equal(offlineRes.remaining.length, 1);
  assert.equal(offlineRes.remaining[0].attempts, 2);
  assert.ok(offlineRes.lastError !== null);
});

test("sendFreeTalkMessage cleanly rejects missing API key or empty utterance without calling fetch", async () => {
  let called = false;
  const mockFetch = (async () => {
    called = true;
    return new Response("{}");
  }) as typeof fetch;

  const noKey = await sendFreeTalkMessage({
    apiKey: "   ",
    topicContextEn: "Ordering coffee",
    history: [],
    userUtteranceEn: "Can I have an iced americano?",
    fetchImpl: mockFetch,
  });
  assert.equal(noKey.ok, false);
  assert.equal(called, false);

  const noUtterance = await sendFreeTalkMessage({
    apiKey: "test-key",
    topicContextEn: "Ordering coffee",
    history: [],
    userUtteranceEn: "  ",
    fetchImpl: mockFetch,
  });
  assert.equal(noUtterance.ok, false);
  assert.equal(called, false);
});

test("sendFreeTalkMessage calls Gemini with x-goog-api-key header and parses raw + fenced JSON", async () => {
  let seenUrl = "";
  let seenHeaderKey = "";
  let seenMime = "";

  const mockJsonResponse = {
    candidates: [
      {
        content: {
          parts: [
            {
              text: '```json\n{"replyEn":"Sure, 2 PM works great!","replyTh":"ได้เลยครับ บ่ายสองโมงสะดวกเลย","recastEn":"Could we move the meeting to 2 PM?","tipTh":"ใช้ move ... to ... สำหรับเลื่อนเวลา"}\n```',
            },
          ],
        },
      },
    ],
  };

  const res = await sendFreeTalkMessage({
    apiKey: "user-byok-secret-key",
    topicContextEn: "Rescheduling a client meeting",
    history: [{ role: "assistant", textEn: "When would you like to meet?" }],
    userUtteranceEn: "Can we change meeting to 2 PM?",
    fetchImpl: (async (url, init) => {
      seenUrl = String(url);
      const headers = init?.headers as Record<string, string>;
      seenHeaderKey = headers["x-goog-api-key"];
      const parsedBody = JSON.parse(String(init?.body));
      seenMime = parsedBody.generationConfig?.responseMimeType ?? "";
      return new Response(JSON.stringify(mockJsonResponse), { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(seenUrl, GEMINI_FREE_TALK_URL);
  assert.equal(seenUrl.includes("user-byok-secret-key"), false);
  assert.equal(seenHeaderKey, "user-byok-secret-key");
  assert.equal(seenMime, "application/json");
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.replyEn, "Sure, 2 PM works great!");
    assert.equal(res.replyTh, "ได้เลยครับ บ่ายสองโมงสะดวกเลย");
    assert.equal(res.recastEn, "Could we move the meeting to 2 PM?");
    assert.match(res.tipTh, /move/);
  }

  // Error responses must never echo API key
  const authErr = await sendFreeTalkMessage({
    apiKey: "user-byok-secret-key",
    topicContextEn: "Meeting",
    history: [],
    userUtteranceEn: "Hello",
    fetchImpl: (async () => new Response("Unauthorized", { status: 401 })) as typeof fetch,
  });
  assert.equal(authErr.ok, false);
  if (!authErr.ok) {
    assert.equal(authErr.error.includes("user-byok-secret-key"), false);
  }

  // Direct parseFreeTalkJson handles plain JSON and rejects malformed JSON
  const plain = parseFreeTalkJson(
    '{"replyEn":"Nice job!","replyTh":"เยี่ยมมาก","recastEn":"I agree with you.","tipTh":"ดีแล้ว"}',
  );
  assert.equal(plain.ok, true);
  assert.equal(parseFreeTalkJson("not json at all").ok, false);
});
