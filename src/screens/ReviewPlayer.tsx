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
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { playUiCue, speakEnglish, stopEnglishSpeech } from "../audio/speechService";
import { TimerHeader } from "../components/TimerHeader";
import {
  ERROR_REASON_LABELS,
  PART_LABELS,
  computeReviewProgress,
  formatMmSs,
  getElapsedSeconds,
  needsErrorLog,
  summarizeAttempts,
} from "../domain";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { ErrorReason, QuestionAttempt, QuestionItem } from "../types";

export interface ReviewCompletePayload {
  reviewSeconds: number;
  reviewRatioMet: boolean;
  finalAttempts: QuestionAttempt[];
  jumpToShadowSentence?: string;
  jumpToShadowMeaning?: string;
}

export interface ReviewPlayerProps {
  colors: AppColors;
  titleTh: string;
  questions: QuestionItem[];
  attempts: QuestionAttempt[];
  examSeconds: number;
  ttsRate: number;
  onComplete: (result: ReviewCompletePayload) => void;
}

const ALL_REASONS: ErrorReason[] = ["vocab", "grammar", "time", "careless"];
const OPTION_LETTERS = ["A", "B", "C", "D"];

function getSpeakableSentence(q: QuestionItem): string {
  if (q.audioScript && q.audioScript.trim().length > 0) {
    return q.audioScript.trim();
  }
  const correctChoice = q.choices[q.answerIndex] ?? "";
  if (q.prompt.includes("_____") && correctChoice) {
    return q.prompt.replace(/_____+/g, correctChoice);
  }
  return q.prompt;
}

