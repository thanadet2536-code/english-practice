import type { SpeakingStats, SpeakingTurn } from "../types.ts";

const CONTRACTIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bi'm\b/g, "i am"],
  [/\bi've\b/g, "i have"],
  [/\bi'll\b/g, "i will"],
  [/\bi'd\b/g, "i would"],
  [/\byou're\b/g, "you are"],
  [/\byou've\b/g, "you have"],
  [/\byou'll\b/g, "you will"],
  [/\byou'd\b/g, "you would"],
  [/\bhe's\b/g, "he is"],
  [/\bshe's\b/g, "she is"],
  [/\bit's\b/g, "it is"],
  [/\bwe're\b/g, "we are"],
  [/\bwe've\b/g, "we have"],
  [/\bwe'll\b/g, "we will"],
  [/\bwe'd\b/g, "we would"],
  [/\bthey're\b/g, "they are"],
  [/\bthey've\b/g, "they have"],
  [/\bthey'll\b/g, "they will"],
  [/\bthey'd\b/g, "they would"],
  [/\bthat's\b/g, "that is"],
  [/\bthere's\b/g, "there is"],
  [/\bhere's\b/g, "here is"],
  [/\bwhat's\b/g, "what is"],
  [/\bwho's\b/g, "who is"],
  [/\blet's\b/g, "let us"],
  [/\bcan't\b/g, "can not"],
  [/\bcannot\b/g, "can not"],
  [/\bwon't\b/g, "will not"],
  [/\bdon't\b/g, "do not"],
  [/\bdoesn't\b/g, "does not"],
  [/\bdidn't\b/g, "did not"],
  [/\bisn't\b/g, "is not"],
  [/\baren't\b/g, "are not"],
  [/\bwasn't\b/g, "was not"],
  [/\bweren't\b/g, "were not"],
  [/\bhaven't\b/g, "have not"],
  [/\bhasn't\b/g, "has not"],
  [/\bhadn't\b/g, "had not"],
  [/\bwouldn't\b/g, "would not"],
  [/\bcouldn't\b/g, "could not"],
  [/\bshouldn't\b/g, "should not"],
  [/\bmustn't\b/g, "must not"],
];

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "have",
  "will",
  "would",
  "could",
  "should",
  "are",
  "was",
  "were",
  "been",
  "into",
  "your",
  "our",
  "their",
  "you",
]);

export interface ShadowingToken {
  word: string;
  matched: boolean;
}

export interface ShadowingEvaluation {
  accuracyPercent: number;
  tokens: ShadowingToken[];
  missingWords: string[];
  feedbackTh: string;
}

export interface RoleplayTurnEvaluation {
  passed: boolean;
  scorePercent: number;
  matchedPhrases: string[];
  missingPhrases: string[];
  feedbackTh: string;
}

/**
 * Lowercases, expands common English contractions, removes punctuation,
 * and normalizes whitespace for reliable speech transcript comparison.
 */
export function normalizeEnglishText(text: string): string {
  let normalized = text
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC`]/g, "'");

  for (const [pattern, expansion] of CONTRACTIONS) {
    normalized = normalized.replace(pattern, expansion);
  }

  return normalized
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitWords(normalizedText: string): string[] {
  return normalizedText.length > 0 ? normalizedText.split(" ") : [];
}

/**
 * Order-preserving Longest Common Subsequence word alignment.
 * Ignores stray filler words ("um", "uh") while accurately highlighting dropped words.
 */
function computeMatchedTargetIndices(
  targetWords: string[],
  spokenWords: string[],
): Set<number> {
  const m = targetWords.length;
  const n = spokenWords.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (targetWords[i] === spokenWords[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const matched = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (targetWords[i] === spokenWords[j]) {
      matched.add(i);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  return matched;
}

export function evaluateShadowing(
  targetSentence: string,
  spokenTranscript: string,
): ShadowingEvaluation {
  const targetWords = splitWords(normalizeEnglishText(targetSentence));
  const spokenWords = splitWords(normalizeEnglishText(spokenTranscript));

  if (targetWords.length === 0) {
    return {
      accuracyPercent: 0,
      tokens: [],
      missingWords: [],
      feedbackTh: "ไม่มีประโยคต้นแบบสำหรับประเมิน",
    };
  }

  const matchedIndices = computeMatchedTargetIndices(targetWords, spokenWords);
  const tokens: ShadowingToken[] = targetWords.map((word, idx) => ({
    word,
    matched: matchedIndices.has(idx),
  }));

  const missingWords: string[] = [];
  const seenMissing = new Set<string>();
  for (const token of tokens) {
    if (!token.matched && !seenMissing.has(token.word)) {
      seenMissing.add(token.word);
      missingWords.push(token.word);
    }
  }

  const matchedCount = matchedIndices.size;
  const accuracyPercent = Math.round((matchedCount / targetWords.length) * 100);

  let feedbackTh: string;
  if (spokenWords.length === 0) {
    feedbackTh = "ยังไม่ได้ยินเสียงพูด ลองกดไมค์แล้วพูดช้า ๆ ชัด ๆ อีกครั้ง";
  } else if (accuracyPercent >= 90) {
    feedbackTh = "ยอดเยี่ยม! ออกเสียงครบถ้วนและชัดเจนมาก";
  } else if (accuracyPercent >= 75) {
    feedbackTh = `ดีมาก! เกือบครบทุกคำ ลองเน้นคำที่ตกหล่น: ${missingWords.slice(0, 4).join(", ")}`;
  } else if (accuracyPercent >= 50) {
    feedbackTh = `พอจับใจความได้ ลองฟังตัวอย่างซ้ำแล้วเน้นคำสำคัญ: ${missingWords.slice(0, 4).join(", ")}`;
  } else {
    feedbackTh = "ยังตกหล่นหลายคำ ลองฟังช้าลงแล้วพูดตามทีละช่วงสั้น ๆ";
  }

  return {
    accuracyPercent,
    tokens,
    missingWords,
    feedbackTh,
  };
}

function containsNormalizedPhrase(
  normalizedSpoken: string,
  normalizedPhrase: string,
): boolean {
  if (!normalizedPhrase) return false;
  return ` ${normalizedSpoken} `.includes(` ${normalizedPhrase} `);
}

export function evaluateRoleplayTurn(
  turn: SpeakingTurn,
  spokenTranscript: string,
): RoleplayTurnEvaluation {
  const normalizedSpoken = normalizeEnglishText(spokenTranscript);
  const spokenWords = splitWords(normalizedSpoken);

  const matchedPhrases: string[] = [];
  const missingPhrases: string[] = [];

  for (const phrase of turn.keyPhrases) {
    const normalizedPhrase = normalizeEnglishText(phrase);
    if (containsNormalizedPhrase(normalizedSpoken, normalizedPhrase)) {
      matchedPhrases.push(phrase);
    } else {
      missingPhrases.push(phrase);
    }
  }

  if (spokenWords.length === 0) {
    return {
      passed: false,
      scorePercent: 0,
      matchedPhrases,
      missingPhrases,
      feedbackTh: "ยังไม่มีข้อความจากการพูด ลองกดไมค์แล้วตอบเป็นประโยคสั้น ๆ อีกครั้ง",
    };
  }

  const phraseRatio =
    turn.keyPhrases.length > 0
      ? matchedPhrases.length / turn.keyPhrases.length
      : 1;

  const sampleContentWords = splitWords(
    normalizeEnglishText(turn.sampleAnswerEn),
  ).filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  const spokenSet = new Set(spokenWords);
  let sampleHits = 0;
  for (const word of sampleContentWords) {
    if (spokenSet.has(word)) sampleHits += 1;
  }
  const sampleOverlap =
    sampleContentWords.length > 0 ? sampleHits / sampleContentWords.length : 0;

  const phraseScore = phraseRatio * 75;
  const fluencyScore = Math.min(1, spokenWords.length / 6) * 15;
  const relevanceScore = Math.max(phraseRatio, sampleOverlap) * 10;

  const scorePercent = Math.max(
    0,
    Math.min(100, Math.round(phraseScore + fluencyScore + relevanceScore)),
  );

  const passed =
    turn.keyPhrases.length > 0
      ? phraseRatio >= 0.5 && scorePercent >= 60
      : spokenWords.length >= 3 && scorePercent >= 60;

  let feedbackTh: string;
  if (passed && missingPhrases.length === 0) {
    feedbackTh = "ผ่านยอดเยี่ยม! ใช้คีย์เวิร์ดครบถ้วนและสื่อสารได้ชัดเจน";
  } else if (passed) {
    feedbackTh = `ผ่านเกณฑ์เบื้องต้น ลองเติมคำสำคัญเพื่อให้น้ำเสียงชัดเจนขึ้น: ${missingPhrases.join(", ")}`;
  } else if (missingPhrases.length > 0) {
    feedbackTh = `ยังไม่ครบประเด็นหลัก ลองใช้คำสำคัญเหล่านี้ในประโยค: ${missingPhrases.join(", ")}`;
  } else {
    feedbackTh = "คำตอบยังสั้นไปเล็กน้อย ลองตอบให้ครบประโยคมากขึ้น";
  }

  return {
    passed,
    scorePercent,
    matchedPhrases,
    missingPhrases,
    feedbackTh,
  };
}

const MAX_WEAK_PHRASES = 20;

export function updateSpeakingStats(
  prev: SpeakingStats,
  accuracyPercent: number,
  missingWords: string[],
  nowIso: string,
): SpeakingStats {
  const safeAccuracy = Number.isFinite(accuracyPercent)
    ? Math.max(0, Math.min(100, Math.round(accuracyPercent)))
    : 0;
  const prevCount = Math.max(0, Math.floor(prev.totalPracticed));
  const totalPracticed = prevCount + 1;
  const avgAccuracyPercent = Math.round(
    (prev.avgAccuracyPercent * prevCount + safeAccuracy) / totalPracticed,
  );

  const mergedWeak: string[] = [];
  const seen = new Set<string>();

  for (const raw of [...missingWords, ...prev.weakPhrases]) {
    const cleaned = raw.trim().toLowerCase();
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned);
      mergedWeak.push(cleaned);
      if (mergedWeak.length >= MAX_WEAK_PHRASES) break;
    }
  }

  return {
    totalPracticed,
    avgAccuracyPercent,
    lastPracticedAt: nowIso,
    weakPhrases: mergedWeak,
  };
}
