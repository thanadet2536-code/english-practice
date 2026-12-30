import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { playUiCue, speakEnglish, stopEnglishSpeech } from "../audio/speechService";
import { getDueVocabWords, getElapsedSeconds, todayIsoLocal } from "../domain";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { VocabItem, VocabProgress } from "../types";

export interface VocabCloseSummary {
  reviewedCount: number;
  rememberedCount: number;
  startedAtIso: string;
  totalSeconds: number;
}

export interface VocabPlayerProps {
  colors: AppColors;
  vocabulary: VocabItem[];
  vocabularyState: VocabProgress[];
  ttsRate: number;
  onGradeWord: (word: string, remembered: boolean) => void;
  onPracticeSentence: (sentenceEn: string, meaningTh: string) => void;
  onClose: (summary: VocabCloseSummary) => void;
}

function vocabStatusBadge(
  progress: VocabProgress | undefined,
  colors: AppColors,
): { label: string; bg: string; fg: string } {
  if (!progress || progress.status === "new") {
    return { label: "คำใหม่", bg: colors.primarySoft, fg: colors.primary };
  }
  if (progress.status === "mastered" || progress.stage === "closed") {
    return { label: "จำแม่นแล้ว", bg: colors.greenBg, fg: colors.green };
  }
  const stageText =
    progress.stage === "day3"
      ? "ทวน Day 3"
      : progress.stage === "day7"
        ? "ทวน Day 7"
        : "ทวน Day 14";
  return { label: stageText, bg: colors.amberBg, fg: colors.amber };
}

