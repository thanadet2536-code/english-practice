// Downlink sync for Muse -> English Practice content-pack.json on Cloudflare R2.
// Pure TypeScript module (no react-native / expo-* imports) so Node unit tests
// run directly with --experimental-strip-types.

import type {
  ContentPack,
  DailyTaskItem,
  ErrorReason,
  QuestionItem,
  QuestionPart,
  SpeakingScenario,
  SpeakingTurn,
  VocabItem,
  WeeklyPlanItem,
} from "../types.ts";

export const DEFAULT_CONTENT_PACK_URL =
  "https://updates.krusabai.com/english-practice/content-pack.json";

export const CONTENT_PACK_SCHEMA_VERSION = 1;

const FETCH_TIMEOUT_MS = 12_000;

const VALID_PARTS = new Set<QuestionPart>(["part5", "part6", "part7", "listening"]);
const VALID_REASONS = new Set<ErrorReason>(["vocab", "grammar", "time", "careless"]);
const VALID_SCENARIO_CATEGORIES = new Set<SpeakingScenario["category"]>([
  "work",
  "toeic",
  "travel",
  "daily",
]);

export type ContentPackValidationResult =
  | { ok: true; pack: ContentPack }
  | { ok: false; error: string };

export interface MergedContent {
  packVersion: number;
  updatedAt: string;
  coachMessage: string;
  ironRules: string[];
  weeklyPlan: WeeklyPlanItem[];
  dailyTasks: DailyTaskItem[];
  questions: QuestionItem[];
  vocabulary: VocabItem[];
  speakingScenarios: SpeakingScenario[];
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function isHttpsUrl(v: unknown): v is string {
  if (typeof v !== "string") return false;
  try {
    const parsed = new URL(v.trim());
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

function parseWeeklyPlan(raw: unknown): WeeklyPlanItem[] | null {
  if (!Array.isArray(raw)) return null;
  const out: WeeklyPlanItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (!Number.isInteger(item.week) || (item.week as number) < 1) return null;
    if (!isNonEmptyString(item.focus)) return null;
    if (!Array.isArray(item.tasks) || !item.tasks.every((t) => typeof t === "string")) {
      return null;
    }
    out.push({
      week: item.week as number,
      focus: item.focus.trim(),
      tasks: item.tasks.map((t) => (t as string).trim()).filter((t) => t.length > 0),
    });
  }
  return out;
}

function parseDailyTasks(raw: unknown): DailyTaskItem[] | null {
  if (!Array.isArray(raw)) return null;
  const out: DailyTaskItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (!isNonEmptyString(item.id)) return null;
    if (!isNonEmptyString(item.title)) return null;
    if (!isNonEmptyString(item.type)) return null;
    if (typeof item.minutes !== "number" || !Number.isFinite(item.minutes) || item.minutes < 0) {
      return null;
    }
    if (
      typeof item.reviewMinutes !== "number" ||
      !Number.isFinite(item.reviewMinutes) ||
      item.reviewMinutes < 0
    ) {
      return null;
    }
    out.push({
      id: item.id.trim(),
      title: item.title.trim(),
      type: item.type.trim(),
      minutes: item.minutes,
      reviewMinutes: item.reviewMinutes,
    });
  }
  return out;
}

function parseVocabulary(raw: unknown): VocabItem[] | null {
  if (!Array.isArray(raw)) return null;
  const out: VocabItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (!isNonEmptyString(item.word)) return null;
    if (!isNonEmptyString(item.meaningTh)) return null;
    if (!isNonEmptyString(item.example)) return null;
    const word = item.word.trim();
    const id = isNonEmptyString(item.id) ? item.id.trim() : `vocab:${word.toLowerCase()}`;
    const vocab: VocabItem = {
      id,
      word,
      meaningTh: item.meaningTh.trim(),
      example: item.example.trim(),
    };
    if (isNonEmptyString(item.partOfSpeech)) vocab.partOfSpeech = item.partOfSpeech.trim();
    if (isNonEmptyString(item.exampleTh)) vocab.exampleTh = item.exampleTh.trim();
    if (isNonEmptyString(item.toeicTipTh)) vocab.toeicTipTh = item.toeicTipTh.trim();
    out.push(vocab);
  }
  return out;
}

