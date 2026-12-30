import { Ionicons } from "@expo/vector-icons";
import { useKeepAwake } from "expo-keep-awake";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { playUiCue, speakEnglish, stopEnglishSpeech } from "../audio/speechService";
import { TimerHeader } from "../components/TimerHeader";
import { findQuestionById } from "../data";
import {
  ERROR_REASON_LABELS,
  PART_LABELS,
  createCountdownTimer,
  getDueErrorEntries,
  getElapsedSeconds,
  getRemainingSeconds,
  isTimerExpired,
  shuffleQuestionChoices,
  todayIsoLocal,
} from "../domain";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { ErrorLogEntry, QuestionItem } from "../types";

export interface ErrorQueueFinishSummary {
  reviewedCount: number;
  passedCount: number;
  startedAtIso: string;
  totalSeconds: number;
}

export interface ErrorQueuePlayerProps {
  colors: AppColors;
  errorLog: ErrorLogEntry[];
  questions: QuestionItem[];
  ttsRate: number;
  onRecordOutcome: (
    entry: ErrorLogEntry,
    passedWithoutGuess: boolean,
    reviewDateIso: string,
  ) => void;
  onFinish: (summary: ErrorQueueFinishSummary) => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E"];
const QUESTION_TIME_LIMIT_SEC = 60;

interface QueueItem {
  entry: ErrorLogEntry;
  question: QuestionItem;
  shuffledChoices: string[];
  shuffledAnswerIndex: number;
}

export function ErrorQueuePlayer({
  colors,
  errorLog,
  questions,
  ttsRate,
  onRecordOutcome,
  onFinish,
}: ErrorQueuePlayerProps) {
  useKeepAwake();
  const insets = useSafeAreaInsets();

  const todayIso = useMemo(() => todayIsoLocal(), []);
  const sessionStartedMsRef = useRef<number>(Date.now());
  const sessionStartedIsoRef = useRef<string>(new Date().toISOString());

  // Snapshot the due queue once on mount with freshly shuffled choices!
  const queueItems = useMemo<QueueItem[]>(() => {
    const due = getDueErrorEntries(errorLog, todayIso);
    const seedBase = Date.now();
    const list: QueueItem[] = [];
    for (let i = 0; i < due.length; i++) {
      const entry = due[i];
      const q = findQuestionById(entry.questionId, questions);
      if (!q) continue;
      const shuffled = shuffleQuestionChoices(q, seedBase + i * 997);
      list.push({
        entry,
        question: q,
        shuffledChoices: shuffled.choices,
        shuffledAnswerIndex: shuffled.answerIndex,
      });
    }
    return list;
    // Intentionally snapshot on mount so mid-session state updates don't shift indices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [guessed, setGuessed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [passedCount, setPassedCount] = useState(0);
  const [completedAll, setCompletedAll] = useState(queueItems.length === 0);

  const timerRef = useRef(createCountdownTimer(QUESTION_TIME_LIMIT_SEC, Date.now()));
  const [remainingSec, setRemainingSec] = useState(QUESTION_TIME_LIMIT_SEC);

  const currentItem = queueItems[index];

  // Reset per-question 60s timer whenever advancing to a new item
  useEffect(() => {
    if (completedAll || !currentItem) return;
    timerRef.current = createCountdownTimer(QUESTION_TIME_LIMIT_SEC, Date.now());
    setRemainingSec(QUESTION_TIME_LIMIT_SEC);
    setSelectedIdx(null);
    setGuessed(false);
    setSubmitted(false);
    stopEnglishSpeech();
  }, [index, completedAll, currentItem]);

  useEffect(() => {
    if (completedAll || submitted || !currentItem) return;

    const syncClock = () => {
      const now = Date.now();
      const rem = getRemainingSeconds(timerRef.current, now);
      setRemainingSec(rem);
      if (isTimerExpired(timerRef.current, now)) {
        playUiCue("tick");
        setSubmitted(true);
      }
    };

    const interval = setInterval(syncClock, 250);
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") syncClock();
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [completedAll, submitted, currentItem]);

  useEffect(() => {
    return () => stopEnglishSpeech();
  }, []);

  const finishAndExit = useCallback(() => {
    stopEnglishSpeech();
    const totalSeconds = getElapsedSeconds(sessionStartedMsRef.current, Date.now());
    onFinish({
      reviewedCount,
      passedCount,
      startedAtIso: sessionStartedIsoRef.current,
      totalSeconds,
    });
  }, [onFinish, passedCount, reviewedCount]);

  const confirmExit = useCallback(() => {
    if (completedAll) {
      finishAndExit();
      return;
    }
    Alert.alert(
      "ออกจากคิวทวนจุดผิด?",
      `ข้อที่กดยืนยันแล้ว (${reviewedCount} ข้อ) ถูกบันทึกเรียบร้อยแล้ว ต้องการออกเลยหรือไม่?`,
      [
        { text: "ทวนต่อ", style: "cancel" },
        { text: "ออกเลย", onPress: finishAndExit },
      ],
    );
  }, [completedAll, finishAndExit, reviewedCount]);

  useEffect(() => {
    const backSub = BackHandler.addEventListener("hardwareBackPress", () => {
      confirmExit();
      return true;
    });
    return () => backSub.remove();
  }, [confirmExit]);

  if (completedAll || !currentItem) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.bg,
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 16),
          paddingHorizontal: 20,
          justifyContent: "center",
        }}
      >
        <View style={[styles.doneCard, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={[styles.doneIcon, { backgroundColor: colors.greenBg }]}>
            <Ionicons name="checkmark-done-circle" size={44} color={colors.green} />
          </View>
          <Text style={[styles.doneTitle, { color: colors.ink }]}>
            {queueItems.length === 0 ? "ไม่มีจุดผิดครบกำหนดวันนี้" : "เคลียร์คิวทวนวันนี้เรียบร้อย!"}
          </Text>
          <Text style={[styles.doneSub, { color: colors.inkSoft }]}>
            {queueItems.length === 0
              ? "ยอดเยี่ยม! กลับไปฝึกบล็อกใหม่หรือคำศัพท์ได้เลย"
              : `ทวนไปทั้งหมด ${reviewedCount} ข้อ · ผ่านแบบไม่เดา ${passedCount} ข้อ · รีเซ็ตกลับ Day 3 จำนวน ${reviewedCount - passedCount} ข้อ`}
          </Text>
          <Pressable
            onPress={finishAndExit}
            style={[styles.primaryBtn, { backgroundColor: colors.primary, alignSelf: "stretch" }]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>กลับหน้าหลัก</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const isCorrect =
    selectedIdx !== null && selectedIdx === currentItem.shuffledAnswerIndex;
  const passedWithoutGuess = isCorrect && !guessed;

  const handleSubmitAnswer = () => {
    if (selectedIdx === null) {
      Alert.alert("กรุณาเลือกคำตอบ", "เลือกตัวเลือกก่อนกดตรวจคำตอบ");
      return;
    }
    setSubmitted(true);
    playUiCue(passedWithoutGuess ? "done" : "tick");
  };

  const handleConfirmOutcome = (passed: boolean) => {
    onRecordOutcome(currentItem.entry, passed, todayIso);
    const nextReviewed = reviewedCount + 1;
    const nextPassed = passedCount + (passed ? 1 : 0);
    setReviewedCount(nextReviewed);
    setPassedCount(nextPassed);

    if (index + 1 >= queueItems.length) {
      setCompletedAll(true);
    } else {
      setIndex((prev) => prev + 1);
    }
  };

  const stageLabel =
    currentItem.entry.stage === "day3"
      ? "รอบ Day 3 → ถัดไป Day 7"
      : currentItem.entry.stage === "day7"
        ? "รอบ Day 7 → ถัดไป Day 14"
        : "รอบ Day 14 → ปิดจุดผิดถาวร";

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TimerHeader
        colors={colors}
        title="ทวนจุดผิด Day 3/7/14"
        progressText={`ข้อ ${index + 1} / ${queueItems.length} · ${stageLabel}`}
        seconds={remainingSec}
        mode="countdown"
        guessed={guessed}
        onToggleGuess={submitted ? undefined : () => setGuessed((prev) => !prev)}
        onClose={confirmExit}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Origin Info Pill */}
        <View style={styles.metaRow}>
          <View style={[styles.metaChip, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.metaChipText, { color: colors.primary }]}>
              {PART_LABELS[currentItem.question.part] ?? currentItem.question.part}
            </Text>
          </View>
          <View style={[styles.metaChip, { backgroundColor: colors.cardSoft }]}>
            <Text style={[styles.metaChipText, { color: colors.inkSoft }]}>
              สาเหตุเดิม: {ERROR_REASON_LABELS[currentItem.entry.reason]}
            </Text>
          </View>
        </View>

        {/* Listening TTS Button (if Listening error) */}
        {currentItem.question.audioScript ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <Pressable
              onPress={() => speakEnglish(currentItem.question.audioScript ?? "", ttsRate)}
              style={[styles.ttsBtn, { backgroundColor: colors.primarySoft }]}
            >
              <Ionicons name="volume-high-outline" size={20} color={colors.primary} />
              <Text style={[styles.ttsBtnText, { color: colors.primary }]}>ฟังเสียงภาษาอังกฤษ</Text>
            </Pressable>
            {submitted ? (
              <Text style={[styles.scriptReveal, { color: colors.inkSoft }]}>
                สคริปต์: {currentItem.question.audioScript}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Passage Card (if Part 6 / 7) */}
        {currentItem.question.passageText ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
            {currentItem.question.passageTitle ? (
              <Text style={[styles.passageTitle, { color: colors.primary }]}>
                {currentItem.question.passageTitle}
              </Text>
            ) : null}
            <Text style={[styles.passageText, { color: colors.ink }]}>
              {currentItem.question.passageText}
            </Text>
          </View>
        ) : null}

        {/* Prompt */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.promptText, { color: colors.ink }]}>
            {currentItem.question.prompt}
          </Text>
          <Text style={[styles.shuffleHint, { color: colors.muted }]}>
            ตัวเลือกถูกสลับลำดับใหม่ทุกครั้งเพื่อวัดความเข้าใจจริง
          </Text>
        </View>

        {/* Shuffled Choices */}
        <View style={styles.choicesList}>
          {currentItem.shuffledChoices.map((choice, idx) => {
            const isSelected = selectedIdx === idx;
            const isRightOption = submitted && idx === currentItem.shuffledAnswerIndex;
            const isWrongSelection = submitted && isSelected && !isRightOption;

            const bg = isRightOption
              ? colors.greenBg
              : isWrongSelection
                ? colors.redBg
                : isSelected
                  ? colors.primarySoft
                  : colors.card;
            const border = isRightOption
              ? colors.green
              : isWrongSelection
                ? colors.red
                : isSelected
                  ? colors.primary
                  : colors.line;

            return (
              <Pressable
                key={`eq-${currentItem.entry.id}-${idx}`}
                disabled={submitted}
                onPress={() => setSelectedIdx(idx)}
                style={[
                  styles.choiceCard,
                  {
                    backgroundColor: bg,
                    borderColor: border,
                    borderWidth: isSelected || isRightOption ? 2 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.letterCircle,
                    {
                      backgroundColor: isRightOption
                        ? colors.green
                        : isWrongSelection
                          ? colors.red
                          : isSelected
                            ? colors.primary
                            : colors.cardSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.letterText,
                      {
                        color:
                          isSelected || isRightOption || isWrongSelection
                            ? colors.onDark
                            : colors.inkSoft,
                      },
                    ]}
                  >
                    {OPTION_LETTERS[idx] ?? String(idx + 1)}
                  </Text>
                </View>
                <Text style={[styles.choiceText, { color: colors.ink }]}>{choice}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Result & Explanation Panel after submission */}
        {submitted ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: passedWithoutGuess ? colors.greenBg : colors.redBg,
                borderColor: passedWithoutGuess ? colors.green : colors.red,
              },
            ]}
          >
            <Text
              style={[
                styles.resultTitle,
                { color: passedWithoutGuess ? colors.green : colors.red },
              ]}
            >
              {passedWithoutGuess
                ? "ตอบถูกโดยไม่เดา!"
                : !isCorrect
                  ? "ตอบผิด (หรือหมดเวลา) — รีเซ็ตกลับรอบ Day 3"
                  : "ตอบถูกแต่กดเดา — กฎเหล็กให้รีเซ็ตกลับรอบ Day 3"}
            </Text>

            <Text style={[styles.explainText, { color: colors.ink }]}>
              {currentItem.question.explanationTh}
            </Text>

            {currentItem.question.ruleToRememberTh ? (
              <Text style={[styles.subNote, { color: colors.inkSoft }]}>
                หลักที่ต้องจำ: {currentItem.question.ruleToRememberTh}
              </Text>
            ) : null}

            {currentItem.entry.eliminationStrategyTh ? (
              <Text style={[styles.subNote, { color: colors.inkSoft }]}>
                โน้ตวิธีตัดตัวเลือก: {currentItem.entry.eliminationStrategyTh}
              </Text>
            ) : currentItem.question.eliminationHintTh ? (
              <Text style={[styles.subNote, { color: colors.inkSoft }]}>
                วิธีตัดตัวเลือก: {currentItem.question.eliminationHintTh}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom Sticky Action */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.line,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        {!submitted ? (
          <Pressable
            onPress={handleSubmitAnswer}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>ตรวจคำตอบ</Text>
          </Pressable>
        ) : passedWithoutGuess ? (
          <Pressable
            onPress={() => handleConfirmOutcome(true)}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.green, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Ionicons name="checkmark-circle-outline" size={20} color={colors.onDark} />
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
              {currentItem.entry.stage === "day14"
                ? "อธิบายวิธีตัดตัวเลือกได้แล้ว — ปิดจุดผิดถาวร"
                : "อธิบายวิธีตัดตัวเลือกได้แล้ว — เลื่อนรอบถัดไป"}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => handleConfirmOutcome(false)}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.red, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Ionicons name="refresh-outline" size={20} color={colors.onDark} />
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
              รับทราบ — รีเซ็ตกลับรอบ Day 3
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create(
  withThaiFonts({
    scrollContent: {
      padding: 16,
      paddingBottom: 32,
      gap: 14,
    },
    metaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    metaChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    metaChipText: {
      fontSize: 12,
      fontWeight: "800",
    },
    card: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 10,
    },
    ttsBtn: {
      minHeight: 48,
      borderRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    ttsBtnText: {
      fontSize: 14.5,
      fontWeight: "800",
    },
    scriptReveal: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "600",
    },
    passageTitle: {
      fontSize: 14,
      fontWeight: "800",
    },
    passageText: {
      fontSize: 14,
      lineHeight: 22,
      fontWeight: "400",
    },
    promptText: {
      fontSize: 16,
      lineHeight: 24,
      fontWeight: "700",
    },
    shuffleHint: {
      fontSize: 12,
      fontWeight: "600",
    },
    choicesList: {
      gap: 10,
    },
    choiceCard: {
      minHeight: 56,
      borderRadius: 15,
      paddingHorizontal: 14,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    letterCircle: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    letterText: {
      fontSize: 14,
      fontWeight: "800",
    },
    choiceText: {
      flex: 1,
      fontSize: 15,
      lineHeight: 22,
      fontWeight: "600",
    },
    resultTitle: {
      fontSize: 15.5,
      fontWeight: "800",
    },
    explainText: {
      fontSize: 14,
      lineHeight: 21,
      fontWeight: "400",
    },
    subNote: {
      fontSize: 13,
      lineHeight: 20,
      fontWeight: "600",
    },
    bottomBar: {
      paddingHorizontal: 16,
      paddingTop: 12,
      borderTopWidth: 1,
    },
    primaryBtn: {
      minHeight: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 14,
    },
    primaryBtnText: {
      fontSize: 15,
      fontWeight: "800",
      textAlign: "center",
    },
    doneCard: {
      borderRadius: 22,
      borderWidth: 1,
      padding: 24,
      alignItems: "center",
      gap: 14,
    },
    doneIcon: {
      width: 72,
      height: 72,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    doneTitle: {
      fontSize: 20,
      fontWeight: "800",
      textAlign: "center",
    },
    doneSub: {
      fontSize: 14.5,
      lineHeight: 22,
      fontWeight: "600",
      textAlign: "center",
    },
  }),
);
