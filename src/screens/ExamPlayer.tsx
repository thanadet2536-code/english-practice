import { Ionicons } from "@expo/vector-icons";
import { useKeepAwake } from "expo-keep-awake";
import React, { useCallback, useEffect, useRef, useState } from "react";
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
import { playUiCue } from "../audio/speechService";
import { TimerHeader } from "../components/TimerHeader";
import {
  PART_LABELS,
  createCountdownTimer,
  evaluateAnswer,
  getElapsedSeconds,
  getRemainingSeconds,
  isTimerExpired,
} from "../domain";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { QuestionAttempt, QuestionItem } from "../types";

export interface ExamFinishPayload {
  attempts: QuestionAttempt[];
  startedAtIso: string;
  examSeconds: number;
}

export interface ExamPlayerProps {
  colors: AppColors;
  titleTh: string;
  questions: QuestionItem[];
  durationSec: number;
  onFinish: (result: ExamFinishPayload) => void;
  onCancel: () => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E"];

export function ExamPlayer({
  colors,
  titleTh,
  questions,
  durationSec,
  onFinish,
  onCancel,
}: ExamPlayerProps) {
  useKeepAwake();
  const insets = useSafeAreaInsets();

  const startedAtIsoRef = useRef<string>(new Date().toISOString());
  const timerRef = useRef(createCountdownTimer(durationSec, Date.now()));
  const submittedRef = useRef(false);
  const warned60Ref = useRef(false);
  const warned20Ref = useRef(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSec, setRemainingSec] = useState(() =>
    getRemainingSeconds(timerRef.current, Date.now()),
  );
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [guessedMap, setGuessedMap] = useState<Record<string, boolean>>({});

  const selectedRef = useRef<Record<string, number>>({});
  const guessedRef = useRef<Record<string, boolean>>({});
  const spentMsRef = useRef<Record<string, number>>({});
  const activeQuestionIdRef = useRef<string>(questions[0]?.id ?? "");
  const enteredAtMsRef = useRef<number>(Date.now());
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const flushCurrentQuestionTime = useCallback(() => {
    const qId = activeQuestionIdRef.current;
    if (!qId) return;
    const now = Date.now();
    const delta = Math.max(0, now - enteredAtMsRef.current);
    spentMsRef.current[qId] = (spentMsRef.current[qId] ?? 0) + delta;
    enteredAtMsRef.current = now;
  }, []);

  const submitExam = useCallback(
    (autoExpired: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      flushCurrentQuestionTime();
      playUiCue("done");

      const now = Date.now();
      const rawElapsed = getElapsedSeconds(timerRef.current.startedAtMs, now);
      const examSeconds = Math.max(1, Math.min(durationSec, rawElapsed));

      const attempts: QuestionAttempt[] = questions.map((q) => {
        const sel =
          typeof selectedRef.current[q.id] === "number" ? selectedRef.current[q.id] : null;
        const guessed = Boolean(guessedRef.current[q.id]);
        const isCorrect = evaluateAnswer(q, sel);
        const spentSeconds = Math.round((spentMsRef.current[q.id] ?? 0) / 1000);
        return {
          questionId: q.id,
          part: q.part,
          selectedIndex: sel,
          isCorrect,
          guessed,
          spentSeconds,
        };
      });

      if (autoExpired) {
        Alert.alert(
          "หมดเวลาทำข้อสอบ",
          "ระบบส่งคำตอบอัตโนมัติและพาเข้าสู่โหมดตรวจละเอียด 1:1 ทันที",
          [
            {
              text: "เข้าโหมดตรวจ 1:1",
              onPress: () =>
                onFinish({
                  attempts,
                  startedAtIso: startedAtIsoRef.current,
                  examSeconds,
                }),
            },
          ],
          { cancelable: false },
        );
      } else {
        onFinish({
          attempts,
          startedAtIso: startedAtIsoRef.current,
          examSeconds,
        });
      }
    },
    [durationSec, flushCurrentQuestionTime, onFinish, questions],
  );

  // Start cue
  useEffect(() => {
    playUiCue("start");
  }, []);

  // Wall-clock persistent countdown (250ms tick + immediate recalc on AppState "active")
  useEffect(() => {
    const syncClock = () => {
      if (submittedRef.current) return;
      const now = Date.now();
      const rem = getRemainingSeconds(timerRef.current, now);
      setRemainingSec(rem);

      if (rem <= 60 && rem > 20 && !warned60Ref.current) {
        warned60Ref.current = true;
        playUiCue("tick");
      }
      if (rem <= 20 && rem > 0 && !warned20Ref.current) {
        warned20Ref.current = true;
        playUiCue("tick");
      }
      if (isTimerExpired(timerRef.current, now)) {
        submitExam(true);
      }
    };

    const interval = setInterval(syncClock, 250);
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        syncClock();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [submitExam]);

  const confirmCancel = useCallback(() => {
    Alert.alert(
      "ออกจากบล็อกจับเวลา?",
      "หากออกตอนนี้ คำตอบในรอบนี้จะไม่ถูกบันทึก และนาฬิกาจับเวลาจะถูกยกเลิก",
      [
        { text: "ทำข้อสอบต่อ", style: "cancel" },
        {
          text: "ออกเลย",
          style: "destructive",
          onPress: () => {
            submittedRef.current = true;
            onCancel();
          },
        },
      ],
    );
  }, [onCancel]);

  useEffect(() => {
    const backSub = BackHandler.addEventListener("hardwareBackPress", () => {
      confirmCancel();
      return true;
    });
    return () => backSub.remove();
  }, [confirmCancel]);

  const goToIndex = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    flushCurrentQuestionTime();
    activeQuestionIdRef.current = questions[nextIdx].id;
    enteredAtMsRef.current = Date.now();
    setCurrentIndex(nextIdx);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const currentQuestion = questions[currentIndex];
  if (!currentQuestion) {
    return null;
  }

  const currentSelected =
    typeof selectedMap[currentQuestion.id] === "number"
      ? selectedMap[currentQuestion.id]
      : null;
  const currentGuessed = Boolean(guessedMap[currentQuestion.id]);
  const answeredCount = Object.keys(selectedMap).length;

  const handleSelectChoice = (idx: number) => {
    selectedRef.current = { ...selectedRef.current, [currentQuestion.id]: idx };
    setSelectedMap(selectedRef.current);
  };

  const handleToggleGuess = () => {
    const nextVal = !guessedRef.current[currentQuestion.id];
    guessedRef.current = { ...guessedRef.current, [currentQuestion.id]: nextVal };
    setGuessedMap(guessedRef.current);
  };

  const handleManualSubmit = () => {
    const unanswered = questions.length - answeredCount;
    const message =
      unanswered > 0
        ? `ยังไม่ได้ตอบ ${unanswered} ข้อ ต้องการส่งคำตอบและเริ่มตรวจ 1:1 เลยหรือไม่?`
        : "ตอบครบทุกข้อแล้ว ต้องการส่งคำตอบเพื่อเข้าโหมดตรวจละเอียด 1:1 หรือไม่?";
    Alert.alert("ส่งคำตอบ?", message, [
      { text: "กลับไปตรวจข้อสอบ", style: "cancel" },
      {
        text: "ส่งคำตอบเลย",
        onPress: () => submitExam(false),
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TimerHeader
        colors={colors}
        title={titleTh}
        progressText={`ข้อ ${currentIndex + 1} / ${questions.length} · ตอบแล้ว ${answeredCount}`}
        seconds={remainingSec}
        mode="countdown"
        guessed={currentGuessed}
        onToggleGuess={handleToggleGuess}
        onClose={confirmCancel}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Part Tag */}
        <View style={styles.metaRow}>
          <View style={[styles.partPill, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.partText, { color: colors.primary }]}>
              {PART_LABELS[currentQuestion.part] ?? currentQuestion.part}
            </Text>
          </View>
          {currentGuessed ? (
            <View style={[styles.guessInfoPill, { backgroundColor: colors.amberBg }]}>
              <Text style={[styles.guessInfoText, { color: colors.amber }]}>
                ติดธง "เดา" (จะเข้าคิวทวน)
              </Text>
            </View>
          ) : null}
        </View>

        {/* Passage Card for Part 6 & Part 7 */}
        {currentQuestion.passageText ? (
          <View
            style={[
              styles.passageCard,
              { backgroundColor: colors.card, borderColor: colors.line },
            ]}
          >
            {currentQuestion.passageTitle ? (
              <Text style={[styles.passageTitle, { color: colors.primary }]}>
                {currentQuestion.passageTitle}
              </Text>
            ) : null}
            <Text style={[styles.passageBody, { color: colors.ink }]}>
              {currentQuestion.passageText}
            </Text>
          </View>
        ) : null}

        {/* Question Prompt */}
        <View
          style={[
            styles.promptCard,
            { backgroundColor: colors.card, borderColor: colors.line },
          ]}
        >
          <Text style={[styles.promptIndex, { color: colors.muted }]}>
            คำถามข้อที่ {currentIndex + 1}
          </Text>
          <Text style={[styles.promptText, { color: colors.ink }]}>
            {currentQuestion.prompt}
          </Text>
        </View>

        {/* Thumb-friendly Choices */}
        <View style={styles.choicesList}>
          {currentQuestion.choices.map((choice, idx) => {
            const isSelected = currentSelected === idx;
            return (
              <Pressable
                key={`${currentQuestion.id}-c-${idx}`}
                onPress={() => handleSelectChoice(idx)}
                style={({ pressed }) => [
                  styles.choiceCard,
                  {
                    backgroundColor: isSelected ? colors.primarySoft : colors.card,
                    borderColor: isSelected ? colors.primary : colors.line,
                    borderWidth: isSelected ? 2 : 1,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.letterCircle,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.cardSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.letterText,
                      { color: isSelected ? colors.onDark : colors.inkSoft },
                    ]}
                  >
                    {OPTION_LETTERS[idx] ?? String(idx + 1)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.choiceText,
                    {
                      color: colors.ink,
                      fontWeight: isSelected ? "700" : "400",
                    },
                  ]}
                >
                  {choice}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Quick Question Jump Strip */}
        <View style={styles.jumpSection}>
          <Text style={[styles.jumpTitle, { color: colors.muted }]}>ข้ามไปยังข้ออื่น</Text>
          <View style={styles.jumpGrid}>
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAns = typeof selectedMap[q.id] === "number";
              const isFlag = Boolean(guessedMap[q.id]);
              return (
                <Pressable
                  key={q.id}
                  onPress={() => goToIndex(idx)}
                  style={[
                    styles.jumpDot,
                    {
                      backgroundColor: isCurrent
                        ? colors.primary
                        : isFlag
                          ? colors.amberBg
                          : isAns
                            ? colors.greenBg
                            : colors.card,
                      borderColor: isCurrent
                        ? colors.primary
                        : isFlag
                          ? colors.amber
                          : isAns
                            ? colors.green
                            : colors.line,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.jumpDotText,
                      {
                        color: isCurrent
                          ? colors.onDark
                          : isFlag
                            ? colors.amber
                            : isAns
                              ? colors.green
                              : colors.inkSoft,
                      },
                    ]}
                  >
                    {idx + 1}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Navigation Bar */}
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
        <Pressable
          onPress={() => goToIndex(currentIndex - 1)}
          disabled={currentIndex === 0}
          style={[
            styles.navBtn,
            {
              backgroundColor: colors.cardSoft,
              borderColor: colors.line,
              opacity: currentIndex === 0 ? 0.45 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-back" size={18} color={colors.ink} />
          <Text style={[styles.navBtnText, { color: colors.ink }]}>ก่อนหน้า</Text>
        </Pressable>

        {currentIndex < questions.length - 1 ? (
          <Pressable
            onPress={() => goToIndex(currentIndex + 1)}
            style={({ pressed }) => [
              styles.primaryBottomBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={[styles.primaryBottomText, { color: colors.onDark }]}>ถัดไป</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.onDark} />
          </Pressable>
        ) : (
          <Pressable
            onPress={handleManualSubmit}
            style={({ pressed }) => [
              styles.primaryBottomBtn,
              { backgroundColor: colors.green, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Ionicons name="checkmark-done-outline" size={19} color={colors.onDark} />
            <Text style={[styles.primaryBottomText, { color: colors.onDark }]}>ส่งคำตอบ</Text>
          </Pressable>
        )}

        {currentIndex < questions.length - 1 ? (
          <Pressable
            onPress={handleManualSubmit}
            style={[
              styles.submitMiniBtn,
              { backgroundColor: colors.greenBg, borderColor: colors.green },
            ]}
          >
            <Text style={[styles.submitMiniText, { color: colors.green }]}>ส่ง</Text>
          </Pressable>
        ) : null}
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
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    partPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    partText: {
      fontSize: 12,
      fontWeight: "800",
    },
    guessInfoPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    guessInfoText: {
      fontSize: 12,
      fontWeight: "700",
    },
    passageCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 10,
    },
    passageTitle: {
      fontSize: 14.5,
      fontWeight: "800",
      lineHeight: 21,
    },
    passageBody: {
      fontSize: 14.5,
      lineHeight: 23,
      fontWeight: "400",
    },
    promptCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 8,
    },
    promptIndex: {
      fontSize: 12,
      fontWeight: "700",
    },
    promptText: {
      fontSize: 16.5,
      lineHeight: 25,
      fontWeight: "700",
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
    },
    jumpSection: {
      marginTop: 6,
      gap: 8,
    },
    jumpTitle: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    jumpGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    jumpDot: {
      width: 36,
      height: 36,
      borderRadius: 10,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    jumpDotText: {
      fontSize: 13,
      fontWeight: "800",
    },
    bottomBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingTop: 12,
      borderTopWidth: 1,
    },
    navBtn: {
      minHeight: 52,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
    },
    navBtnText: {
      fontSize: 14.5,
      fontWeight: "700",
    },
    primaryBottomBtn: {
      flex: 1,
      minHeight: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    primaryBottomText: {
      fontSize: 16,
      fontWeight: "800",
    },
    submitMiniBtn: {
      minHeight: 52,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    submitMiniText: {
      fontSize: 14.5,
      fontWeight: "800",
    },
  }),
);
