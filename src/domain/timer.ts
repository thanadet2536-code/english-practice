export interface CountdownTimer {
  startedAtMs: number;
  deadlineMs: number;
  durationSec: number;
}

export interface ReviewProgress {
  requiredSeconds: number;
  reviewSeconds: number;
  ratio: number;
  percent: number;
  isMet: boolean;
  remainingSeconds: number;
}

/**
 * Wall-clock persistent countdown timer (Iron Rule #2).
 * Computes remaining time strictly from timestamps so switching apps
 * or backgrounding never pauses the exam block.
 */
export function createCountdownTimer(
  durationSec: number,
  nowMs: number = Date.now(),
): CountdownTimer {
  const safeDuration = Number.isFinite(durationSec)
    ? Math.max(0, Math.round(durationSec))
    : 0;
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  return {
    startedAtMs: safeNow,
    deadlineMs: safeNow + safeDuration * 1000,
    durationSec: safeDuration,
  };
}

export function getRemainingSeconds(
  timer: CountdownTimer,
  nowMs: number = Date.now(),
): number {
  return Math.max(0, Math.ceil((timer.deadlineMs - nowMs) / 1000));
}

export function isTimerExpired(
  timer: CountdownTimer,
  nowMs: number = Date.now(),
): boolean {
  return nowMs >= timer.deadlineMs;
}

export function getElapsedSeconds(
  startedAtMs: number,
  nowMs: number = Date.now(),
): number {
  return Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
}

export function formatMmSs(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Iron Rule #1 — 1:1 Review Ratio.
 * Target review time equals exam time (exact 1:1), or 100% met when examSeconds <= 0.
 */
export function computeReviewProgress(
  examSeconds: number,
  reviewSeconds: number,
): ReviewProgress {
  const requiredSeconds = Number.isFinite(examSeconds)
    ? Math.max(0, Math.floor(examSeconds))
    : 0;
  const safeReviewSeconds = Number.isFinite(reviewSeconds)
    ? Math.max(0, Math.floor(reviewSeconds))
    : 0;

  if (requiredSeconds <= 0) {
    return {
      requiredSeconds: 0,
      reviewSeconds: safeReviewSeconds,
      ratio: 1,
      percent: 100,
      isMet: true,
      remainingSeconds: 0,
    };
  }

  const ratio = safeReviewSeconds / requiredSeconds;
  const isMet = safeReviewSeconds >= requiredSeconds;
  const percent = isMet
    ? 100
    : Math.min(99, Math.round(ratio * 100));
  const remainingSeconds = Math.max(0, requiredSeconds - safeReviewSeconds);

  return {
    requiredSeconds,
    reviewSeconds: safeReviewSeconds,
    ratio,
    percent,
    isMet,
    remainingSeconds,
  };
}
