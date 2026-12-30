import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { ContentPack, QuestionItem, SpeakingScenario } from "../types.ts";
import {
  ALL_BUNDLED_QUESTIONS,
  ALL_QUESTIONS,
  CORE_VOCABULARY,
  DEFAULT_CONTENT_PACK,
  DIAGNOSTIC_QUESTIONS,
  FREE_TALK_TOPICS,
  LISTENING_QUESTIONS,
  PRACTICE_EXTRA_QUESTIONS,
  SHADOWING_ITEMS,
  SPEAKING_SCENARIOS,
  findQuestionById,
  getMergedQuestions,
  getMergedSpeakingScenarios,
  getMergedVocabulary,
} from "./index.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..", "..");

function assertValidQuestion(q: QuestionItem): void {
  assert.ok(q.id.trim().length > 0, "Question id must be non-empty");
  assert.ok(q.prompt.trim().length > 0, `Prompt missing on ${q.id}`);
  assert.equal(q.choices.length, 4, `${q.id} must have exactly 4 choices`);
  const normalizedChoices = new Set(q.choices.map((c) => c.trim().toLowerCase()));
  assert.equal(
    normalizedChoices.size,
    4,
    `${q.id} must have 4 distinct choices`
  );
  for (const choice of q.choices) {
    assert.ok(choice.trim().length > 0, `${q.id} has an empty choice`);
  }
  assert.ok(
    Number.isInteger(q.answerIndex) &&
      q.answerIndex >= 0 &&
      q.answerIndex < q.choices.length,
    `${q.id} has out-of-range answerIndex ${q.answerIndex}`
  );
  assert.ok(
    q.explanationTh.trim().length > 10,
    `${q.id} must have a clear Thai explanation`
  );
  assert.ok(
    (q.ruleToRememberTh ?? "").trim().length > 5,
    `${q.id} must have ruleToRememberTh`
  );
  assert.ok(
    (q.eliminationHintTh ?? "").trim().length > 5,
    `${q.id} must have eliminationHintTh`
  );
  assert.doesNotMatch(
    `${q.explanationTh} ${q.eliminationHintTh ?? ""}`,
    /(?:ข้อ|ตัวเลือก|ตัด)\s*[A-D]\b|\([A-D]\)/,
    `${q.id} hints/explanations must be shuffle-safe (no hardcoded A/B/C/D choice letters)`
  );
}

function assertValidScenario(scenario: SpeakingScenario): void {
  assert.ok(scenario.id.trim().length > 0);
  assert.ok(scenario.titleTh.trim().length > 0);
  assert.ok(scenario.contextTh.trim().length > 0);
  assert.ok(
    ["work", "toeic", "travel", "daily"].includes(scenario.category),
    `Invalid category on ${scenario.id}`
  );
  assert.equal(
    scenario.turns.length,
    3,
    `Scenario ${scenario.id} should have 3 turns`
  );
  for (const turn of scenario.turns) {
    assert.ok(turn.id.trim().length > 0);
    assert.ok(turn.coachEn.trim().length > 0);
    assert.ok(turn.coachTh.trim().length > 0);
    assert.ok(turn.hintTh.trim().length > 0);
    assert.ok(turn.sampleAnswerEn.trim().length > 0);
    assert.ok(turn.sampleAnswerTh.trim().length > 0);
    assert.ok(
      turn.keyPhrases.length >= 2 && turn.keyPhrases.length <= 4,
      `Turn ${turn.id} should have 2-4 keyPhrases`
    );
    assert.ok(
      turn.timeLimitSec >= 20 && turn.timeLimitSec <= 35,
      `Turn ${turn.id} timeLimitSec should be 20..35s`
    );
    const normalizedSample = turn.sampleAnswerEn.toLowerCase();
    for (const phrase of turn.keyPhrases) {
      assert.ok(
        normalizedSample.includes(phrase.toLowerCase()),
        `Turn ${turn.id} sampleAnswerEn must contain keyPhrase "${phrase}"`
      );
    }
  }
}

