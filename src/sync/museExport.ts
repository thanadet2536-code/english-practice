// Uplink export & optional custom HTTPS sync queue (English Practice -> Muse).
// Pure TypeScript module (no react-native / expo-* imports) so Node unit tests
// run directly with --experimental-strip-types.
//
// Security guarantee: LocalSecrets (syncEndpointUrl, syncAuthToken, geminiApiKey)
// and cachedContentPack are NEVER included in MuseExportPayload.

import type {
  AppState,
  DiagnosticSummary,
  ErrorLogEntry,
  ErrorReason,
  LocalSecrets,
  MuseExportPayload,
  SessionRecord,
  VocabProgress,
} from "../types.ts";

export const MUSE_EXPORT_SCHEMA_VERSION = 1;
export const DEFAULT_UPLINK_QUEUE_MAX = 10;
export const UPLINK_QUEUE_STORAGE_KEY = "englishpractice:uplinkQueue:v1";

const UPLINK_TIMEOUT_MS = 12_000;

export interface UplinkQueueItem {
  idempotencyKey: string;
  createdAt: string;
  payload: MuseExportPayload;
  attempts: number;
}

export interface FlushUplinkResult {
  remaining: UplinkQueueItem[];
  sentCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
}

const REASON_LABEL_TH: Record<ErrorReason, string> = {
  vocab: "คำศัพท์",
  grammar: "แกรมมาร์",
  time: "เวลาไม่พอ",
  careless: "สะเพร่า",
};

function cloneDiagnostic(d: DiagnosticSummary | null): DiagnosticSummary | null {
  if (!d) return null;
  return {
    completedAt: d.completedAt,
    sessionId: d.sessionId,
    totalCorrect: d.totalCorrect,
    totalQuestions: d.totalQuestions,
    estimatedToeicReading: d.estimatedToeicReading,
    part5Correct: d.part5Correct,
    part5Total: d.part5Total,
    readingCorrect: d.readingCorrect,
    readingTotal: d.readingTotal,
    guessedCount: d.guessedCount,
    examSeconds: d.examSeconds,
    reviewSeconds: d.reviewSeconds,
    hardestPart: d.hardestPart,
    mostGuessedPart: d.mostGuessedPart,
  };
}

function cloneSession(s: SessionRecord): SessionRecord {
  const out: SessionRecord = {
    id: s.id,
    date: s.date,
    startedAt: s.startedAt,
    finishedAt: s.finishedAt,
    type: s.type,
    titleTh: s.titleTh,
    examSeconds: s.examSeconds,
    reviewSeconds: s.reviewSeconds,
    reviewRatioMet: s.reviewRatioMet,
    correctCount: s.correctCount,
    totalCount: s.totalCount,
    scorePercent: s.scorePercent,
    guessedCount: s.guessedCount,
  };
  if (s.partBreakdown) {
    const pb: Record<string, { correct: number; total: number; guessed: number }> = {};
    for (const [k, v] of Object.entries(s.partBreakdown)) {
      pb[k] = { correct: v.correct, total: v.total, guessed: v.guessed };
    }
    out.partBreakdown = pb;
  }
  if (s.hardestPart !== undefined) out.hardestPart = s.hardestPart;
  if (s.notesTh !== undefined) out.notesTh = s.notesTh;
  return out;
}

function cloneErrorLogEntry(e: ErrorLogEntry): ErrorLogEntry {
  return {
    id: e.id,
    questionId: e.questionId,
    createdDate: e.createdDate,
    sourceSet: e.sourceSet,
    part: e.part,
    wasGuessed: e.wasGuessed,
    wasWrong: e.wasWrong,
    selectedIndex: e.selectedIndex,
    reason: e.reason,
    causeNoteTh: e.causeNoteTh,
    ruleToRememberTh: e.ruleToRememberTh,
    eliminationStrategyTh: e.eliminationStrategyTh,
    spentSeconds: e.spentSeconds,
    stage: e.stage,
    day3Date: e.day3Date,
    day3Result: e.day3Result,
    day7Date: e.day7Date,
    day7Result: e.day7Result,
    day14Date: e.day14Date,
    day14Result: e.day14Result,
    nextDueDate: e.nextDueDate,
    closed: e.closed,
    closedAt: e.closedAt,
    lapses: e.lapses,
  };
}

