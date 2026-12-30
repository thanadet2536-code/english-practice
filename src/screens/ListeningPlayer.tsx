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
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { playUiCue, speakEnglish, stopEnglishSpeech } from "../audio/speechService";
import { TimerHeader } from "../components/TimerHeader";
import {
  createCountdownTimer,
  evaluateAnswer,
  getElapsedSeconds,
  getRemainingSeconds,
  isTimerExpired,
} from "../domain";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { QuestionAttempt, QuestionItem } from "../types";
import type { ExamFinishPayload } from "./ExamPlayer";

export interface ListeningPlayerProps {
  colors: AppColors;
  titleTh: string;
  questions: QuestionItem[];
  durationSec: number;
  defaultTtsRate: number;
  onFinish: (result: ExamFinishPayload) => void;
  onCancel: () => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];
const SPEED_OPTIONS = [0.85, 1.0, 1.15];

export function ListeningPlayer({
  colors,
  titleTh,
  questions,
  durationSec,
  defaultTtsRate,
  onFinish,
  onCancel,
}: ListeningPlayerProps) {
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
  const [ttsRate, setTtsRate] = useState<number>(defaultTtsRate || 1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [playCountMap, setPlayCountMap] = useState<Record<string, number>>({});
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [textAnswerMap, setTextAnswerMap] = useState<Record<string, string>>({});
  const [clozeUseChoicesMap, setClozeUseChoicesMap] = useState<Record<string, boolean>>({});
  const [guessedMap, setGuessedMap] = useState<Record<string, boolean>>({});

  const selectedRef = useRef<Record<string, number>>({});
  const textAnswerRef = useRef<Record<string, string>>({});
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

  const submitListening = useCallback(
    (autoExpired: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      stopEnglishSpeech();
      flushCurrentQuestionTime();
      playUiCue("done");

      const now = Date.now();
      const rawElapsed = getElapsedSeconds(timerRef.current.startedAtMs, now);
      const examSeconds = Math.max(1, Math.min(durationSec, rawElapsed));

      const attempts: QuestionAttempt[] = questions.map((q) => {
        const sel =
          typeof selectedRef.current[q.id] === "number" ? selectedRef.current[q.id] : null;
        const txt = textAnswerRef.current[q.id];
        const guessed = Boolean(guessedRef.current[q.id]);
        const isCorrect = evaluateAnswer(q, sel, txt);
        const spentSeconds = Math.round((spentMsRef.current[q.id] ?? 0) / 1000);
        return {
          questionId: q.id,
          part: q.part,
          selectedIndex: sel,
          ...(txt && txt.trim().length > 0 ? { textAnswer: txt.trim() } : {}),
          isCorrect,
          guessed,
          spentSeconds,
        };
      });

      if (autoExpired) {
        Alert.alert(
          "หมดเวลาฝึกฟัง",
          "ระบบส่งคำตอบอัตโนมัติและพาไปเปิดสคริปต์ตรวจ 1:1 ทันที",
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

  useEffect(() => {
    playUiCue("start");
    return () => {
      stopEnglishSpeech();
    };
  }, []);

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
        submitListening(true);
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
  }, [submitListening]);

  const confirmCancel = useCallback(() => {
    Alert.alert(
      "ออกจากการฝึกฟัง?",
      "หากออกตอนนี้ คำตอบในรอบนี้จะไม่ถูกบันทึก",
      [
        { text: "ฝึกต่อ", style: "cancel" },
        {
          text: "ออกเลย",
          style: "destructive",
          onPress: () => {
            submittedRef.current = true;
            stopEnglishSpeech();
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

  const currentQuestion = questions[currentIndex];
  if (!currentQuestion) return null;

  const isCloze = Boolean(currentQuestion.clozeAnswer && currentQuestion.clozeAnswer.trim());
  const useChoicesForCloze = Boolean(clozeUseChoicesMap[currentQuestion.id]);
  const currentSelected =
    typeof selectedMap[currentQuestion.id] === "number"
      ? selectedMap[currentQuestion.id]
      : null;
  const currentTyped = textAnswerMap[currentQuestion.id] ?? "";
  const currentGuessed = Boolean(guessedMap[currentQuestion.id]);
  const playCount = playCountMap[currentQuestion.id] ?? 0;

  const answeredCount = questions.filter((q) => {
    const hasChoice = typeof selectedMap[q.id] === "number";
    const hasText = Boolean(textAnswerMap[q.id]?.trim());
    return hasChoice || hasText;
  }).length;

  const goToIndex = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    stopEnglishSpeech();
    setIsSpeaking(false);
    flushCurrentQuestionTime();
    activeQuestionIdRef.current = questions[nextIdx].id;
    enteredAtMsRef.current = Date.now();
    setCurrentIndex(nextIdx);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const handlePlayAudio = () => {
    const script = currentQuestion.audioScript ?? currentQuestion.prompt;
    setPlayCountMap((prev) => ({
      ...prev,
      [currentQuestion.id]: (prev[currentQuestion.id] ?? 0) + 1,
    }));
    setIsSpeaking(true);
    speakEnglish(script, ttsRate, {
      onStart: () => setIsSpeaking(true),
      onDone: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleSelectChoice = (idx: number) => {
    selectedRef.current = { ...selectedRef.current, [currentQuestion.id]: idx };
    setSelectedMap(selectedRef.current);
    if (isCloze) {
      // Clear text answer when explicitly picking from choices
      const nextText = { ...textAnswerRef.current };
      delete nextText[currentQuestion.id];
      textAnswerRef.current = nextText;
      setTextAnswerMap(nextText);
    }
  };

  const handleChangeClozeText = (val: string) => {
    textAnswerRef.current = { ...textAnswerRef.current, [currentQuestion.id]: val };
    setTextAnswerMap(textAnswerRef.current);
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
        ? `ยังไม่ได้ตอบ ${unanswered} ข้อ ต้องการส่งคำตอบและดูสคริปต์ตรวจ 1:1 เลยหรือไม่?`
        : "ตอบครบทุกข้อแล้ว ต้องการส่งคำตอบเพื่อเข้าโหมดตรวจ 1:1 หรือไม่?";
    Alert.alert("ส่งคำตอบฝึกฟัง?", message, [
      { text: "กลับไปตรวจ", style: "cancel" },
      { text: "ส่งคำตอบเลย", onPress: () => submitListening(false) },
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
        keyboardShouldPersistTaps="handled"
      >
        {/* Audio Player Card (Transcript intentionally hidden until Review!) */}
        <View
          style={[
            styles.audioCard,
            { backgroundColor: colors.card, borderColor: colors.line },
          ]}
        >
          <View style={styles.audioHeaderRow}>
            <View style={[styles.typeBadge, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.typeBadgeText, { color: colors.primary }]}>
                {isCloze ? "Listening Cloze (เติมคำ)" : "Listening MCQ (ฟังจับใจความ)"}
              </Text>
            </View>
            <Text style={[styles.playCountText, { color: colors.muted }]}>
              ฟังแล้ว {playCount} ครั้ง
            </Text>
          </View>

          <Pressable
            onPress={handlePlayAudio}
            style={({ pressed }) => [
              styles.playBtn,
              {
                backgroundColor: isSpeaking ? colors.green : colors.primary,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <Ionicons
              name={isSpeaking ? "volume-high" : "play-circle-outline"}
              size={24}
              color={colors.onDark}
            />
            <Text style={[styles.playBtnText, { color: colors.onDark }]}>
              {isSpeaking ? "กำลังเล่นเสียงภาษาอังกฤษ…" : "ฟังเสียงประโยค"}
            </Text>
          </Pressable>

          <View style={styles.speedRow}>
            <Text style={[styles.speedLabel, { color: colors.muted }]}>ความเร็วเสียง:</Text>
            <View style={styles.speedChips}>
              {SPEED_OPTIONS.map((rate) => {
                const active = Math.abs(ttsRate - rate) < 0.04;
                return (
                  <Pressable
                    key={rate}
                    onPress={() => setTtsRate(rate)}
                    style={[
                      styles.speedChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.cardSoft,
                        borderColor: active ? colors.primary : colors.line,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.speedChipText,
                        { color: active ? colors.primary : colors.inkSoft },
                      ]}
                    >
                      {rate.toFixed(2).replace(/\.00$/, ".0")}x
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Text style={[styles.hiddenScriptNote, { color: colors.muted }]}>
            สคริปต์ภาษาอังกฤษถูกซ่อนระหว่างฝึกฟัง และจะแสดงเต็มในหน้าตรวจ 1:1
          </Text>
        </View>

        {/* Question Prompt */}
        <View
          style={[
            styles.promptCard,
            { backgroundColor: colors.card, borderColor: colors.line },
          ]}
        >
          <Text style={[styles.promptText, { color: colors.ink }]}>
            {currentQuestion.prompt}
          </Text>
        </View>

        {/* Cloze Input or 4-Choice Selector */}
        {isCloze && !useChoicesForCloze ? (
          <View
            style={[
              styles.clozeCard,
              { backgroundColor: colors.card, borderColor: colors.line },
            ]}
          >
            <Text style={[styles.clozeLabel, { color: colors.inkSoft }]}>
              พิมพ์คำภาษาอังกฤษที่ได้ยิน:
            </Text>
            <TextInput
              value={currentTyped}
              onChangeText={handleChangeClozeText}
              placeholder="พิมพ์คำศัพท์ภาษาอังกฤษ..."
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.clozeInput,
                {
                  backgroundColor: colors.cardSoft,
                  borderColor: currentTyped.trim() ? colors.primary : colors.line,
                  color: colors.ink,
                },
              ]}
            />
            <Pressable
              onPress={() =>
                setClozeUseChoicesMap((prev) => ({ ...prev, [currentQuestion.id]: true }))
              }
              style={[
                styles.toggleModeBtn,
                { backgroundColor: colors.cardSoft, borderColor: colors.line },
              ]}
            >
              <Ionicons name="list-outline" size={16} color={colors.primary} />
              <Text style={[styles.toggleModeText, { color: colors.primary }]}>
                เปลี่ยนไปเลือกจาก 4 ตัวเลือก
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.choicesList}>
            {isCloze ? (
              <Pressable
                onPress={() =>
                  setClozeUseChoicesMap((prev) => ({ ...prev, [currentQuestion.id]: false }))
                }
                style={[
                  styles.toggleModeBtn,
                  { backgroundColor: colors.cardSoft, borderColor: colors.line },
                ]}
              >
                <Ionicons name="create-outline" size={16} color={colors.primary} />
                <Text style={[styles.toggleModeText, { color: colors.primary }]}>
                  กลับไปพิมพ์คำตอบเอง
                </Text>
              </Pressable>
            ) : null}

            {currentQuestion.choices.map((choice, idx) => {
              const isSelected = currentSelected === idx;
              return (
                <Pressable
                  key={`${currentQuestion.id}-lc-${idx}`}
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
                      { backgroundColor: isSelected ? colors.primary : colors.cardSoft },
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
                      { color: colors.ink, fontWeight: isSelected ? "700" : "400" },
                    ]}
                  >
                    {choice}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Bar */}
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
    audioCard: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    audioHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    typeBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    typeBadgeText: {
      fontSize: 12,
      fontWeight: "800",
    },
    playCountText: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    playBtn: {
      minHeight: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    playBtnText: {
      fontSize: 16,
      fontWeight: "800",
    },
    speedRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    speedLabel: {
      fontSize: 13,
      fontWeight: "700",
    },
    speedChips: {
      flexDirection: "row",
      gap: 6,
    },
    speedChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
    },
    speedChipText: {
      fontSize: 12.5,
      fontWeight: "800",
    },
    hiddenScriptNote: {
      fontSize: 12,
      fontWeight: "600",
    },
    promptCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
    },
    promptText: {
      fontSize: 16,
      lineHeight: 24,
      fontWeight: "700",
    },
    clozeCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 10,
    },
    clozeLabel: {
      fontSize: 13.5,
      fontWeight: "700",
    },
    clozeInput: {
      minHeight: 52,
      borderRadius: 14,
      borderWidth: 1.5,
      paddingHorizontal: 14,
      fontSize: 16,
      fontWeight: "700",
    },
    toggleModeBtn: {
      minHeight: 42,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 12,
    },
    toggleModeText: {
      fontSize: 13,
      fontWeight: "800",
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