describe("Diagnostic & Practice Questions", () => {
  it("contains exactly 25 diagnostic questions: 15 Part 5 and 10 Part 6/7 across 3 passages", () => {
    assert.equal(DIAGNOSTIC_QUESTIONS.length, 25);

    const part5 = DIAGNOSTIC_QUESTIONS.filter((q) => q.part === "part5");
    const part6And7 = DIAGNOSTIC_QUESTIONS.filter(
      (q) => q.part === "part6" || q.part === "part7"
    );

    assert.equal(part5.length, 15);
    assert.equal(part6And7.length, 10);

    for (const q of DIAGNOSTIC_QUESTIONS) {
      assert.equal(q.isDiagnostic, true, `${q.id} should have isDiagnostic: true`);
      assertValidQuestion(q);
    }

    const passageCounts = new Map<string, number>();
    for (const q of part6And7) {
      assert.ok(q.passageId, `${q.id} must have passageId`);
      assert.ok(
        (q.passageTitle ?? "").trim().length > 0,
        `${q.id} must have passageTitle`
      );
      assert.ok(
        (q.passageText ?? "").trim().length > 80,
        `${q.id} must have passageText`
      );
      passageCounts.set(q.passageId, (passageCounts.get(q.passageId) ?? 0) + 1);
    }

    assert.equal(passageCounts.size, 3);
    assert.equal(passageCounts.get("diag-p1"), 3);
    assert.equal(passageCounts.get("diag-p2"), 3);
    assert.equal(passageCounts.get("diag-p3"), 4);
  });

  it("includes at least 12 extra non-diagnostic practice questions across Part 5 and Part 7", () => {
    assert.ok(PRACTICE_EXTRA_QUESTIONS.length >= 12);
    const extraP5 = PRACTICE_EXTRA_QUESTIONS.filter((q) => q.part === "part5");
    const extraP7 = PRACTICE_EXTRA_QUESTIONS.filter((q) => q.part === "part7");

    assert.ok(extraP5.length >= 6);
    assert.ok(extraP7.length >= 6);

    const extraPassages = new Set(extraP7.map((q) => q.passageId).filter(Boolean));
    assert.ok(extraPassages.size >= 2);

    for (const q of PRACTICE_EXTRA_QUESTIONS) {
      assert.equal(q.isDiagnostic, false);
      assertValidQuestion(q);
    }

    assert.equal(
      ALL_BUNDLED_QUESTIONS.length,
      DIAGNOSTIC_QUESTIONS.length + PRACTICE_EXTRA_QUESTIONS.length
    );
  });
});

describe("Core Vocabulary", () => {
  it("contains at least 40 unique core TOEIC vocabulary items with complete fields", () => {
    assert.ok(CORE_VOCABULARY.length >= 40);
    assert.equal(CORE_VOCABULARY.length, 45);

    const ids = new Set<string>();
    const words = new Set<string>();

    for (const item of CORE_VOCABULARY) {
      assert.ok(item.id.trim().length > 0);
      assert.ok(!ids.has(item.id), `Duplicate vocab id: ${item.id}`);
      ids.add(item.id);

      const lowerWord = item.word.trim().toLowerCase();
      assert.ok(lowerWord.length > 0);
      assert.ok(!words.has(lowerWord), `Duplicate vocab word: ${item.word}`);
      words.add(lowerWord);

      assert.ok((item.partOfSpeech ?? "").trim().length > 0);
      assert.ok(item.meaningTh.trim().length > 0);
      assert.ok(item.example.trim().length > 10);
      assert.ok((item.exampleTh ?? "").trim().length > 5);
      assert.ok((item.toeicTipTh ?? "").trim().length > 5);
    }
  });
});