function cloneVocabProgress(v: VocabProgress): VocabProgress {
  return {
    word: v.word,
    status: v.status,
    stage: v.stage,
    day3Date: v.day3Date,
    day7Date: v.day7Date,
    day14Date: v.day14Date,
    nextDueDate: v.nextDueDate,
    lastReviewedAt: v.lastReviewedAt,
    lapses: v.lapses,
  };
}

/**
 * Explicitly constructs the whitelisted MuseExportPayload from AppState.
 * Never includes LocalSecrets, syncEndpointUrl, syncAuthToken, geminiApiKey,
 * UI-only preferences, or cachedContentPack.
 */
export function buildMuseExportPayload(
  state: AppState,
  nowIso: string = new Date().toISOString(),
): MuseExportPayload {
  return {
    schemaVersion: MUSE_EXPORT_SCHEMA_VERSION,
    exportedAt: nowIso,
    settings: {
      targetScore: state.settings.targetScore,
      examDate: state.settings.examDate,
      dailyMinutes: state.settings.dailyMinutes,
    },
    diagnostic: cloneDiagnostic(state.diagnostic),
    sessions: state.sessions.map(cloneSession),
    errorLog: state.errorLog.map(cloneErrorLogEntry),
    vocabularyState: state.vocabularyState.map(cloneVocabProgress),
    speakingSummary: {
      totalPracticed: state.speakingStats.totalPracticed,
      avgAccuracyPercent: state.speakingStats.avgAccuracyPercent,
      lastPracticedAt: state.speakingStats.lastPracticedAt,
      weakPhrases: [...state.speakingStats.weakPhrases],
    },
  };
}