export function VocabPlayer({
  colors,
  vocabulary,
  vocabularyState,
  ttsRate,
  onGradeWord,
  onPracticeSentence,
  onClose,
}: VocabPlayerProps) {
  const insets = useSafeAreaInsets();
  const todayIso = useMemo(() => todayIsoLocal(), []);
  const startedMsRef = useRef<number>(Date.now());
  const startedIsoRef = useRef<string>(new Date().toISOString());

  const progressByWord = useMemo(() => {
    const map = new Map<string, VocabProgress>();
    for (const p of vocabularyState) {
      map.set(p.word.trim().toLowerCase(), p);
    }
    return map;
  }, [vocabularyState]);

  const dueProgressList = useMemo(
    () => getDueVocabWords(vocabularyState, todayIso),
    [vocabularyState, todayIso],
  );

  const dueWordSet = useMemo(
    () => new Set(dueProgressList.map((p) => p.word.trim().toLowerCase())),
    [dueProgressList],
  );

  const dueItems = useMemo(
    () => vocabulary.filter((item) => dueWordSet.has(item.word.trim().toLowerCase())),
    [vocabulary, dueWordSet],
  );

  const [mode, setMode] = useState<"due" | "all">(dueItems.length > 0 ? "due" : "all");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [rememberedCount, setRememberedCount] = useState(0);

  const activeList = mode === "due" ? dueItems : vocabulary;
  const safeIndex = activeList.length > 0 ? Math.min(index, activeList.length - 1) : 0;
  const currentItem = activeList[safeIndex];

  const handleExit = useCallback(() => {
    stopEnglishSpeech();
    onClose({
      reviewedCount,
      rememberedCount,
      startedAtIso: startedIsoRef.current,
      totalSeconds: getElapsedSeconds(startedMsRef.current, Date.now()),
    });
  }, [onClose, rememberedCount, reviewedCount]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleExit();
      return true;
    });
    return () => {
      sub.remove();
      stopEnglishSpeech();
    };
  }, [handleExit]);

  const switchMode = (nextMode: "due" | "all") => {
    stopEnglishSpeech();
    setMode(nextMode);
    setIndex(0);
    setFlipped(false);
  };

  const handleGrade = (remembered: boolean) => {
    if (!currentItem) return;
    stopEnglishSpeech();
    playUiCue(remembered ? "done" : "tick");
    onGradeWord(currentItem.word, remembered);
    setReviewedCount((prev) => prev + 1);
    if (remembered) setRememberedCount((prev) => prev + 1);
    setFlipped(false);

    if (mode === "all") {
      setIndex((prev) => (prev + 1 >= vocabulary.length ? 0 : prev + 1));
    } else {
      // In "due" mode, the item drops out of dueItems on re-render, so clamp index cleanly.
      setIndex((prev) => (prev >= Math.max(0, dueItems.length - 2) ? 0 : prev));
    }
  };

  const currentProgress = currentItem
    ? progressByWord.get(currentItem.word.trim().toLowerCase())
    : undefined;
  const badge = vocabStatusBadge(currentProgress, colors);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Clean Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 10) + 6,
            backgroundColor: colors.card,
            borderBottomColor: colors.line,
          },
        ]}
      >
        <Pressable
          onPress={handleExit}
          style={[styles.iconBtn, { backgroundColor: colors.cardSoft }]}
        >
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.ink }]}>บัตรคำศัพท์แกน TOEIC</Text>
          <Text style={[styles.headerSub, { color: colors.muted }]}>
            {activeList.length > 0
              ? `คำที่ ${safeIndex + 1} / ${activeList.length} · ทวนแล้ว ${reviewedCount} คำ`
              : "ไม่มีคำค้างทวนในโหมดนี้"}
          </Text>
        </View>
      </View>

      {/* Mode Switcher */}
      <View style={styles.modeBar}>
        <Pressable
          onPress={() => switchMode("due")}
          style={[
            styles.modeChip,
            {
              backgroundColor: mode === "due" ? colors.primary : colors.card,
              borderColor: mode === "due" ? colors.primary : colors.line,
            },
          ]}
        >
          <Text
            style={[
              styles.modeChipText,
              { color: mode === "due" ? colors.onDark : colors.inkSoft },
            ]}
          >
            ถึงรอบทวน ({dueItems.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => switchMode("all")}
          style={[
            styles.modeChip,
            {
              backgroundColor: mode === "all" ? colors.primary : colors.card,
              borderColor: mode === "all" ? colors.primary : colors.line,
            },
          ]}
        >
          <Text
            style={[
              styles.modeChipText,
              { color: mode === "all" ? colors.onDark : colors.inkSoft },
            ]}
          >
            คำศัพท์ทั้งหมด ({vocabulary.length})
          </Text>
        </Pressable>
      </View>

      {!currentItem ? (
        <View style={styles.emptyWrap}>
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <Ionicons name="checkmark-circle-outline" size={44} color={colors.green} />
            <Text style={[styles.emptyTitle, { color: colors.ink }]}>
              เคลียร์คิวคำศัพท์ถึงรอบวันนี้ครบแล้ว!
            </Text>
            <Text style={[styles.emptySub, { color: colors.inkSoft }]}>
              สลับไปดู "คำศัพท์ทั้งหมด" เพื่อฝึกคำใหม่เพิ่มเติม หรือกดปิดเพื่อกลับหน้าหลัก
            </Text>
            <Pressable
              onPress={() => switchMode("all")}
              style={[styles.switchBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.switchBtnText, { color: colors.onDark }]}>
                ฝึกคำศัพท์ทั้งหมด ({vocabulary.length} คำ)
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Tap-to-Flip Flashcard */}
            <Pressable
              onPress={() => setFlipped((prev) => !prev)}
              style={[
                styles.flashcard,
                {
                  backgroundColor: colors.card,
                  borderColor: flipped ? colors.primary : colors.line,
                },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.statusPillText, { color: badge.fg }]}>{badge.label}</Text>
                </View>
                <Text style={[styles.flipHintTop, { color: colors.muted }]}>
                  {flipped ? "ด้านเฉลย" : "แตะเพื่อพลิก"}
                </Text>
              </View>

              <View style={styles.wordCenter}>
                <Text style={[styles.wordText, { color: colors.ink }]}>{currentItem.word}</Text>
                {currentItem.partOfSpeech ? (
                  <Text style={[styles.posText, { color: colors.primary }]}>
                    ({currentItem.partOfSpeech})
                  </Text>
                ) : null}
              </View>

              {flipped ? (
                <View style={[styles.backSection, { borderTopColor: colors.line }]}>
                  <Text style={[styles.meaningText, { color: colors.ink }]}>
                    {currentItem.meaningTh}
                  </Text>

                  <View style={[styles.exampleBox, { backgroundColor: colors.cardSoft }]}>
                    <Text style={[styles.exampleEn, { color: colors.ink }]}>
                      “{currentItem.example}”
                    </Text>
                    {currentItem.exampleTh ? (
                      <Text style={[styles.exampleTh, { color: colors.inkSoft }]}>
                        {currentItem.exampleTh}
                      </Text>
                    ) : null}
                  </View>

                  {currentItem.toeicTipTh ? (
                    <View style={[styles.tipBox, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.tipTitle, { color: colors.primary }]}>ทิป TOEIC:</Text>
                      <Text style={[styles.tipBody, { color: colors.inkSoft }]}>
                        {currentItem.toeicTipTh}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={[styles.tapPrompt, { backgroundColor: colors.cardSoft }]}>
                  <Ionicons name="sync-outline" size={18} color={colors.muted} />
                  <Text style={[styles.tapPromptText, { color: colors.muted }]}>
                    ลองนึกความหมายในใจก่อน แล้วแตะการ์ดเพื่อดูเฉลย
                  </Text>
                </View>
              )}
            </Pressable>

            {/* Audio & Speaking Shortcut Row */}
            <View style={styles.toolsRow}>
              <Pressable
                onPress={() =>
                  speakEnglish(`${currentItem.word}. ${currentItem.example}`, ttsRate)
                }
                style={({ pressed }) => [
                  styles.toolBtn,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.line,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="volume-high-outline" size={19} color={colors.primary} />
                <Text style={[styles.toolBtnText, { color: colors.primary }]}>
                  ฟังคำ & ประโยค
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  stopEnglishSpeech();
                  onPracticeSentence(
                    currentItem.example,
                    currentItem.exampleTh ?? `${currentItem.word}: ${currentItem.meaningTh}`,
                  );
                }}
                style={({ pressed }) => [
                  styles.toolBtn,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.line,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="mic-outline" size={19} color={colors.green} />
                <Text style={[styles.toolBtnText, { color: colors.green }]}>ฝึกพูดประโยคนี้</Text>
              </Pressable>
            </View>
          </ScrollView>

          {/* Sticky Bottom 2 Big Rating Buttons */}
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
              onPress={() => handleGrade(false)}
              style={({ pressed }) => [
                styles.gradeBtn,
                {
                  backgroundColor: colors.amberBg,
                  borderColor: colors.amber,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons name="refresh-outline" size={19} color={colors.amber} />
              <Text style={[styles.gradeBtnText, { color: colors.amber }]}>
                ยังจำไม่ได้ (ทวน Day 3)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleGrade(true)}
              style={({ pressed }) => [
                styles.gradeBtn,
                {
                  backgroundColor: colors.green,
                  borderColor: colors.green,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <Ionicons name="checkmark-circle-outline" size={19} color={colors.onDark} />
              <Text style={[styles.gradeBtnText, { color: colors.onDark }]}>จำแม่นแล้ว</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create(
  withThaiFonts({
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingBottom: 12,
      borderBottomWidth: 1,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: {
      fontSize: 16.5,
      fontWeight: "800",
    },
    headerSub: {
      fontSize: 12.5,
      fontWeight: "700",
      marginTop: 1,
    },
    modeBar: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 4,
    },
    modeChip: {
      flex: 1,
      minHeight: 42,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 10,
    },
    modeChipText: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 28,
      gap: 14,
    },
    flashcard: {
      borderRadius: 22,
      borderWidth: 1.5,
      padding: 20,
      gap: 16,
      minHeight: 280,
      justifyContent: "space-between",
    },
    cardTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    statusPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    statusPillText: {
      fontSize: 12,
      fontWeight: "800",
    },
    flipHintTop: {
      fontSize: 12,
      fontWeight: "700",
    },
    wordCenter: {
      alignItems: "center",
      paddingVertical: 14,
      gap: 6,
    },
    wordText: {
      fontSize: 30,
      fontWeight: "800",
      textAlign: "center",
    },
    posText: {
      fontSize: 14.5,
      fontWeight: "700",
    },
    tapPrompt: {
      borderRadius: 14,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    tapPromptText: {
      fontSize: 13,
      fontWeight: "600",
    },
    backSection: {
      borderTopWidth: 1,
      paddingTop: 16,
      gap: 12,
    },
    meaningText: {
      fontSize: 20,
      fontWeight: "800",
      textAlign: "center",
      lineHeight: 28,
    },
    exampleBox: {
      borderRadius: 14,
      padding: 14,
      gap: 6,
    },
    exampleEn: {
      fontSize: 15,
      lineHeight: 22,
      fontWeight: "700",
    },
    exampleTh: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "400",
    },
    tipBox: {
      borderRadius: 14,
      padding: 12,
      gap: 4,
    },
    tipTitle: {
      fontSize: 12.5,
      fontWeight: "800",
    },
    tipBody: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "600",
    },
    toolsRow: {
      flexDirection: "row",
      gap: 10,
    },
    toolBtn: {
      flex: 1,
      minHeight: 50,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 10,
    },
    toolBtnText: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    bottomBar: {
      flexDirection: "row",
      gap: 10,
      paddingHorizontal: 14,
      paddingTop: 12,
      borderTopWidth: 1,
    },
    gradeBtn: {
      flex: 1,
      minHeight: 56,
      borderRadius: 16,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 10,
    },
    gradeBtnText: {
      fontSize: 14,
      fontWeight: "800",
      textAlign: "center",
    },
    emptyWrap: {
      flex: 1,
      justifyContent: "center",
      padding: 20,
    },
    emptyCard: {
      borderRadius: 22,
      borderWidth: 1,
      padding: 24,
      alignItems: "center",
      gap: 12,
    },
    emptyTitle: {
      fontSize: 19,
      fontWeight: "800",
      textAlign: "center",
    },
    emptySub: {
      fontSize: 14,
      lineHeight: 21,
      fontWeight: "600",
      textAlign: "center",
    },
    switchBtn: {
      marginTop: 4,
      minHeight: 54,
      borderRadius: 16,
      paddingHorizontal: 20,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "stretch",
    },
    switchBtnText: {
      fontSize: 15.5,
      fontWeight: "800",
    },
  }),
);