describe("Listening Items", () => {
  it("contains at least 12 TTS listening items (10 MCQ + 6 Cloze)", () => {
    assert.ok(LISTENING_QUESTIONS.length >= 12);
    assert.equal(LISTENING_QUESTIONS.length, 16);

    const clozeItems = LISTENING_QUESTIONS.filter((q) => Boolean(q.clozeAnswer));
    const mcqItems = LISTENING_QUESTIONS.filter((q) => !q.clozeAnswer);

    assert.equal(mcqItems.length, 10);
    assert.equal(clozeItems.length, 6);

    for (const q of LISTENING_QUESTIONS) {
      assert.equal(q.part, "listening");
      assert.ok(
        (q.audioScript ?? "").trim().length > 15,
        `${q.id} must have audioScript`
      );
      assertValidQuestion(q);
    }

    for (const q of clozeItems) {
      assert.ok(
        q.prompt.includes("_____"),
        `Cloze ${q.id} prompt must contain _____`
      );
      const answer = (q.clozeAnswer ?? "").trim().toLowerCase();
      assert.ok(answer.length > 0);
      assert.equal(
        q.choices[q.answerIndex].trim().toLowerCase(),
        answer,
        `Cloze ${q.id} choices[answerIndex] must match clozeAnswer`
      );
      assert.ok(
        (q.audioScript ?? "").toLowerCase().includes(answer),
        `Cloze ${q.id} audioScript must contain "${answer}"`
      );
    }
  });
});

describe("Speaking Content", () => {
  it("contains at least 10 shadowing items, 6 roleplay scenarios (18 turns), and 5 free-talk topics", () => {
    assert.ok(SHADOWING_ITEMS.length >= 10);
    assert.equal(SHADOWING_ITEMS.length, 12);

    const shadowIds = new Set<string>();
    for (const item of SHADOWING_ITEMS) {
      assert.ok(!shadowIds.has(item.id), `Duplicate shadowing id: ${item.id}`);
      shadowIds.add(item.id);
      assert.ok(item.sentenceEn.trim().length > 15);
      assert.ok(item.meaningTh.trim().length > 5);
      assert.ok(item.focusTh.trim().length > 5);
      assert.ok(item.category.trim().length > 0);
    }

    assert.ok(SPEAKING_SCENARIOS.length >= 6);
    const scenarioIds = new Set<string>();
    const turnIds = new Set<string>();
    let totalTurns = 0;

    for (const scenario of SPEAKING_SCENARIOS) {
      assert.ok(!scenarioIds.has(scenario.id), `Duplicate scenario id: ${scenario.id}`);
      scenarioIds.add(scenario.id);
      assertValidScenario(scenario);
      for (const turn of scenario.turns) {
        assert.ok(!turnIds.has(turn.id), `Duplicate turn id: ${turn.id}`);
        turnIds.add(turn.id);
        totalTurns += 1;
      }
    }
    assert.equal(totalTurns, 18);

    assert.equal(FREE_TALK_TOPICS.length, 5);
    const topicIds = new Set<string>();
    for (const topic of FREE_TALK_TOPICS) {
      assert.ok(!topicIds.has(topic.id), `Duplicate topic id: ${topic.id}`);
      topicIds.add(topic.id);
      assert.ok(topic.titleTh.trim().length > 0);
      assert.ok(topic.starterEn.trim().length > 10);
      assert.ok(topic.starterTh.trim().length > 5);
      assert.ok(topic.systemContextEn.trim().length > 20);
    }
  });
});

