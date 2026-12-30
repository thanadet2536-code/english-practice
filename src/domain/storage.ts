import type {
  AppState,
  ContentPack,
  DiagnosticSummary,
  ErrorLogEntry,
  ErrorReason,
  LocalSecrets,
  QuestionPart,
  ReviewStage,
  SessionRecord,
  SessionType,
  SpeakingStats,
  StageOutcome,
  SyncStatus,
  UserSettings,
  VocabProgress,
} from "../types.ts";
import { isValidIsoDate } from "./spacedRepetition.ts";

export const APP_STATE_SCHEMA_VERSION = 1;

const VALID_PARTS = new Set<QuestionPart>([
  "part5",
  "part6",
  "part7",
  "listening",
]);
const VALID_REASONS = new Set<ErrorReason>([
  "vocab",
  "grammar",
  "time",
  "careless",
]);
const VALID_STAGES = new Set<ReviewStage>(["day3", "day7", "day14", "closed"]);
const VALID_OUTCOMES = new Set<StageOutcome>(["pending", "pass", "fail"]);
const VALID_SESSION_TYPES = new Set<SessionType>([
  "diagnostic",
  "part5",
  "reading",
  "listening",
  "error_review",
  "vocab",
  "speaking",
]);
const VALID_THEME_MODES = new Set<UserSettings["themeMode"]>([
  "system",
  "light",
  "dark",
]);
const VALID_VOCAB_STATUS = new Set<VocabProgress["status"]>([
  "new",
  "reviewing",
  "mastered",
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNonNegativeInt(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : fallback;
}

function asOptionalIsoDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return isValidIsoDate(trimmed) ? trimmed : null;
}

function asStringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

export function createDefaultAppState(): AppState {
  return {
    schemaVersion: APP_STATE_SCHEMA_VERSION,
    settings: {
      targetScore: null,
      examDate: null,
      dailyMinutes: null,
      themeMode: "system",
      ttsRate: 0.92,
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
}

export function createDefaultLocalSecrets(): LocalSecrets {
  return {
    syncEndpointUrl: "",
    syncAuthToken: "",
    geminiApiKey: "",
  };
}

export function sanitizeLocalSecrets(raw: unknown): LocalSecrets {
  if (!isPlainRecord(raw)) return createDefaultLocalSecrets();
  return {
    syncEndpointUrl:
      typeof raw.syncEndpointUrl === "string" ? raw.syncEndpointUrl.trim() : "",
    syncAuthToken:
      typeof raw.syncAuthToken === "string" ? raw.syncAuthToken.trim() : "",
    geminiApiKey:
      typeof raw.geminiApiKey === "string" ? raw.geminiApiKey.trim() : "",
  };
}

function sanitizeSettings(raw: unknown): UserSettings {
  const defaults = createDefaultAppState().settings;
  if (!isPlainRecord(raw)) return defaults;

  const targetScore =
    typeof raw.targetScore === "number" && Number.isFinite(raw.targetScore)
      ? Math.max(10, Math.min(990, Math.round(raw.targetScore)))
      : null;

  const examDate = asOptionalIsoDate(raw.examDate);

  const dailyMinutes =
    typeof raw.dailyMinutes === "number" && Number.isFinite(raw.dailyMinutes)
      ? Math.max(5, Math.min(480, Math.round(raw.dailyMinutes)))
      : null;

  const themeMode =
    typeof raw.themeMode === "string" &&
    VALID_THEME_MODES.has(raw.themeMode as UserSettings["themeMode"])
      ? (raw.themeMode as UserSettings["themeMode"])
      : defaults.themeMode;

  const ttsRate =
    typeof raw.ttsRate === "number" && Number.isFinite(raw.ttsRate)
      ? Math.max(0.5, Math.min(1.5, Number(raw.ttsRate.toFixed(2))))
      : defaults.ttsRate;

  return {
    targetScore,
    examDate,
    dailyMinutes,
    themeMode,
    ttsRate,
  };
}

function sanitizeDiagnostic(raw: unknown): DiagnosticSummary | null {
  if (raw === null || raw === undefined) return null;
  if (!isPlainRecord(raw)) return null;
  if (
    typeof raw.completedAt !== "string" ||
    typeof raw.sessionId !== "string"
  ) {
    return null;
  }

  const estimated =
    typeof raw.estimatedToeicReading === "number" &&
    Number.isFinite(raw.estimatedToeicReading)
      ? Math.max(5, Math.min(495, Math.round(raw.estimatedToeicReading / 5) * 5))
      : 5;

  return {
    completedAt: raw.completedAt,
    sessionId: raw.sessionId,
    totalCorrect: asNonNegativeInt(raw.totalCorrect),
    totalQuestions: asNonNegativeInt(raw.totalQuestions),
    estimatedToeicReading: estimated,
    part5Correct: asNonNegativeInt(raw.part5Correct),
    part5Total: asNonNegativeInt(raw.part5Total),
    readingCorrect: asNonNegativeInt(raw.readingCorrect),
    readingTotal: asNonNegativeInt(raw.readingTotal),
    guessedCount: asNonNegativeInt(raw.guessedCount),
    examSeconds: asNonNegativeInt(raw.examSeconds),
    reviewSeconds: asNonNegativeInt(raw.reviewSeconds),
    hardestPart: typeof raw.hardestPart === "string" ? raw.hardestPart : "ไม่มี",
    mostGuessedPart:
      typeof raw.mostGuessedPart === "string" ? raw.mostGuessedPart : "ไม่มี",
  };
}

function sanitizeSession(raw: unknown): SessionRecord | null {
  if (!isPlainRecord(raw)) return null;
  if (
    typeof raw.id !== "string" ||
    typeof raw.date !== "string" ||
    typeof raw.startedAt !== "string" ||
    typeof raw.finishedAt !== "string" ||
    typeof raw.type !== "string" ||
    !VALID_SESSION_TYPES.has(raw.type as SessionType)
  ) {
    return null;
  }

  let partBreakdown:
    | Record<string, { correct: number; total: number; guessed: number }>
    | undefined;
  if (isPlainRecord(raw.partBreakdown)) {
    partBreakdown = {};
    for (const [key, value] of Object.entries(raw.partBreakdown)) {
      if (isPlainRecord(value)) {
        partBreakdown[key] = {
          correct: asNonNegativeInt(value.correct),
          total: asNonNegativeInt(value.total),
          guessed: asNonNegativeInt(value.guessed),
        };
      }
    }
  }

  return {
    id: raw.id,
    date: raw.date,
    startedAt: raw.startedAt,
    finishedAt: raw.finishedAt,
    type: raw.type as SessionType,
    titleTh: typeof raw.titleTh === "string" ? raw.titleTh : "",
    examSeconds: asNonNegativeInt(raw.examSeconds),
    reviewSeconds: asNonNegativeInt(raw.reviewSeconds),
    reviewRatioMet: Boolean(raw.reviewRatioMet),
    correctCount: asNonNegativeInt(raw.correctCount),
    totalCount: asNonNegativeInt(raw.totalCount),
    scorePercent: Math.min(100, asNonNegativeInt(raw.scorePercent)),
    guessedCount: asNonNegativeInt(raw.guessedCount),
    ...(partBreakdown ? { partBreakdown } : {}),
    ...(raw.hardestPart === null || typeof raw.hardestPart === "string"
      ? { hardestPart: raw.hardestPart }
      : {}),
    ...(typeof raw.notesTh === "string" ? { notesTh: raw.notesTh } : {}),
  };
}

function sanitizeErrorLogEntry(raw: unknown): ErrorLogEntry | null {
  if (!isPlainRecord(raw)) return null;
  if (
    typeof raw.id !== "string" ||
    typeof raw.questionId !== "string" ||
    typeof raw.createdDate !== "string" ||
    typeof raw.day3Date !== "string" ||
    typeof raw.day7Date !== "string" ||
    typeof raw.day14Date !== "string"
  ) {
    return null;
  }

  const part = VALID_PARTS.has(raw.part as QuestionPart)
    ? (raw.part as QuestionPart)
    : "part5";
  const reason = VALID_REASONS.has(raw.reason as ErrorReason)
    ? (raw.reason as ErrorReason)
    : "grammar";
  const stage = VALID_STAGES.has(raw.stage as ReviewStage)
    ? (raw.stage as ReviewStage)
    : "day3";
  const day3Result = VALID_OUTCOMES.has(raw.day3Result as StageOutcome)
    ? (raw.day3Result as StageOutcome)
    : "pending";
  const day7Result = VALID_OUTCOMES.has(raw.day7Result as StageOutcome)
    ? (raw.day7Result as StageOutcome)
    : "pending";
  const day14Result = VALID_OUTCOMES.has(raw.day14Result as StageOutcome)
    ? (raw.day14Result as StageOutcome)
    : "pending";

  return {
    id: raw.id,
    questionId: raw.questionId,
    createdDate: raw.createdDate,
    sourceSet: typeof raw.sourceSet === "string" ? raw.sourceSet : "",
    part,
    wasGuessed: Boolean(raw.wasGuessed),
    wasWrong: Boolean(raw.wasWrong),
    selectedIndex:
      typeof raw.selectedIndex === "number" && Number.isInteger(raw.selectedIndex)
        ? raw.selectedIndex
        : null,
    reason,
    causeNoteTh: typeof raw.causeNoteTh === "string" ? raw.causeNoteTh : "",
    ruleToRememberTh:
      typeof raw.ruleToRememberTh === "string" ? raw.ruleToRememberTh : "",
    eliminationStrategyTh:
      typeof raw.eliminationStrategyTh === "string"
        ? raw.eliminationStrategyTh
        : "",
    spentSeconds: asNonNegativeInt(raw.spentSeconds),
    stage,
    day3Date: raw.day3Date,
    day3Result,
    day7Date: raw.day7Date,
    day7Result,
    day14Date: raw.day14Date,
    day14Result,
    nextDueDate: asStringOrNull(raw.nextDueDate),
    closed: Boolean(raw.closed),
    closedAt: asStringOrNull(raw.closedAt),
    lapses: asNonNegativeInt(raw.lapses),
  };
}

function sanitizeVocabProgress(raw: unknown): VocabProgress | null {
  if (!isPlainRecord(raw) || typeof raw.word !== "string" || !raw.word.trim()) {
    return null;
  }

  const status = VALID_VOCAB_STATUS.has(raw.status as VocabProgress["status"])
    ? (raw.status as VocabProgress["status"])
    : "new";
  const stage = VALID_STAGES.has(raw.stage as ReviewStage)
    ? (raw.stage as ReviewStage)
    : "day3";

  return {
    word: raw.word,
    status,
    stage,
    day3Date: asStringOrNull(raw.day3Date),
    day7Date: asStringOrNull(raw.day7Date),
    day14Date: asStringOrNull(raw.day14Date),
    nextDueDate: asStringOrNull(raw.nextDueDate),
    lastReviewedAt: asStringOrNull(raw.lastReviewedAt),
    lapses: asNonNegativeInt(raw.lapses),
  };
}

function sanitizeSpeakingStats(raw: unknown): SpeakingStats {
  const defaults = createDefaultAppState().speakingStats;
  if (!isPlainRecord(raw)) return defaults;

  const weakPhrases = Array.isArray(raw.weakPhrases)
    ? raw.weakPhrases
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .slice(0, 20)
    : [];

  return {
    totalPracticed: asNonNegativeInt(raw.totalPracticed),
    avgAccuracyPercent: Math.min(100, asNonNegativeInt(raw.avgAccuracyPercent)),
    lastPracticedAt: asStringOrNull(raw.lastPracticedAt),
    weakPhrases,
  };
}

function sanitizeSyncStatus(raw: unknown): SyncStatus {
  const defaults = createDefaultAppState().syncStatus;
  if (!isPlainRecord(raw)) return defaults;

  return {
    lastContentSyncAt: asStringOrNull(raw.lastContentSyncAt),
    cachedPackVersion: asNonNegativeInt(raw.cachedPackVersion),
    lastUplinkSyncAt: asStringOrNull(raw.lastUplinkSyncAt),
    lastUplinkError: asStringOrNull(raw.lastUplinkError),
    pendingUplinkQueueCount: asNonNegativeInt(raw.pendingUplinkQueueCount),
  };
}

function sanitizeCachedContentPack(raw: unknown): ContentPack | null {
  if (!isPlainRecord(raw)) return null;
  if (
    raw.schemaVersion !== APP_STATE_SCHEMA_VERSION ||
    typeof raw.packVersion !== "number" ||
    !Number.isInteger(raw.packVersion) ||
    raw.packVersion < 1 ||
    typeof raw.updatedAt !== "string" ||
    typeof raw.coachMessage !== "string" ||
    !Array.isArray(raw.ironRules) ||
    !Array.isArray(raw.weeklyPlan) ||
    !Array.isArray(raw.dailyTasks) ||
    !Array.isArray(raw.vocabulary) ||
    !Array.isArray(raw.questions)
  ) {
    return null;
  }

  return {
    schemaVersion: raw.schemaVersion,
    packVersion: raw.packVersion,
    updatedAt: raw.updatedAt,
    coachMessage: raw.coachMessage,
    ironRules: raw.ironRules.filter((r): r is string => typeof r === "string"),
    weeklyPlan: raw.weeklyPlan as ContentPack["weeklyPlan"],
    dailyTasks: raw.dailyTasks as ContentPack["dailyTasks"],
    vocabulary: raw.vocabulary as ContentPack["vocabulary"],
    questions: raw.questions as ContentPack["questions"],
    ...(Array.isArray(raw.speakingScenarios)
      ? { speakingScenarios: raw.speakingScenarios as ContentPack["speakingScenarios"] }
      : {}),
  };
}

/**
 * Serializes AppState to backup JSON by explicitly picking ONLY AppState keys.
 * Guarantees ZERO LocalSecrets fields (API keys, sync tokens, endpoints) can ever leak.
 */
export function serializeBackupJson(state: AppState): string {
  const safeState: AppState = {
    schemaVersion: APP_STATE_SCHEMA_VERSION,
    settings: sanitizeSettings(state.settings),
    diagnostic: sanitizeDiagnostic(state.diagnostic),
    sessions: Array.isArray(state.sessions)
      ? state.sessions
          .map(sanitizeSession)
          .filter((item): item is SessionRecord => item !== null)
      : [],
    errorLog: Array.isArray(state.errorLog)
      ? state.errorLog
          .map(sanitizeErrorLogEntry)
          .filter((item): item is ErrorLogEntry => item !== null)
      : [],
    vocabularyState: Array.isArray(state.vocabularyState)
      ? state.vocabularyState
          .map(sanitizeVocabProgress)
          .filter((item): item is VocabProgress => item !== null)
      : [],
    speakingStats: sanitizeSpeakingStats(state.speakingStats),
    cachedContentPack: sanitizeCachedContentPack(state.cachedContentPack),
    syncStatus: sanitizeSyncStatus(state.syncStatus),
  };

  return JSON.stringify(safeState, null, 2);
}

export type BackupParseResult =
  | { ok: true; state: AppState }
  | { ok: false; error: string };

const EXPECTED_ROOT_KEYS = [
  "schemaVersion",
  "settings",
  "diagnostic",
  "sessions",
  "errorLog",
  "vocabularyState",
  "speakingStats",
  "syncStatus",
];

/**
 * Validates and sanitizes an imported backup JSON string into a clean AppState.
 * Rejects malformed JSON, unsupported schemaVersion, or corrupted field types.
 */
export function parseAndValidateBackupJson(rawJson: string): BackupParseResult {
  if (typeof rawJson !== "string" || rawJson.trim().length === 0) {
    return { ok: false, error: "ข้อมูลสำรองว่างเปล่า" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "ไฟล์สำรองไม่ใช่รูปแบบ JSON ที่ถูกต้อง" };
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, error: "โครงสร้างข้อมูลสำรองต้องเป็น JSON Object" };
  }

  const hasRecognizedKey = EXPECTED_ROOT_KEYS.some((key) => key in parsed);
  if (!hasRecognizedKey) {
    return {
      ok: false,
      error: "ไม่พบข้อมูลของแอป English Practice ในไฟล์สำรองนี้",
    };
  }

  if (
    parsed.schemaVersion !== undefined &&
    parsed.schemaVersion !== APP_STATE_SCHEMA_VERSION
  ) {
    return {
      ok: false,
      error: `ไม่รองรับ schemaVersion: ${String(parsed.schemaVersion)}`,
    };
  }

  if (
    parsed.settings !== undefined &&
    parsed.settings !== null &&
    !isPlainRecord(parsed.settings)
  ) {
    return { ok: false, error: "ข้อมูล settings ในไฟล์สำรองไม่ถูกต้อง" };
  }

  if (
    parsed.diagnostic !== undefined &&
    parsed.diagnostic !== null &&
    !isPlainRecord(parsed.diagnostic)
  ) {
    return { ok: false, error: "ข้อมูล diagnostic ในไฟล์สำรองไม่ถูกต้อง" };
  }

  if (parsed.sessions !== undefined && !Array.isArray(parsed.sessions)) {
    return { ok: false, error: "ข้อมูล sessions ต้องเป็นรายการ (Array)" };
  }

  if (parsed.errorLog !== undefined && !Array.isArray(parsed.errorLog)) {
    return { ok: false, error: "ข้อมูล errorLog ต้องเป็นรายการ (Array)" };
  }

  if (
    parsed.vocabularyState !== undefined &&
    !Array.isArray(parsed.vocabularyState)
  ) {
    return {
      ok: false,
      error: "ข้อมูล vocabularyState ต้องเป็นรายการ (Array)",
    };
  }

  const sessions = Array.isArray(parsed.sessions)
    ? parsed.sessions
        .map(sanitizeSession)
        .filter((item): item is SessionRecord => item !== null)
    : [];

  const errorLog = Array.isArray(parsed.errorLog)
    ? parsed.errorLog
        .map(sanitizeErrorLogEntry)
        .filter((item): item is ErrorLogEntry => item !== null)
    : [];

  const vocabularyState = Array.isArray(parsed.vocabularyState)
    ? parsed.vocabularyState
        .map(sanitizeVocabProgress)
        .filter((item): item is VocabProgress => item !== null)
    : [];

  const state: AppState = {
    schemaVersion: APP_STATE_SCHEMA_VERSION,
    settings: sanitizeSettings(parsed.settings),
    diagnostic: sanitizeDiagnostic(parsed.diagnostic),
    sessions,
    errorLog,
    vocabularyState,
    speakingStats: sanitizeSpeakingStats(parsed.speakingStats),
    cachedContentPack: sanitizeCachedContentPack(parsed.cachedContentPack),
    syncStatus: sanitizeSyncStatus(parsed.syncStatus),
  };

  return { ok: true, state };
}