function parseQuestions(raw: unknown): QuestionItem[] | null {
  if (!Array.isArray(raw)) return null;
  const out: QuestionItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (!isNonEmptyString(item.id)) return null;
    if (typeof item.part !== "string" || !VALID_PARTS.has(item.part as QuestionPart)) return null;
    if (!isNonEmptyString(item.prompt)) return null;
    if (
      !Array.isArray(item.choices) ||
      item.choices.length < 2 ||
      !item.choices.every((c) => isNonEmptyString(c))
    ) {
      return null;
    }
    if (
      !Number.isInteger(item.answerIndex) ||
      (item.answerIndex as number) < 0 ||
      (item.answerIndex as number) >= item.choices.length
    ) {
      return null;
    }
    if (!isNonEmptyString(item.explanationTh)) return null;

    const q: QuestionItem = {
      id: item.id.trim(),
      part: item.part as QuestionPart,
      prompt: item.prompt.trim(),
      choices: (item.choices as string[]).map((c) => c.trim()),
      answerIndex: item.answerIndex as number,
      explanationTh: item.explanationTh.trim(),
    };
    if (isNonEmptyString(item.passageId)) q.passageId = item.passageId.trim();
    if (isNonEmptyString(item.passageTitle)) q.passageTitle = item.passageTitle.trim();
    if (isNonEmptyString(item.passageText)) q.passageText = item.passageText.trim();
    if (isNonEmptyString(item.audioScript)) q.audioScript = item.audioScript.trim();
    if (isNonEmptyString(item.clozeAnswer)) q.clozeAnswer = item.clozeAnswer.trim();
    if (
      typeof item.suggestedReason === "string" &&
      VALID_REASONS.has(item.suggestedReason as ErrorReason)
    ) {
      q.suggestedReason = item.suggestedReason as ErrorReason;
    }
    if (isNonEmptyString(item.ruleToRememberTh)) {
      q.ruleToRememberTh = item.ruleToRememberTh.trim();
    }
    if (isNonEmptyString(item.eliminationHintTh)) {
      q.eliminationHintTh = item.eliminationHintTh.trim();
    }
    if (typeof item.isDiagnostic === "boolean") {
      q.isDiagnostic = item.isDiagnostic;
    }
    out.push(q);
  }
  return out;
}

function parseSpeakingTurns(raw: unknown): SpeakingTurn[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: SpeakingTurn[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (!isNonEmptyString(item.id)) return null;
    if (!isNonEmptyString(item.coachEn)) return null;
    if (typeof item.coachTh !== "string") return null;
    if (typeof item.hintTh !== "string") return null;
    if (!isNonEmptyString(item.sampleAnswerEn)) return null;
    if (typeof item.sampleAnswerTh !== "string") return null;
    if (
      !Array.isArray(item.keyPhrases) ||
      !item.keyPhrases.every((k) => typeof k === "string")
    ) {
      return null;
    }
    if (
      typeof item.timeLimitSec !== "number" ||
      !Number.isFinite(item.timeLimitSec) ||
      item.timeLimitSec <= 0
    ) {
      return null;
    }
    out.push({
      id: item.id.trim(),
      coachEn: item.coachEn.trim(),
      coachTh: item.coachTh.trim(),
      hintTh: item.hintTh.trim(),
      sampleAnswerEn: item.sampleAnswerEn.trim(),
      sampleAnswerTh: item.sampleAnswerTh.trim(),
      keyPhrases: (item.keyPhrases as string[])
        .map((k) => k.trim())
        .filter((k) => k.length > 0),
      timeLimitSec: item.timeLimitSec,
    });
  }
  return out;
}

function parseSpeakingScenarios(raw: unknown): SpeakingScenario[] | null {
  if (!Array.isArray(raw)) return null;
  const out: SpeakingScenario[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (!isNonEmptyString(item.id)) return null;
    if (!isNonEmptyString(item.titleTh)) return null;
    if (!isNonEmptyString(item.contextTh)) return null;
    if (
      typeof item.category !== "string" ||
      !VALID_SCENARIO_CATEGORIES.has(item.category as SpeakingScenario["category"])
    ) {
      return null;
    }
    const turns = parseSpeakingTurns(item.turns);
    if (!turns) return null;
    out.push({
      id: item.id.trim(),
      titleTh: item.titleTh.trim(),
      contextTh: item.contextTh.trim(),
      category: item.category as SpeakingScenario["category"],
      turns,
    });
  }
  return out;
}