describe("Global Uniqueness, Default Plan & Lookup Helpers", () => {
  it("ensures every bundled question ID is globally unique across all parts", () => {
    const ids = new Set<string>();
    for (const q of ALL_QUESTIONS) {
      assert.ok(!ids.has(q.id), `Duplicate question id: ${q.id}`);
      ids.add(q.id);
    }
    assert.equal(
      ids.size,
      ALL_BUNDLED_QUESTIONS.length + LISTENING_QUESTIONS.length
    );
  });

  it("provides valid DEFAULT_CONTENT_PACK with 8-week roadmap and 3 iron rules", () => {
    assert.equal(DEFAULT_CONTENT_PACK.schemaVersion, 1);
    assert.equal(DEFAULT_CONTENT_PACK.packVersion, 1);
    assert.ok(DEFAULT_CONTENT_PACK.coachMessage.trim().length > 20);
    assert.equal(DEFAULT_CONTENT_PACK.ironRules.length, 3);
    assert.equal(DEFAULT_CONTENT_PACK.weeklyPlan.length, 8);
    DEFAULT_CONTENT_PACK.weeklyPlan.forEach((wp, idx) => {
      assert.equal(wp.week, idx + 1);
      assert.ok(wp.focus.trim().length > 0);
      assert.ok(wp.tasks.length >= 2);
    });
    assert.ok(DEFAULT_CONTENT_PACK.dailyTasks.length >= 5);
  });

  it("finds bundled and supplemental questions via findQuestionById and merges cleanly", () => {
    assert.equal(findQuestionById("diag-p5-01")?.id, "diag-p5-01");
    assert.equal(findQuestionById("list-cloze-03")?.id, "list-cloze-03");
    assert.equal(findQuestionById("non-existent-id"), undefined);

    const extraQ: QuestionItem = {
      id: "remote-q-99",
      part: "part5",
      prompt: "Please submit your report _____ Friday.",
      choices: ["by", "during", "between", "among"],
      answerIndex: 0,
      explanationTh: "ใช้ by กับเส้นตาย",
    };
    assert.equal(findQuestionById("remote-q-99", [extraQ])?.id, "remote-q-99");
    assert.equal(
      getMergedQuestions([extraQ]).length,
      ALL_QUESTIONS.length + 1
    );
    assert.equal(
      getMergedVocabulary([
        {
          id: "extra-v-1",
          word: "streamline",
          meaningTh: "ปรับขั้นตอนให้คล่องตัว",
          example: "We aim to streamline approvals.",
        },
      ]).length,
      CORE_VOCABULARY.length + 1
    );
    assert.equal(
      getMergedSpeakingScenarios().length,
      SPEAKING_SCENARIOS.length
    );
  });
});

describe("Root content-pack.json validation", () => {
  it("parses cleanly as valid ContentPack JSON with valid supplemental entries and zero ID collisions", () => {
    const raw = fs.readFileSync(
      path.join(REPO_ROOT, "content-pack.json"),
      "utf8"
    );
    const pack = JSON.parse(raw) as ContentPack;

    assert.equal(pack.schemaVersion, 1);
    assert.ok(
      Number.isInteger(pack.packVersion) && pack.packVersion >= 1,
      `packVersion must be integer >= 1, got ${pack.packVersion}`
    );
    assert.ok(!Number.isNaN(Date.parse(pack.updatedAt)));
    assert.ok(pack.coachMessage.trim().length > 0);
    assert.ok(Array.isArray(pack.ironRules) && pack.ironRules.length >= 1);
    assert.ok(Array.isArray(pack.weeklyPlan) && pack.weeklyPlan.length >= 1);
    for (const plan of pack.weeklyPlan) {
      assert.ok(Number.isInteger(plan.week) && plan.week >= 1);
      assert.ok(plan.focus.trim().length > 0);
      assert.ok(Array.isArray(plan.tasks) && plan.tasks.length >= 1);
    }
    assert.ok(Array.isArray(pack.dailyTasks) && pack.dailyTasks.length >= 1);

    assert.ok(Array.isArray(pack.vocabulary));
    const bundledWords = new Set(
      CORE_VOCABULARY.map((v) => v.word.toLowerCase())
    );
    const bundledVocabIds = new Set(CORE_VOCABULARY.map((v) => v.id));
    for (const v of pack.vocabulary) {
      if (v.id) {
        assert.ok(!bundledVocabIds.has(v.id), `Vocab ID collision: ${v.id}`);
      }
      assert.ok(
        !bundledWords.has(v.word.toLowerCase()),
        `Supplemental vocab duplicates bundled word: ${v.word}`
      );
      assert.ok(v.meaningTh.trim().length > 0);
      assert.ok(v.example.trim().length > 10);
    }

    assert.ok(Array.isArray(pack.questions));
    const bundledQIds = new Set(ALL_QUESTIONS.map((q) => q.id));
    for (const q of pack.questions) {
      assert.ok(!bundledQIds.has(q.id), `Question ID collision: ${q.id}`);
      assertValidQuestion(q);
    }

    if (pack.speakingScenarios !== undefined) {
      assert.ok(Array.isArray(pack.speakingScenarios));
      const bundledScenarioIds = new Set(SPEAKING_SCENARIOS.map((s) => s.id));
      for (const scenario of pack.speakingScenarios) {
        assert.ok(
          !bundledScenarioIds.has(scenario.id),
          `Scenario ID collision: ${scenario.id}`
        );
        assertValidScenario(scenario);
      }
    }
  });
});