function formatDurationTh(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs} วิ`;
  if (secs === 0) return `${mins} นาที`;
  return `${mins} นาที ${secs} วิ`;
}

/**
 * Clean, concise Thai summary ready to paste directly into chat with Muse.
 */
export function buildMuseThaiSummary(payload: MuseExportPayload): string {
  const lines: string[] = [];
  const exportDate = payload.exportedAt.slice(0, 10) || payload.exportedAt;

  lines.push(`สรุปผลฝึก English Practice สำหรับ Muse (${exportDate})`);
  lines.push("");

  // 1. Settings
  const targetText =
    payload.settings.targetScore !== null
      ? `${payload.settings.targetScore} คะแนน`
      : "ยังไม่ตั้ง";
  const examDateText = payload.settings.examDate ?? "ยังไม่ตั้ง";
  const dailyText =
    payload.settings.dailyMinutes !== null
      ? `${payload.settings.dailyMinutes} นาที/วัน`
      : "ยังไม่ตั้ง";
  lines.push("1) เป้าหมายและเวลาฝึก");
  lines.push(`- เป้าหมายคะแนน: ${targetText}`);
  lines.push(`- วันสอบ: ${examDateText}`);
  lines.push(`- เวลาว่างต่อวัน: ${dailyText}`);
  lines.push("");

  // 2. Diagnostic
  lines.push("2) ผล Diagnostic");
  if (payload.diagnostic) {
    const d = payload.diagnostic;
    lines.push(
      `- รวม: ${d.totalCorrect}/${d.totalQuestions} ข้อ (ประเมิน Reading ประมาณ ${d.estimatedToeicReading})`,
    );
    lines.push(
      `- แยกพาร์ต: Part 5 ได้ ${d.part5Correct}/${d.part5Total} | Reading ได้ ${d.readingCorrect}/${d.readingTotal}`,
    );
    lines.push(
      `- พาร์ตตึงมือ: ${d.hardestPart || "-"} | พาร์ตเดาเยอะ: ${d.mostGuessedPart || "-"} (เดารวม ${d.guessedCount} ข้อ)`,
    );
    lines.push(
      `- เวลาทำ ${formatDurationTh(d.examSeconds)} vs เวลาตรวจ ${formatDurationTh(d.reviewSeconds)}`,
    );
  } else {
    lines.push("- ยังไม่ได้ทำชุด Diagnostic");
  }
  lines.push("");

  // 3. Last 5 sessions (exam vs 1:1 review)
  lines.push("3) สถิติ 5 รอบล่าสุด (เวลาทำ vs เวลาตรวจ 1:1)");
  if (payload.sessions.length === 0) {
    lines.push("- ยังไม่มีประวัติการฝึก");
  } else {
    const recent = [...payload.sessions]
      .sort((a, b) => (b.finishedAt || b.date).localeCompare(a.finishedAt || a.date))
      .slice(0, 5);
    for (const s of recent) {
      const ratioStatus = s.reviewRatioMet ? "ผ่าน 1:1" : "ตรวจยังไม่ครบ 1:1";
      lines.push(
        `- ${s.date} | ${s.titleTh}: ${s.correctCount}/${s.totalCount} (${s.scorePercent}%), เดา ${s.guessedCount}, ทำ ${formatDurationTh(s.examSeconds)} / ตรวจ ${formatDurationTh(s.reviewSeconds)} [${ratioStatus}]`,
      );
    }
  }
  lines.push("");

  // 4. Error log
  const openErrors = payload.errorLog.filter((e) => !e.closed);
  const closedErrors = payload.errorLog.length - openErrors.length;
  const reasonCounts: Record<ErrorReason, number> = {
    vocab: 0,
    grammar: 0,
    time: 0,
    careless: 0,
  };
  for (const e of payload.errorLog) {
    reasonCounts[e.reason] = (reasonCounts[e.reason] ?? 0) + 1;
  }
  let topReasonText = "ยังไม่มีข้อมูล";
  let topCount = 0;
  for (const reason of Object.keys(reasonCounts) as ErrorReason[]) {
    if (reasonCounts[reason] > topCount) {
      topCount = reasonCounts[reason];
      topReasonText = `${REASON_LABEL_TH[reason]} (${topCount} ข้อ)`;
    }
  }
  lines.push("4) จุดผิดและคิวทวน Day 3/7/14");
  lines.push(
    `- ค้างทวน ${openErrors.length} ข้อ | ปิดจุดผิดแล้ว ${closedErrors} ข้อ (รวม ${payload.errorLog.length} ข้อ)`,
  );
  lines.push(`- สาเหตุที่ผิดบ่อยสุด: ${topReasonText}`);
  lines.push("");

  // 5. Vocabulary
  let vocabNew = 0;
  let vocabReviewing = 0;
  let vocabMastered = 0;
  for (const v of payload.vocabularyState) {
    if (v.status === "mastered") vocabMastered++;
    else if (v.status === "reviewing") vocabReviewing++;
    else vocabNew++;
  }
  lines.push("5) สถานะคำศัพท์");
  lines.push(
    `- จำได้แล้ว ${vocabMastered} คำ | กำลังทวน ${vocabReviewing} คำ | คำใหม่ ${vocabNew} คำ`,
  );
  lines.push("");

  // 6. Speaking summary
  const sp = payload.speakingSummary;
  lines.push("6) สรุปการฝึกพูด");
  lines.push(
    `- ฝึกแล้ว ${sp.totalPracticed} ครั้ง | ความแม่นยำเฉลี่ย ${sp.avgAccuracyPercent}%`,
  );
  if (sp.weakPhrases.length > 0) {
    lines.push(`- วลีที่ควรเน้นซ้ำ: ${sp.weakPhrases.slice(0, 5).join(", ")}`);
  }

  return lines.join("\n");
}

export function buildShareBundleText(payload: MuseExportPayload): string {
  return `${buildMuseThaiSummary(payload)}\n\n--- JSON สำหรับ Muse ---\n${JSON.stringify(payload, null, 2)}`;
}

/**
 * Validates the optional custom auto-sync endpoint URL setting:
 * - Empty/whitespace string is valid (means auto-sync is disabled).
 * - Non-empty string must be a valid HTTPS URL with a non-empty hostname.
 */
export function validateHttpsEndpoint(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === "") return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Helper checking whether custom auto-sync is both enabled (non-empty) and valid HTTPS. */
export function isHttpsEndpointEnabled(url: string): boolean {
  return url.trim().length > 0 && validateHttpsEndpoint(url);
}

let idempotencyCounter = 0;

function generateIdempotencyKey(exportedAt: string): string {
  idempotencyCounter += 1;
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (typeof g.crypto?.randomUUID === "function") {
    return `ep-${g.crypto.randomUUID()}`;
  }
  const stamp = exportedAt.replace(/[^0-9]/g, "").slice(0, 14) || String(Date.now());
  const rand = Math.random().toString(36).slice(2, 10);
  return `ep-${stamp}-${idempotencyCounter}-${rand}`;
}

export function enqueueUplinkPayload(
  queue: UplinkQueueItem[],
  payload: MuseExportPayload,
  maxItems: number = DEFAULT_UPLINK_QUEUE_MAX,
): UplinkQueueItem[] {
  const cap = Number.isInteger(maxItems) ? Math.max(0, maxItems) : DEFAULT_UPLINK_QUEUE_MAX;
  if (cap === 0) return [];

  const item: UplinkQueueItem = {
    idempotencyKey: generateIdempotencyKey(payload.exportedAt),
    createdAt: payload.exportedAt || new Date().toISOString(),
    payload,
    attempts: 0,
  };
  const next = [...queue, item];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

export async function flushUplinkQueue(
  queue: UplinkQueueItem[],
  secrets: Pick<LocalSecrets, "syncEndpointUrl" | "syncAuthToken">,
  fetchImpl: typeof fetch = fetch,
): Promise<FlushUplinkResult> {
  if (queue.length === 0) {
    return { remaining: [], sentCount: 0, lastSyncedAt: null, lastError: null };
  }

  const endpoint = secrets.syncEndpointUrl.trim();
  if (endpoint === "") {
    return {
      remaining: queue.map((item) => ({ ...item })),
      sentCount: 0,
      lastSyncedAt: null,
      lastError: null,
    };
  }
  if (!validateHttpsEndpoint(endpoint)) {
    return {
      remaining: queue.map((item) => ({ ...item })),
      sentCount: 0,
      lastSyncedAt: null,
      lastError: "URL ซิงก์อัตโนมัติต้องเป็น HTTPS เท่านั้น",
    };
  }

  const token = secrets.syncAuthToken.trim();
  let sentCount = 0;
  let lastSyncedAt: string | null = null;
  let lastError: string | null = null;
  const remaining: UplinkQueueItem[] = [];

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Idempotency-Key": item.idempotencyKey,
    };
    if (token.length > 0) {
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPLINK_TIMEOUT_MS);
    try {
      const res = await fetchImpl(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(item.payload),
        signal: controller.signal,
      });
      if (res.ok) {
        sentCount += 1;
        lastSyncedAt = new Date().toISOString();
      } else {
        lastError = `เซิร์ฟเวอร์ซิงก์ตอบกลับ HTTP ${res.status}`;
        remaining.push({ ...item, attempts: item.attempts + 1 });
        for (let j = i + 1; j < queue.length; j++) {
          remaining.push({ ...queue[j] });
        }
        break;
      }
    } catch (err) {
      lastError =
        err instanceof Error && err.name === "AbortError"
          ? "หมดเวลาการส่งข้อมูลซิงก์ จะเก็บไว้ในคิวเพื่อส่งซ้ำ"
          : "เชื่อมต่อเซิร์ฟเวอร์ซิงก์ไม่ได้ ข้อมูลถูกเก็บไว้ในคิวเพื่อส่งซ้ำ";
      remaining.push({ ...item, attempts: item.attempts + 1 });
      for (let j = i + 1; j < queue.length; j++) {
        remaining.push({ ...queue[j] });
      }
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  return { remaining, sentCount, lastSyncedAt, lastError };
}