export function validateContentPack(raw: unknown): ContentPackValidationResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "ไฟล์ content pack ไม่ใช่ JSON object" };
  }
  if (raw.schemaVersion !== CONTENT_PACK_SCHEMA_VERSION) {
    return { ok: false, error: "content pack schemaVersion ไม่รองรับ (ต้องเป็น 1)" };
  }
  if (!Number.isInteger(raw.packVersion) || (raw.packVersion as number) < 1) {
    return { ok: false, error: "content pack packVersion ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป" };
  }
  if (!isNonEmptyString(raw.updatedAt)) {
    return { ok: false, error: "content pack ไม่มี updatedAt" };
  }
  if (typeof raw.coachMessage !== "string") {
    return { ok: false, error: "content pack coachMessage ไม่ถูกต้อง" };
  }
  if (!Array.isArray(raw.ironRules) || !raw.ironRules.every((r) => typeof r === "string")) {
    return { ok: false, error: "content pack ironRules ต้องเป็นรายการข้อความ" };
  }

  const weeklyPlan = parseWeeklyPlan(raw.weeklyPlan);
  if (!weeklyPlan) {
    return { ok: false, error: "content pack weeklyPlan มีรูปแบบไม่ถูกต้อง" };
  }
  const dailyTasks = parseDailyTasks(raw.dailyTasks);
  if (!dailyTasks) {
    return { ok: false, error: "content pack dailyTasks มีรูปแบบไม่ถูกต้อง" };
  }
  const vocabulary = parseVocabulary(raw.vocabulary);
  if (!vocabulary) {
    return { ok: false, error: "content pack vocabulary มีรูปแบบไม่ถูกต้อง" };
  }
  const questions = parseQuestions(raw.questions);
  if (!questions) {
    return { ok: false, error: "content pack questions มีรูปแบบไม่ถูกต้อง" };
  }

  let speakingScenarios: SpeakingScenario[] | undefined;
  if (raw.speakingScenarios !== undefined) {
    const parsedScenarios = parseSpeakingScenarios(raw.speakingScenarios);
    if (!parsedScenarios) {
      return { ok: false, error: "content pack speakingScenarios มีรูปแบบไม่ถูกต้อง" };
    }
    speakingScenarios = parsedScenarios;
  }

  const pack: ContentPack = {
    schemaVersion: CONTENT_PACK_SCHEMA_VERSION,
    packVersion: raw.packVersion as number,
    updatedAt: raw.updatedAt.trim(),
    coachMessage: raw.coachMessage.trim(),
    ironRules: (raw.ironRules as string[])
      .map((r) => r.trim())
      .filter((r) => r.length > 0),
    weeklyPlan,
    dailyTasks,
    vocabulary,
    questions,
  };
  if (speakingScenarios !== undefined) {
    pack.speakingScenarios = speakingScenarios;
  }
  return { ok: true, pack };
}

/**
 * Automatic sync applies only strictly newer packVersion.
 * Manual sync can pass `{ force: true }` to re-apply the same packVersion
 * (still never downgrading to an older version).
 */
export function shouldApplyContentPack(
  cachedPackVersion: number,
  incomingPackVersion: number,
  options?: { force?: boolean },
): boolean {
  if (!Number.isInteger(incomingPackVersion) || incomingPackVersion < 1) return false;
  const current =
    Number.isFinite(cachedPackVersion) && cachedPackVersion > 0 ? cachedPackVersion : 0;
  if (options?.force === true) {
    return incomingPackVersion >= current;
  }
  return incomingPackVersion > current;
}

function mergeById<T extends { id: string }>(...lists: (readonly T[] | undefined)[]): T[] {
  const result: T[] = [];
  const indexById = new Map<string, number>();
  for (const list of lists) {
    if (!list) continue;
    for (const item of list) {
      const key = item.id;
      const existingIdx = indexById.get(key);
      if (existingIdx !== undefined) {
        result[existingIdx] = { ...result[existingIdx], ...item };
      } else {
        indexById.set(key, result.length);
        result.push({ ...item });
      }
    }
  }
  return result;
}