export function ReviewPlayer({
  colors,
  titleTh,
  questions,
  attempts,
  examSeconds,
  ttsRate,
  onComplete,
}: ReviewPlayerProps) {
  useKeepAwake();
  const insets = useSafeAreaInsets();

  const reviewStartedAtMsRef = useRef<number>(Date.now());
  const metCuePlayedRef = useRef<boolean>(false);

  const [reviewSeconds, setReviewSeconds] = useState(0);
  const [reasonById, setReasonById] = useState<Record<string, ErrorReason>>(() => {
    const map: Record<string, ErrorReason> = {};
    for (const q of questions) {
      map[q.id] = q.suggestedReason ?? "grammar";
    }
    return map;
  });
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [expandedPassages, setExpandedPassages] = useState<Record<string, boolean>>({});
  const [pinnedShadow, setPinnedShadow] = useState<{
    questionId: string;
    sentenceEn: string;
    meaningTh: string;
  } | null>(null);

  const flaggedItemsCount = useMemo(
    () => attempts.filter((a) => needsErrorLog(a)).length,
    [attempts],
  );
  const [filterMode, setFilterMode] = useState<"flagged" | "all">(
    flaggedItemsCount > 0 ? "flagged" : "all",
  );

  const summary = useMemo(() => summarizeAttempts(attempts), [attempts]);
  const progress = useMemo(
    () => computeReviewProgress(examSeconds, reviewSeconds),
    [examSeconds, reviewSeconds],
  );

  // Wall-clock elapsed timer surviving backgrounding
  useEffect(() => {
    const syncElapsed = () => {
      const elapsed = getElapsedSeconds(reviewStartedAtMsRef.current, Date.now());
      setReviewSeconds(elapsed);
      if (elapsed >= examSeconds && !metCuePlayedRef.current) {
        metCuePlayedRef.current = true;
        playUiCue("done");
      }
    };

    const interval = setInterval(syncElapsed, 500);
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") syncElapsed();
    });

    return () => {
      clearInterval(interval);
      sub.remove();
      stopEnglishSpeech();
    };
  }, [examSeconds]);

  const finishReviewNow = useCallback(() => {
    stopEnglishSpeech();
    const finalReviewSeconds = getElapsedSeconds(reviewStartedAtMsRef.current, Date.now());
    const finalProgress = computeReviewProgress(examSeconds, finalReviewSeconds);

    const finalAttempts: QuestionAttempt[] = attempts.map((a) => {
      if (!needsErrorLog(a)) return a;
      return {
        ...a,
        reason: reasonById[a.questionId] ?? "grammar",
        ...(noteById[a.questionId]?.trim()
          ? { eliminationNoteTh: noteById[a.questionId].trim() }
          : {}),
      };
    });

    onComplete({
      reviewSeconds: finalReviewSeconds,
      reviewRatioMet: finalProgress.isMet,
      finalAttempts,
      ...(pinnedShadow
        ? {
            jumpToShadowSentence: pinnedShadow.sentenceEn,
            jumpToShadowMeaning: pinnedShadow.meaningTh,
          }
        : {}),
    });
  }, [attempts, examSeconds, noteById, onComplete, pinnedShadow, reasonById]);

  const handleSavePress = useCallback(() => {
    const currentElapsed = getElapsedSeconds(reviewStartedAtMsRef.current, Date.now());
    const currentProgress = computeReviewProgress(examSeconds, currentElapsed);

    if (!currentProgress.isMet) {
      Alert.alert(
        "ยังตรวจไม่ครบอัตรา 1:1",
        `เหลือเวลาตรวจอีก ${formatMmSs(currentProgress.remainingSeconds)} ตามกฎเหล็กข้อ 1 แนะนำให้ทวนสาเหตุที่ผิดให้ครบก่อน ต้องการบันทึกเลยหรือไม่?`,
        [
          { text: "ตรวจต่อ", style: "cancel" },
          { text: "บันทึกเลย", onPress: finishReviewNow },
        ],
      );
      return;
    }

    finishReviewNow();
  }, [examSeconds, finishReviewNow]);

  useEffect(() => {
    const backSub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleSavePress();
      return true;
    });
    return () => backSub.remove();
  }, [handleSavePress]);

  const visibleRows = useMemo(() => {
    return questions
      .map((question, idx) => ({
        index: idx,
        question,
        attempt: attempts[idx],
      }))
      .filter((row) => {
        if (!row.attempt) return false;
        if (filterMode === "flagged") return needsErrorLog(row.attempt);
        return true;
      });
  }, [attempts, filterMode, questions]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TimerHeader
        colors={colors}
        title={`ตรวจ 1:1 · ${titleTh}`}
        progressText={`ได้ ${summary.correctCount}/${summary.totalCount} (${summary.scorePercent}%)`}
        seconds={reviewSeconds}
        mode="elapsed"
        onClose={handleSavePress}
      />

      {/* Sticky 1:1 Review Ratio Bar */}
      <View
        style={[
          styles.ratioBarWrap,
          { backgroundColor: colors.card, borderBottomColor: colors.line },
        ]}
      >
        <View style={styles.ratioTopRow}>
          <Text style={[styles.ratioLabel, { color: colors.ink }]}>
            เวลาตรวจ {formatMmSs(progress.reviewSeconds)} / เป้าหมาย{" "}
            {formatMmSs(progress.requiredSeconds)}
          </Text>
          <View
            style={[
              styles.ratioPill,
              { backgroundColor: progress.isMet ? colors.greenBg : colors.amberBg },
            ]}
          >
            <Text
              style={[
                styles.ratioPillText,
                { color: progress.isMet ? colors.green : colors.amber },
              ]}
            >
              {progress.isMet
                ? "ครบกฎ 1:1 แล้ว"
                : `อีก ${formatMmSs(progress.remainingSeconds)}`}
            </Text>
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: colors.track }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${progress.percent}%`,
                backgroundColor: progress.isMet ? colors.green : colors.primary,
              },
            ]}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Summary Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={styles.scoreRow}>
            <View style={[styles.scoreBox, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.scoreBig, { color: colors.primary }]}>
                {summary.scorePercent}%
              </Text>
              <Text style={[styles.scoreSub, { color: colors.inkSoft }]}>
                ถูก {summary.correctCount}/{summary.totalCount}
              </Text>
            </View>
            <View style={[styles.scoreBox, { backgroundColor: colors.amberBg }]}>
              <Text style={[styles.scoreBig, { color: colors.amber }]}>
                {summary.guessedCount}
              </Text>
              <Text style={[styles.scoreSub, { color: colors.inkSoft }]}>ข้อที่เดา</Text>
            </View>
            <View style={[styles.scoreBox, { backgroundColor: colors.redBg }]}>
              <Text style={[styles.scoreBig, { color: colors.red }]}>
                {flaggedItemsCount}
              </Text>
              <Text style={[styles.scoreSub, { color: colors.inkSoft }]}>เข้าคิว Day 3</Text>
            </View>
          </View>

          {/* Per-part breakdown */}
          <View style={styles.partBreakdownRow}>
            {Object.entries(summary.partBreakdown).map(([partKey, stat]) => (
              <View
                key={partKey}
                style={[styles.partStatChip, { backgroundColor: colors.cardSoft }]}
              >
                <Text style={[styles.partStatText, { color: colors.inkSoft }]}>
                  {PART_LABELS[partKey as keyof typeof PART_LABELS] ?? partKey}: {stat.correct}/
                  {stat.total}
                  {stat.guessed > 0 ? ` (เดา ${stat.guessed})` : ""}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setFilterMode("flagged")}
            style={[
              styles.filterChip,
              {
                backgroundColor: filterMode === "flagged" ? colors.primary : colors.card,
                borderColor: filterMode === "flagged" ? colors.primary : colors.line,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                { color: filterMode === "flagged" ? colors.onDark : colors.inkSoft },
              ]}
            >
              ผิด/เดา ({flaggedItemsCount})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilterMode("all")}
            style={[
              styles.filterChip,
              {
                backgroundColor: filterMode === "all" ? colors.primary : colors.card,
                borderColor: filterMode === "all" ? colors.primary : colors.line,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                { color: filterMode === "all" ? colors.onDark : colors.inkSoft },
              ]}
            >
              ทั้งหมด ({questions.length})
            </Text>
          </Pressable>
        </View>

        {visibleRows.length === 0 ? (
          <View style={[styles.card, { backgroundColor: colors.greenBg, borderColor: colors.green }]}>
            <Text style={[styles.perfectText, { color: colors.green }]}>
              ยอดเยี่ยมมาก! ไม่มีข้อที่ผิดหรือเดาเลย กดดู "ทั้งหมด" เพื่อทวนสำนวนและประโยคตัวอย่างได้
            </Text>
          </View>
        ) : null}

        {/* Question Review Cards */}
        {visibleRows.map(({ index, question, attempt }) => {
          const isFlagged = needsErrorLog(attempt);
          const speakable = getSpeakableSentence(question);
          const isPinned = pinnedShadow?.questionId === question.id;
          const userChoiceLabel =
            attempt.textAnswer && attempt.textAnswer.trim().length > 0
              ? `พิมพ์: "${attempt.textAnswer}"`
              : attempt.selectedIndex !== null && question.choices[attempt.selectedIndex]
                ? `${OPTION_LETTERS[attempt.selectedIndex] ?? ""}. ${question.choices[attempt.selectedIndex]}`
                : "ไม่ได้ตอบ";
          const correctChoiceLabel = question.clozeAnswer
            ? `${question.clozeAnswer} (${OPTION_LETTERS[question.answerIndex] ?? ""})`
            : `${OPTION_LETTERS[question.answerIndex] ?? ""}. ${question.choices[question.answerIndex] ?? ""}`;

          const statusBg = !attempt.isCorrect
            ? colors.redBg
            : attempt.guessed
              ? colors.amberBg
              : colors.greenBg;
          const statusColor = !attempt.isCorrect
            ? colors.red
            : attempt.guessed
              ? colors.amber
              : colors.green;
          const statusText = !attempt.isCorrect
            ? attempt.guessed
              ? "ผิด · เดา"
              : "ตอบผิด"
            : attempt.guessed
              ? "ถูกแต่เดา"
              : "ตอบถูก";

          return (
            <View
              key={question.id}
              style={[
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: isFlagged ? statusColor : colors.line,
                },
              ]}
            >
              <View style={styles.qHeaderRow}>
                <Text style={[styles.qNumText, { color: colors.muted }]}>
                  ข้อ {index + 1} · {PART_LABELS[question.part] ?? question.part}
                </Text>
                <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                  <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                    {statusText}
                  </Text>
                </View>
              </View>

              {/* Reveal Listening Transcript */}
              {question.audioScript ? (
                <View style={[styles.scriptBox, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.scriptLabel, { color: colors.primary }]}>
                    สคริปต์เสียงที่ฟัง:
                  </Text>
                  <Text style={[styles.scriptText, { color: colors.ink }]}>
                    {question.audioScript}
                  </Text>
                </View>
              ) : null}

              {/* Collapsible Passage for Reading */}
              {question.passageText ? (
                <View>
                  <Pressable
                    onPress={() =>
                      setExpandedPassages((prev) => ({
                        ...prev,
                        [question.id]: !prev[question.id],
                      }))
                    }
                    style={[styles.passageToggle, { backgroundColor: colors.cardSoft }]}
                  >
                    <Text style={[styles.passageToggleText, { color: colors.primary }]}>
                      {expandedPassages[question.id] ? "ซ่อนบทความประกอบ" : "ดูบทความประกอบ"}
                    </Text>
                    <Ionicons
                      name={expandedPassages[question.id] ? "chevron-up" : "chevron-down"}
                      size={16}
                      color={colors.primary}
                    />
                  </Pressable>
                  {expandedPassages[question.id] ? (
                    <View
                      style={[
                        styles.passageBox,
                        { backgroundColor: colors.cardSoft, borderColor: colors.line },
                      ]}
                    >
                      <Text style={[styles.passageBody, { color: colors.ink }]}>
                        {question.passageText}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <Text style={[styles.promptText, { color: colors.ink }]}>{question.prompt}</Text>

              {/* Answer Comparison */}
              <View style={[styles.answerCompare, { backgroundColor: colors.cardSoft }]}>
                <Text style={[styles.answerLine, { color: attempt.isCorrect ? colors.green : colors.red }]}>
                  คำตอบของคุณ: {userChoiceLabel}
                </Text>
                <Text style={[styles.answerLine, { color: colors.green }]}>
                  เฉลยที่ถูกต้อง: {correctChoiceLabel}
                </Text>
              </View>

              {/* Explanations */}
              <View style={styles.explainBlock}>
                <Text style={[styles.explainText, { color: colors.ink }]}>
                  {question.explanationTh}
                </Text>
                {question.ruleToRememberTh ? (
                  <View style={[styles.tipBox, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[styles.tipLabel, { color: colors.primary }]}>
                      หลักที่ต้องจำ:
                    </Text>
                    <Text style={[styles.tipBody, { color: colors.inkSoft }]}>
                      {question.ruleToRememberTh}
                    </Text>
                  </View>
                ) : null}
                {question.eliminationHintTh ? (
                  <View style={[styles.tipBox, { backgroundColor: colors.cardSoft }]}>
                    <Text style={[styles.tipLabel, { color: colors.ink }]}>วิธีตัดตัวเลือก:</Text>
                    <Text style={[styles.tipBody, { color: colors.inkSoft }]}>
                      {question.eliminationHintTh}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Quick Audio & Speaking Shortcuts */}
              <View style={styles.shortcutRow}>
                <Pressable
                  onPress={() => speakEnglish(speakable, ttsRate)}
                  style={({ pressed }) => [
                    styles.shortcutBtn,
                    {
                      backgroundColor: colors.cardSoft,
                      borderColor: colors.line,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Ionicons name="volume-high-outline" size={16} color={colors.primary} />
                  <Text style={[styles.shortcutText, { color: colors.primary }]}>ฟังเสียงอ่าน</Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    setPinnedShadow((prev) =>
                      prev?.questionId === question.id
                        ? null
                        : {
                            questionId: question.id,
                            sentenceEn: speakable,
                            meaningTh: question.explanationTh,
                          },
                    )
                  }
                  style={({ pressed }) => [
                    styles.shortcutBtn,
                    {
                      backgroundColor: isPinned ? colors.greenBg : colors.cardSoft,
                      borderColor: isPinned ? colors.green : colors.line,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name={isPinned ? "checkmark-circle" : "mic-outline"}
                    size={16}
                    color={isPinned ? colors.green : colors.inkSoft}
                  />
                  <Text
                    style={[
                      styles.shortcutText,
                      { color: isPinned ? colors.green : colors.inkSoft },
                    ]}
                  >
                    {isPinned ? "ปักหมุดฝึกพูดแล้ว" : "ฝึกพูดประโยคนี้"}
                  </Text>
                </Pressable>
              </View>

              {/* Required Root Cause & Optional Elimination Note for Wrong/Guessed */}
              {isFlagged ? (
                <View style={[styles.causeSection, { borderTopColor: colors.line }]}>
                  <Text style={[styles.causeTitle, { color: colors.ink }]}>
                    สาเหตุที่พลาด / เดา (เลือก 1 ข้อเพื่อเข้าคิว Day 3):
                  </Text>
                  <View style={styles.causeChipsRow}>
                    {ALL_REASONS.map((reason) => {
                      const active = (reasonById[question.id] ?? "grammar") === reason;
                      return (
                        <Pressable
                          key={`${question.id}-${reason}`}
                          onPress={() =>
                            setReasonById((prev) => ({ ...prev, [question.id]: reason }))
                          }
                          style={[
                            styles.causeChip,
                            {
                              backgroundColor: active ? colors.primary : colors.cardSoft,
                              borderColor: active ? colors.primary : colors.line,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.causeChipText,
                              { color: active ? colors.onDark : colors.inkSoft },
                            ]}
                          >
                            {ERROR_REASON_LABELS[reason]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <TextInput
                    value={noteById[question.id] ?? ""}
                    onChangeText={(txt) =>
                      setNoteById((prev) => ({ ...prev, [question.id]: txt }))
                    }
                    placeholder="โน้ตวิธีตัดช้อยส์สั้น ๆ ของตัวเอง (ไม่บังคับ)"
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.noteInput,
                      {
                        backgroundColor: colors.cardSoft,
                        borderColor: colors.line,
                        color: colors.ink,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      {/* Sticky Bottom Finish Bar */}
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
        {pinnedShadow ? (
          <Text style={[styles.pinHint, { color: colors.green }]}>
            หลังบันทึกจะเปิดหน้าฝึกพูด Shadowing ประโยคที่ปักหมุดไว้ทันที
          </Text>
        ) : null}
        <Pressable
          onPress={handleSavePress}
          style={({ pressed }) => [
            styles.finishBtn,
            {
              backgroundColor: progress.isMet ? colors.green : colors.primary,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
        >
          <Ionicons name="checkmark-circle-outline" size={21} color={colors.onDark} />
          <Text style={[styles.finishBtnText, { color: colors.onDark }]}>
            บันทึกผลและจบการตรวจ
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create(
  withThaiFonts({
    ratioBarWrap: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      gap: 8,
    },
    ratioTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    ratioLabel: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    ratioPill: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
    },
    ratioPillText: {
      fontSize: 12,
      fontWeight: "800",
    },
    track: {
      height: 8,
      borderRadius: 999,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRadius: 999,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 32,
      gap: 14,
    },
    card: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    scoreRow: {
      flexDirection: "row",
      gap: 8,
    },
    scoreBox: {
      flex: 1,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 6,
      alignItems: "center",
    },
    scoreBig: {
      fontSize: 21,
      fontWeight: "800",
    },
    scoreSub: {
      fontSize: 12,
      fontWeight: "700",
      marginTop: 2,
    },
    partBreakdownRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    partStatChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
    },
    partStatText: {
      fontSize: 12,
      fontWeight: "700",
    },
    filterRow: {
      flexDirection: "row",
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 14,
      minHeight: 40,
      borderRadius: 999,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    filterText: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    perfectText: {
      fontSize: 14.5,
      lineHeight: 22,
      fontWeight: "700",
    },
    qHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    qNumText: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
    },
    statusBadgeText: {
      fontSize: 12,
      fontWeight: "800",
    },
    scriptBox: {
      borderRadius: 12,
      padding: 12,
      gap: 4,
    },
    scriptLabel: {
      fontSize: 12,
      fontWeight: "800",
    },
    scriptText: {
      fontSize: 14.5,
      lineHeight: 22,
      fontWeight: "600",
    },
    passageToggle: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 12,
    },
    passageToggleText: {
      fontSize: 13,
      fontWeight: "800",
    },
    passageBox: {
      marginTop: 8,
      borderRadius: 12,
      borderWidth: 1,
      padding: 12,
    },
    passageBody: {
      fontSize: 13.5,
      lineHeight: 21,
      fontWeight: "400",
    },
    promptText: {
      fontSize: 15.5,
      lineHeight: 23,
      fontWeight: "700",
    },
    answerCompare: {
      borderRadius: 12,
      padding: 12,
      gap: 6,
    },
    answerLine: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "700",
    },
    explainBlock: {
      gap: 8,
    },
    explainText: {
      fontSize: 14,
      lineHeight: 22,
      fontWeight: "400",
    },
    tipBox: {
      borderRadius: 12,
      padding: 11,
      gap: 3,
    },
    tipLabel: {
      fontSize: 12.5,
      fontWeight: "800",
    },
    tipBody: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "600",
    },
    shortcutRow: {
      flexDirection: "row",
      gap: 8,
    },
    shortcutBtn: {
      flex: 1,
      minHeight: 42,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 10,
    },
    shortcutText: {
      fontSize: 13,
      fontWeight: "800",
    },
    causeSection: {
      borderTopWidth: 1,
      paddingTop: 12,
      gap: 10,
    },
    causeTitle: {
      fontSize: 13,
      fontWeight: "800",
    },
    causeChipsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    causeChip: {
      paddingHorizontal: 12,
      minHeight: 38,
      borderRadius: 999,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    causeChipText: {
      fontSize: 13,
      fontWeight: "800",
    },
    noteInput: {
      minHeight: 44,
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 12,
      fontSize: 13.5,
      fontWeight: "400",
    },
    bottomBar: {
      paddingHorizontal: 16,
      paddingTop: 12,
      borderTopWidth: 1,
      gap: 8,
    },
    pinHint: {
      fontSize: 12.5,
      fontWeight: "700",
      textAlign: "center",
    },
    finishBtn: {
      minHeight: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    finishBtnText: {
      fontSize: 16.5,
      fontWeight: "800",
    },
  }),
);