function mergeVocabLists(...lists: (readonly VocabItem[] | undefined)[]): VocabItem[] {
  const result: VocabItem[] = [];
  const indexByWord = new Map<string, number>();
  const indexById = new Map<string, number>();

  for (const list of lists) {
    if (!list) continue;
    for (const item of list) {
      const wordKey = item.word.trim().toLowerCase();
      const idKey = item.id;
      const existingIdx = indexByWord.get(wordKey) ?? indexById.get(idKey);
      if (existingIdx !== undefined) {
        const prev = result[existingIdx];
        result[existingIdx] = {
          ...prev,
          ...item,
          id: prev.id || item.id,
        };
        indexByWord.set(wordKey, existingIdx);
        indexById.set(result[existingIdx].id, existingIdx);
      } else {
        const idx = result.length;
        result.push({ ...item });
        indexByWord.set(wordKey, idx);
        indexById.set(idKey, idx);
      }
    }
  }
  return result;
}

export function mergeContentWithPack(
  basePack: ContentPack,
  baseQuestions: QuestionItem[],
  baseVocab: VocabItem[],
  baseScenarios: SpeakingScenario[],
  syncedPack: ContentPack | null,
): MergedContent {
  const hasSynced = syncedPack !== null;
  return {
    packVersion: hasSynced ? syncedPack.packVersion : basePack.packVersion,
    updatedAt:
      hasSynced && syncedPack.updatedAt.trim().length > 0
        ? syncedPack.updatedAt
        : basePack.updatedAt,
    coachMessage:
      hasSynced && syncedPack.coachMessage.trim().length > 0
        ? syncedPack.coachMessage
        : basePack.coachMessage,
    ironRules:
      hasSynced && syncedPack.ironRules.length > 0
        ? [...syncedPack.ironRules]
        : [...basePack.ironRules],
    weeklyPlan:
      hasSynced && syncedPack.weeklyPlan.length > 0
        ? syncedPack.weeklyPlan.map((w) => ({ ...w, tasks: [...w.tasks] }))
        : basePack.weeklyPlan.map((w) => ({ ...w, tasks: [...w.tasks] })),
    dailyTasks:
      hasSynced && syncedPack.dailyTasks.length > 0
        ? syncedPack.dailyTasks.map((t) => ({ ...t }))
        : basePack.dailyTasks.map((t) => ({ ...t })),
    questions: mergeById(baseQuestions, basePack.questions, syncedPack?.questions),
    vocabulary: mergeVocabLists(baseVocab, basePack.vocabulary, syncedPack?.vocabulary),
    speakingScenarios: mergeById(
      baseScenarios,
      basePack.speakingScenarios,
      syncedPack?.speakingScenarios,
    ),
  };
}

export async function fetchContentPack(
  url: string = DEFAULT_CONTENT_PACK_URL,
  fetchImpl: typeof fetch = fetch,
): Promise<ContentPackValidationResult> {
  const trimmed = url.trim();
  if (!isHttpsUrl(trimmed)) {
    return { ok: false, error: "URL ของ content pack ต้องเป็น HTTPS เท่านั้น" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const bustUrl = `${trimmed}${trimmed.includes("?") ? "&" : "?"}t=${Date.now()}`;
    const res = await fetchImpl(bustUrl, {
      signal: controller.signal,
      headers: { "Cache-Control": "no-cache" },
    });
    if (!res.ok) {
      return { ok: false, error: `ดึง content pack ไม่สำเร็จ (HTTP ${res.status})` };
    }
    const raw: unknown = await res.json();
    return validateContentPack(raw);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, error: "หมดเวลาการเชื่อมต่อ content pack กรุณาลองใหม่" };
    }
    return {
      ok: false,
      error: "เชื่อมต่อเซิร์ฟเวอร์ content pack ไม่ได้ ระบบจะใช้ข้อมูลที่เก็บไว้ในเครื่องแทน",
    };
  } finally {
    clearTimeout(timer);
  }
}
