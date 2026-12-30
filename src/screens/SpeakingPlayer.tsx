import { Ionicons } from "@expo/vector-icons";
import {
  RecordingPresets,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import { useKeepAwake } from "expo-keep-awake";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import {
  playUiCue,
  prepareAudioForPlayback,
  prepareAudioForRecording,
  speakEnglish,
  stopEnglishSpeech,
} from "../audio/speechService";
import { FREE_TALK_TOPICS, SHADOWING_ITEMS } from "../data";
import type { FreeTalkTopic } from "../data";
import {
  createCountdownTimer,
  evaluateRoleplayTurn,
  evaluateShadowing,
  formatMmSs,
  getElapsedSeconds,
  getRemainingSeconds,
} from "../domain";
import type { RoleplayTurnEvaluation, ShadowingEvaluation } from "../domain";
import {
  recognizeSpeechWithDialog,
  startInAppSpeechRecognition,
  stopInAppSpeechRecognition,
} from "../native/englishNative";
import { sendFreeTalkMessage } from "../sync/speakingAiClient";
import type { FreeTalkTurn } from "../sync/speakingAiClient";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { ShadowingItem, SpeakingScenario } from "../types";

export type SpeakingSubMode = "shadowing" | "roleplay" | "freetalk";

export interface SpeakingCloseSummary {
  practicedCount: number;
  avgAccuracy: number;
  startedAtIso: string;
  totalSeconds: number;
}

export interface SpeakingPlayerProps {
  colors: AppColors;
  scenarios: SpeakingScenario[];
  ttsRate: number;
  geminiApiKey: string;
  initialMode?: SpeakingSubMode;
  initialSentenceEn?: string;
  initialMeaningTh?: string;
  onRecordResult: (accuracyPercent: number, missingWords: string[]) => void;
  onOpenSettings: () => void;
  onClose: (summary: SpeakingCloseSummary) => void;
}

const CATEGORY_LABELS: Record<SpeakingScenario["category"], string> = {
  work: "ที่ทำงาน",
  toeic: "TOEIC",
  travel: "เดินทาง",
  daily: "ทั่วไป",
};

export function SpeakingPlayer({
  colors,
  scenarios,
  ttsRate,
  geminiApiKey,
  initialMode = "shadowing",
  initialSentenceEn,
  initialMeaningTh,
  onRecordResult,
  onOpenSettings,
  onClose,
}: SpeakingPlayerProps) {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const startedMsRef = useRef<number>(Date.now());
  const startedIsoRef = useRef<string>(new Date().toISOString());
  const practicedScoresRef = useRef<number[]>([]);
  const playbackPlayerRef = useRef<AudioPlayer | null>(null);

  const [subMode, setSubMode] = useState<SpeakingSubMode>(initialMode);
  const [elapsedSec, setElapsedSec] = useState(0);

  // --- Shadowing State ---
  const shadowingList = useMemo<ShadowingItem[]>(() => {
    if (initialSentenceEn && initialSentenceEn.trim().length > 0) {
      const customItem: ShadowingItem = {
        id: "shadow-custom",
        sentenceEn: initialSentenceEn.trim(),
        meaningTh: initialMeaningTh?.trim() || "ประโยคที่เลือกมาฝึกพูด",
        focusTh: "ฟังจังหวะต้นฉบับก่อน แล้วพูดตามให้ครบทุกคำโดยเน้นเสียงคำสำคัญ",
        category: "ประโยคที่เลือกมา",
      };
      return [customItem, ...SHADOWING_ITEMS];
    }
    return SHADOWING_ITEMS;
  }, [initialMeaningTh, initialSentenceEn]);

  const [shadowIndex, setShadowIndex] = useState(0);
  const [listeningMic, setListeningMic] = useState(false);
  const [shadowTranscript, setShadowTranscript] = useState("");
  const [shadowEval, setShadowEval] = useState<ShadowingEvaluation | null>(null);
  const [showShadowTypeFallback, setShowShadowTypeFallback] = useState(false);
  const [shadowTyped, setShadowTyped] = useState("");

  // Voice recording compare state
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);

  // --- Roleplay State ---
  const [activeScenario, setActiveScenario] = useState<SpeakingScenario | null>(null);
  const [turnIndex, setTurnIndex] = useState(0);
  const [showRoleplayHint, setShowRoleplayHint] = useState(false);
  const [roleplayTranscript, setRoleplayTranscript] = useState("");
  const [roleplayTyped, setRoleplayTyped] = useState("");
  const [roleplayEval, setRoleplayEval] = useState<RoleplayTurnEvaluation | null>(null);
  const [roleplayTurnScores, setRoleplayTurnScores] = useState<number[]>([]);
  const [roleplayDone, setRoleplayDone] = useState(false);
  const roleplayTimerRef = useRef(createCountdownTimer(25, Date.now()));
  const [roleplayRemainingSec, setRoleplayRemainingSec] = useState(25);

  // --- Free Talk AI State ---
  const [selectedTopic, setSelectedTopic] = useState<FreeTalkTopic>(FREE_TALK_TOPICS[0]);
  const [chatHistory, setChatHistory] = useState<FreeTalkTurn[]>([
    {
      role: "assistant",
      textEn: FREE_TALK_TOPICS[0].starterEn,
      textTh: FREE_TALK_TOPICS[0].starterTh,
    },
  ]);
  const [freeTalkInput, setFreeTalkInput] = useState("");
  const [freeTalkBusy, setFreeTalkBusy] = useState(false);
  const [freeTalkError, setFreeTalkError] = useState<string | null>(null);

  const hasGeminiKey = geminiApiKey.trim().length > 0;

  const cleanupPlayback = useCallback(() => {
    if (playbackPlayerRef.current) {
      try {
        playbackPlayerRef.current.pause();
        playbackPlayerRef.current.remove();
      } catch {
        // ignore cleanup error
      }
      playbackPlayerRef.current = null;
    }
    setIsPlayingVoice(false);
  }, []);

  const stopAllAudioActivity = useCallback(() => {
    stopEnglishSpeech();
    stopInAppSpeechRecognition();
    cleanupPlayback();
    if (recorder.isRecording) {
      void recorder.stop().catch(() => {});
      setIsRecordingVoice(false);
    }
    setListeningMic(false);
  }, [cleanupPlayback, recorder]);

  const handleCloseScreen = useCallback(() => {
    stopAllAudioActivity();
    const scores = practicedScoresRef.current;
    const avg =
      scores.length > 0
        ? Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length)
        : 0;
    onClose({
      practicedCount: scores.length,
      avgAccuracy: avg,
      startedAtIso: startedIsoRef.current,
      totalSeconds: getElapsedSeconds(startedMsRef.current, Date.now()),
    });
  }, [onClose, stopAllAudioActivity]);

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSec(getElapsedSeconds(startedMsRef.current, Date.now()));
    }, 1000);
    return () => {
      clearInterval(interval);
      stopAllAudioActivity();
    };
  }, [stopAllAudioActivity]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (subMode === "roleplay" && activeScenario && !roleplayDone) {
        Alert.alert(
          "ออกจากบทสนทนานี้?",
          "กลับไปยังรายการสถานการณ์บทสนทนา",
          [
            { text: "ฝึกต่อ", style: "cancel" },
            {
              text: "กลับหน้ารายการ",
              onPress: () => {
                stopAllAudioActivity();
                setActiveScenario(null);
              },
            },
          ],
        );
        return true;
      }
      handleCloseScreen();
      return true;
    });
    return () => sub.remove();
  }, [activeScenario, handleCloseScreen, roleplayDone, stopAllAudioActivity, subMode]);

  // Roleplay wall-clock countdown per turn
  const currentTurn = activeScenario?.turns[turnIndex] ?? null;

  useEffect(() => {
    if (subMode !== "roleplay" || !activeScenario || !currentTurn || roleplayDone) return;
    roleplayTimerRef.current = createCountdownTimer(currentTurn.timeLimitSec, Date.now());
    setRoleplayRemainingSec(currentTurn.timeLimitSec);
    setShowRoleplayHint(false);
    setRoleplayTranscript("");
    setRoleplayTyped("");
    setRoleplayEval(null);
    speakEnglish(currentTurn.coachEn, ttsRate);
  }, [activeScenario, currentTurn, roleplayDone, subMode, ttsRate]);

  useEffect(() => {
    if (
      subMode !== "roleplay" ||
      !activeScenario ||
      !currentTurn ||
      roleplayDone ||
      roleplayEval !== null
    ) {
      return;
    }

    const syncClock = () => {
      setRoleplayRemainingSec(getRemainingSeconds(roleplayTimerRef.current, Date.now()));
    };
    const interval = setInterval(syncClock, 250);
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") syncClock();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [activeScenario, currentTurn, roleplayDone, roleplayEval, subMode]);

  // Unified STT helper with graceful fallback to Android speech dialog
  const captureSpeech = async (preferDialog: boolean, promptTh: string): Promise<string | null> => {
    stopEnglishSpeech();
    cleanupPlayback();
    setListeningMic(true);
    try {
      if (preferDialog) {
        const res = await recognizeSpeechWithDialog("en-US", promptTh);
        return res.transcript;
      }
      try {
        const res = await startInAppSpeechRecognition("en-US");
        if (res.transcript.trim().length > 0) return res.transcript;
      } catch {
        // Fallback smoothly to Android system speech recognition dialog
      }
      const fallbackRes = await recognizeSpeechWithDialog("en-US", promptTh);
      return fallbackRes.transcript;
    } catch (err) {
      Alert.alert(
        "ไม่สามารถรับเสียงพูดได้",
        err instanceof Error
          ? `${err.message}\n\nคุณสามารถลองกด "ใช้ไมค์ระบบ Android" หรือพิมพ์ข้อความแทนได้`
          : "กรุณาตรวจสอบสิทธิ์ไมโครโฟนหรือลองใหม่อีกครั้ง",
      );
      return null;
    } finally {
      setListeningMic(false);
    }
  };

  // --- Shadowing Handlers ---
  const currentShadow = shadowingList[shadowIndex] ?? shadowingList[0];

  const applyShadowEvaluation = (spoken: string) => {
    if (!currentShadow) return;
    const evaluation = evaluateShadowing(currentShadow.sentenceEn, spoken);
    setShadowTranscript(spoken);
    setShadowEval(evaluation);
    practicedScoresRef.current.push(evaluation.accuracyPercent);
    onRecordResult(evaluation.accuracyPercent, evaluation.missingWords);
    playUiCue(evaluation.accuracyPercent >= 75 ? "done" : "tick");
  };

  const handleShadowSpeak = async (preferDialog: boolean) => {
    const transcript = await captureSpeech(preferDialog, "พูดประโยคภาษาอังกฤษตามตัวอย่าง");
    if (transcript && transcript.trim().length > 0) {
      applyShadowEvaluation(transcript);
    }
  };

  const handleToggleRecordCompare = async () => {
    if (isRecordingVoice) {
      try {
        await recorder.stop();
        const uri = recorder.uri;
        setIsRecordingVoice(false);
        await prepareAudioForPlayback();
        if (uri) {
          setRecordedUri(uri);
          playUiCue("done");
        }
      } catch {
        setIsRecordingVoice(false);
      }
      return;
    }

    stopEnglishSpeech();
    cleanupPlayback();
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("ต้องอนุญาตไมโครโฟน", "กรุณาเปิดสิทธิ์ไมโครโฟนเพื่ออัดเสียงฟังเทียบ");
        return;
      }
      await prepareAudioForRecording();
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecordedUri(null);
      setIsRecordingVoice(true);
    } catch {
      setIsRecordingVoice(false);
      Alert.alert("อัดเสียงไม่สำเร็จ", "ไม่สามารถเริ่มอัดเสียงบนอุปกรณ์นี้ได้ในขณะนี้");
    }
  };

  const handlePlayRecordedVoice = async () => {
    if (!recordedUri) return;
    stopEnglishSpeech();
    cleanupPlayback();
    try {
      await prepareAudioForPlayback();
      const player = createAudioPlayer(recordedUri);
      playbackPlayerRef.current = player;
      setIsPlayingVoice(true);
      player.addListener("playbackStatusUpdate", (status) => {
        if (status.didJustFinish) {
          setIsPlayingVoice(false);
        }
      });
      player.play();
    } catch {
      setIsPlayingVoice(false);
      Alert.alert("เล่นเสียงที่อัดไม่สำเร็จ", "ลองอัดเสียงใหม่อีกครั้ง");
    }
  };

  const changeShadowIndex = (nextIdx: number) => {
    stopAllAudioActivity();
    const wrapped = (nextIdx + shadowingList.length) % shadowingList.length;
    setShadowIndex(wrapped);
    setShadowTranscript("");
    setShadowEval(null);
    setShadowTyped("");
    setRecordedUri(null);
  };

  // --- Roleplay Handlers ---
  const startScenario = (scenario: SpeakingScenario) => {
    stopAllAudioActivity();
    setActiveScenario(scenario);
    setTurnIndex(0);
    setRoleplayTurnScores([]);
    setRoleplayDone(false);
    setRoleplayEval(null);
  };

  const applyRoleplayEvaluation = (spoken: string) => {
    if (!currentTurn) return;
    const evaluation = evaluateRoleplayTurn(currentTurn, spoken);
    setRoleplayTranscript(spoken);
    setRoleplayEval(evaluation);
    setRoleplayTurnScores((prev) => [...prev, evaluation.scorePercent]);
    practicedScoresRef.current.push(evaluation.scorePercent);
    onRecordResult(evaluation.scorePercent, evaluation.missingPhrases);
    playUiCue(evaluation.passed ? "done" : "tick");
  };

  const handleRoleplayMic = async (preferDialog: boolean) => {
    const transcript = await captureSpeech(preferDialog, "พูดตอบบทสนทนาเป็นภาษาอังกฤษ");
    if (transcript && transcript.trim().length > 0) {
      applyRoleplayEvaluation(transcript);
    }
  };

  const handleRoleplayNextTurn = () => {
    stopEnglishSpeech();
    if (!activeScenario) return;
    if (turnIndex + 1 >= activeScenario.turns.length) {
      setRoleplayDone(true);
      playUiCue("done");
    } else {
      setTurnIndex((prev) => prev + 1);
    }
  };

  // --- Free Talk AI Handlers ---
  const selectFreeTalkTopic = (topic: FreeTalkTopic) => {
    stopEnglishSpeech();
    setSelectedTopic(topic);
    setFreeTalkError(null);
    setChatHistory([
      {
        role: "assistant",
        textEn: topic.starterEn,
        textTh: topic.starterTh,
      },
    ]);
    speakEnglish(topic.starterEn, ttsRate);
  };

  const sendFreeTalkUtterance = async (text: string) => {
    const clean = text.trim();
    if (!clean || freeTalkBusy) return;
    setFreeTalkError(null);
    setFreeTalkInput("");
    const userTurn: FreeTalkTurn = { role: "user", textEn: clean };
    const nextHistory = [...chatHistory, userTurn];
    setChatHistory(nextHistory);
    setFreeTalkBusy(true);

    const res = await sendFreeTalkMessage({
      apiKey: geminiApiKey,
      topicContextEn: selectedTopic.systemContextEn,
      history: chatHistory,
      userUtteranceEn: clean,
    });
    setFreeTalkBusy(false);

    if (!res.ok) {
      setFreeTalkError(res.error);
      return;
    }

    const aiTurn: FreeTalkTurn = {
      role: "assistant",
      textEn: res.replyEn,
      textTh: res.replyTh,
      recastEn: res.recastEn,
      tipTh: res.tipTh,
    };
    setChatHistory([...nextHistory, aiTurn]);
    practicedScoresRef.current.push(85);
    onRecordResult(85, []);
    speakEnglish(res.replyEn, ttsRate);
  };

  const handleFreeTalkMic = async () => {
    const transcript = await captureSpeech(false, "พูดภาษาอังกฤษคุยกับโค้ช AI");
    if (transcript && transcript.trim().length > 0) {
      await sendFreeTalkUtterance(transcript);
    }
  };

  const switchSubMode = (nextMode: SpeakingSubMode) => {
    stopAllAudioActivity();
    setSubMode(nextMode);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Header */}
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
          onPress={handleCloseScreen}
          style={[styles.iconBtn, { backgroundColor: colors.cardSoft }]}
        >
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.ink }]}>ฝึกพูดโต้ตอบ (Speaking)</Text>
          <Text style={[styles.headerSub, { color: colors.muted }]}>
            เวลาฝึก {formatMmSs(elapsedSec)} · ฟรีบนเครื่อง 100%
          </Text>
        </View>
      </View>

      {/* Top Segmented Control */}
      <View style={[styles.segBar, { backgroundColor: colors.card, borderBottomColor: colors.line }]}>
        {(
          [
            { key: "shadowing", label: "พูดตาม" },
            { key: "roleplay", label: "บทสนทนา" },
            { key: "freetalk", label: "คุยอิสระ AI" },
          ] as const
        ).map((tab) => {
          const active = subMode === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => switchSubMode(tab.key)}
              style={[
                styles.segBtn,
                {
                  backgroundColor: active ? colors.primary : colors.cardSoft,
                  borderColor: active ? colors.primary : colors.line,
                },
              ]}
            >
              <Text
                style={[
                  styles.segText,
                  { color: active ? colors.onDark : colors.inkSoft },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ================= SUB-MODE 1: SHADOWING ================= */}
      {subMode === "shadowing" && currentShadow ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Sentence Card */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <View style={styles.rowBetween}>
              <View style={[styles.pill, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>
                  {currentShadow.category}
                </Text>
              </View>
              <Text style={[styles.counterText, { color: colors.muted }]}>
                ประโยค {shadowIndex + 1} / {shadowingList.length}
              </Text>
            </View>

            <Text style={[styles.sentenceEn, { color: colors.ink }]}>
              {currentShadow.sentenceEn}
            </Text>
            <Text style={[styles.meaningTh, { color: colors.inkSoft }]}>
              {currentShadow.meaningTh}
            </Text>

            <View style={[styles.focusBox, { backgroundColor: colors.cardSoft }]}>
              <Ionicons name="ear-outline" size={16} color={colors.primary} />
              <Text style={[styles.focusText, { color: colors.inkSoft }]}>
                จุดโฟกัส: {currentShadow.focusTh}
              </Text>
            </View>

            <View style={styles.audioCompareRow}>
              <Pressable
                onPress={() => speakEnglish(currentShadow.sentenceEn, ttsRate)}
                style={({ pressed }) => [
                  styles.outlineBtn,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons name="volume-high-outline" size={18} color={colors.primary} />
                <Text style={[styles.outlineBtnText, { color: colors.primary }]}>ฟังต้นฉบับ</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void handleToggleRecordCompare();
                }}
                style={({ pressed }) => [
                  styles.outlineBtn,
                  {
                    backgroundColor: isRecordingVoice ? colors.redBg : colors.cardSoft,
                    borderColor: isRecordingVoice ? colors.red : colors.line,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={isRecordingVoice ? "stop-circle-outline" : "radio-button-on-outline"}
                  size={18}
                  color={isRecordingVoice ? colors.red : colors.inkSoft}
                />
                <Text
                  style={[
                    styles.outlineBtnText,
                    { color: isRecordingVoice ? colors.red : colors.inkSoft },
                  ]}
                >
                  {isRecordingVoice ? "หยุดอัด" : "อัดเสียงฟังเทียบ"}
                </Text>
              </Pressable>
            </View>

            {recordedUri ? (
              <Pressable
                onPress={() => {
                  void handlePlayRecordedVoice();
                }}
                style={[
                  styles.playbackChip,
                  { backgroundColor: colors.greenBg, borderColor: colors.green },
                ]}
              >
                <Ionicons
                  name={isPlayingVoice ? "volume-high" : "play-outline"}
                  size={17}
                  color={colors.green}
                />
                <Text style={[styles.playbackChipText, { color: colors.green }]}>
                  {isPlayingVoice ? "กำลังเล่นเสียงของคุณ…" : "ฟังเสียงที่คุณอัดไว้เทียบกับต้นฉบับ"}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Primary Mic CTA */}
          <Pressable
            onPress={() => {
              void handleShadowSpeak(false);
            }}
            disabled={listeningMic || isRecordingVoice}
            style={({ pressed }) => [
              styles.micBtn,
              {
                backgroundColor: listeningMic ? colors.red : colors.primary,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            {listeningMic ? (
              <ActivityIndicator size="small" color={colors.onDark} />
            ) : (
              <Ionicons name="mic" size={24} color={colors.onDark} />
            )}
            <Text style={[styles.micBtnText, { color: colors.onDark }]}>
              {listeningMic ? "กำลังฟังเสียงพูดของคุณ…" : "เริ่มพูดตามประโยคนี้"}
            </Text>
          </Pressable>

          <View style={styles.altLinksRow}>
            <Pressable
              onPress={() => {
                void handleShadowSpeak(true);
              }}
              disabled={listeningMic}
              style={styles.textLinkBtn}
            >
              <Ionicons name="phone-portrait-outline" size={14} color={colors.primary} />
              <Text style={[styles.textLink, { color: colors.primary }]}>ใช้ไมค์ระบบ Android</Text>
            </Pressable>

            <Pressable
              onPress={() => setShowShadowTypeFallback((prev) => !prev)}
              style={styles.textLinkBtn}
            >
              <Ionicons name="create-outline" size={14} color={colors.muted} />
              <Text style={[styles.textLink, { color: colors.muted }]}>
                {showShadowTypeFallback ? "ซ่อนช่องพิมพ์" : "พิมพ์ตรวจแทน"}
              </Text>
            </Pressable>
          </View>

          {showShadowTypeFallback ? (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <TextInput
                value={shadowTyped}
                onChangeText={setShadowTyped}
                placeholder="พิมพ์ประโยคภาษาอังกฤษเพื่อทดสอบตรวจคำ..."
                placeholderTextColor={colors.muted}
                style={[
                  styles.textInput,
                  { backgroundColor: colors.cardSoft, borderColor: colors.line, color: colors.ink },
                ]}
              />
              <Pressable
                onPress={() => applyShadowEvaluation(shadowTyped)}
                style={[styles.smallBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.smallBtnText, { color: colors.onDark }]}>ตรวจความแม่นยำ</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Word-by-word Evaluation Result */}
          {shadowEval ? (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.sectionTitle, { color: colors.ink }]}>ผลการออกเสียง</Text>
                <View
                  style={[
                    styles.scorePill,
                    {
                      backgroundColor:
                        shadowEval.accuracyPercent >= 75 ? colors.greenBg : colors.amberBg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.scorePillText,
                      {
                        color: shadowEval.accuracyPercent >= 75 ? colors.green : colors.amber,
                      },
                    ]}
                  >
                    แม่นยำ {shadowEval.accuracyPercent}%
                  </Text>
                </View>
              </View>

              <Text style={[styles.transcriptLine, { color: colors.muted }]}>
                เสียงที่จับได้: “{shadowTranscript}”
              </Text>

              <View style={styles.tokenWrap}>
                {shadowEval.tokens.map((tok, idx) => (
                  <View
                    key={`tok-${idx}`}
                    style={[
                      styles.tokenChip,
                      {
                        backgroundColor: tok.matched ? colors.greenBg : colors.amberBg,
                        borderColor: tok.matched ? colors.green : colors.amber,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tokenText,
                        { color: tok.matched ? colors.green : colors.amber },
                      ]}
                    >
                      {tok.word}
                    </Text>
                  </View>
                ))}
              </View>

              <Text style={[styles.feedbackText, { color: colors.inkSoft }]}>
                {shadowEval.feedbackTh}
              </Text>
            </View>
          ) : null}

          {/* Prev / Next Shadowing Sentence */}
          <View style={styles.navRow}>
            <Pressable
              onPress={() => changeShadowIndex(shadowIndex - 1)}
              style={[
                styles.navBtn,
                { backgroundColor: colors.card, borderColor: colors.line },
              ]}
            >
              <Ionicons name="chevron-back" size={18} color={colors.ink} />
              <Text style={[styles.navBtnText, { color: colors.ink }]}>ประโยคก่อนหน้า</Text>
            </Pressable>

            <Pressable
              onPress={() => changeShadowIndex(shadowIndex + 1)}
              style={[
                styles.navBtn,
                { backgroundColor: colors.card, borderColor: colors.line },
              ]}
            >
              <Text style={[styles.navBtnText, { color: colors.ink }]}>ประโยคถัดไป</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          </View>
        </ScrollView>
      ) : null}

      {/* ================= SUB-MODE 2: ROLEPLAY ================= */}
      {subMode === "roleplay" ? (
        !activeScenario ? (
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom, 20) + 16 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              เลือกสถานการณ์บทสนทนา ({scenarios.length} ชุด)
            </Text>
            <Text style={[styles.subInfo, { color: colors.muted }]}>
              ฝึกตอบโต้ทีละตาแบบจับเวลา พร้อมตรวจคีย์เวิร์ดสำคัญและฟังตัวอย่างคำตอบธรรมชาติ
            </Text>

            {scenarios.map((scenario) => (
              <Pressable
                key={scenario.id}
                onPress={() => startScenario(scenario)}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.line,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={[styles.pill, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[styles.pillText, { color: colors.primary }]}>
                      {CATEGORY_LABELS[scenario.category] ?? scenario.category}
                    </Text>
                  </View>
                  <Text style={[styles.counterText, { color: colors.muted }]}>
                    {scenario.turns.length} ตาโต้ตอบ
                  </Text>
                </View>
                <Text style={[styles.scenarioTitle, { color: colors.ink }]}>
                  {scenario.titleTh}
                </Text>
                <Text style={[styles.subInfo, { color: colors.inkSoft }]}>
                  {scenario.contextTh}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : roleplayDone ? (
          <View style={styles.centerDoneWrap}>
            <View
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, alignItems: "center" }]}
            >
              <Ionicons name="trophy-outline" size={44} color={colors.green} />
              <Text style={[styles.scenarioTitle, { color: colors.ink, textAlign: "center" }]}>
                จบบทสนทนา: {activeScenario.titleTh}
              </Text>
              <Text style={[styles.bigAvgScore, { color: colors.primary }]}>
                เฉลี่ย{" "}
                {roleplayTurnScores.length > 0
                  ? Math.round(
                      roleplayTurnScores.reduce((a, b) => a + b, 0) / roleplayTurnScores.length,
                    )
                  : 0}
                %
              </Text>
              <Text style={[styles.subInfo, { color: colors.inkSoft, textAlign: "center" }]}>
                บันทึกสถิติการฝึกพูดเรียบร้อยแล้ว ลองฝึกสถานการณ์อื่นต่อหรือเล่นซ้ำเพื่อพูดให้คล่องขึ้น
              </Text>

              <Pressable
                onPress={() => startScenario(activeScenario)}
                style={[styles.micBtn, { backgroundColor: colors.primary, alignSelf: "stretch" }]}
              >
                <Text style={[styles.micBtnText, { color: colors.onDark }]}>ฝึกสถานการณ์นี้อีกครั้ง</Text>
              </Pressable>

              <Pressable
                onPress={() => setActiveScenario(null)}
                style={[
                  styles.navBtn,
                  { backgroundColor: colors.cardSoft, borderColor: colors.line, alignSelf: "stretch" },
                ]}
              >
                <Text style={[styles.navBtnText, { color: colors.ink }]}>เลือกสถานการณ์อื่น</Text>
              </Pressable>
            </View>
          </View>
        ) : currentTurn ? (
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom, 20) + 16 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.rowBetween}>
              <Pressable
                onPress={() => {
                  stopAllAudioActivity();
                  setActiveScenario(null);
                }}
                style={styles.textLinkBtn}
              >
                <Ionicons name="arrow-back" size={16} color={colors.primary} />
                <Text style={[styles.textLink, { color: colors.primary }]}>เปลี่ยนสถานการณ์</Text>
              </Pressable>

              <View
                style={[
                  styles.pill,
                  {
                    backgroundColor:
                      roleplayRemainingSec <= 5 ? colors.redBg : colors.primarySoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: roleplayRemainingSec <= 5 ? colors.red : colors.primary },
                  ]}
                >
                  ตาที่ {turnIndex + 1}/{activeScenario.turns.length} · เหลือ{" "}
                  {roleplayRemainingSec} วิ
                </Text>
              </View>
            </View>

            {/* Partner Prompt Card */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <Text style={[styles.partnerLabel, { color: colors.primary }]}>
                คู่สนทนาถามคุณว่า:
              </Text>
              <Text style={[styles.sentenceEn, { color: colors.ink }]}>{currentTurn.coachEn}</Text>
              <Text style={[styles.meaningTh, { color: colors.muted }]}>{currentTurn.coachTh}</Text>

              <View style={styles.audioCompareRow}>
                <Pressable
                  onPress={() => speakEnglish(currentTurn.coachEn, ttsRate)}
                  style={[
                    styles.outlineBtn,
                    { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                  ]}
                >
                  <Ionicons name="volume-high-outline" size={18} color={colors.primary} />
                  <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
                    ฟังคู่สนทนาซ้ำ
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setShowRoleplayHint((prev) => !prev)}
                  style={[
                    styles.outlineBtn,
                    { backgroundColor: colors.cardSoft, borderColor: colors.line },
                  ]}
                >
                  <Ionicons name="bulb-outline" size={18} color={colors.amber} />
                  <Text style={[styles.outlineBtnText, { color: colors.inkSoft }]}>
                    {showRoleplayHint ? "ซ่อนคำใบ้" : "ดูคำใบ้"}
                  </Text>
                </Pressable>
              </View>

              {showRoleplayHint ? (
                <View style={[styles.focusBox, { backgroundColor: colors.amberBg, flexDirection: "column", alignItems: "flex-start" }]}>
                  <Text style={[styles.focusText, { color: colors.ink }]}>
                    แนวทางตอบ: {currentTurn.hintTh}
                  </Text>
                  <View style={styles.tokenWrap}>
                    {currentTurn.keyPhrases.map((kp) => (
                      <View
                        key={kp}
                        style={[
                          styles.tokenChip,
                          { backgroundColor: colors.card, borderColor: colors.amber },
                        ]}
                      >
                        <Text style={[styles.tokenText, { color: colors.amber }]}>{kp}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>

            {/* User Response Area */}
            {!roleplayEval ? (
              <>
                <Pressable
                  onPress={() => {
                    void handleRoleplayMic(false);
                  }}
                  disabled={listeningMic}
                  style={({ pressed }) => [
                    styles.micBtn,
                    {
                      backgroundColor: listeningMic ? colors.red : colors.primary,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  {listeningMic ? (
                    <ActivityIndicator size="small" color={colors.onDark} />
                  ) : (
                    <Ionicons name="mic" size={24} color={colors.onDark} />
                  )}
                  <Text style={[styles.micBtnText, { color: colors.onDark }]}>
                    {listeningMic ? "กำลังฟังคำตอบของคุณ…" : "กดพูดตอบเป็นภาษาอังกฤษ"}
                  </Text>
                </Pressable>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
                  <Text style={[styles.subInfo, { color: colors.muted }]}>
                    หรือพิมพ์คำตอบ (หากอยู่ในที่เงียบ):
                  </Text>
                  <View style={styles.inlineInputRow}>
                    <TextInput
                      value={roleplayTyped}
                      onChangeText={setRoleplayTyped}
                      placeholder="Type your English response..."
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.textInput,
                        {
                          flex: 1,
                          backgroundColor: colors.cardSoft,
                          borderColor: colors.line,
                          color: colors.ink,
                        },
                      ]}
                    />
                    <Pressable
                      onPress={() => applyRoleplayEvaluation(roleplayTyped)}
                      style={[styles.sendIconBtn, { backgroundColor: colors.primary }]}
                    >
                      <Ionicons name="send" size={18} color={colors.onDark} />
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.sectionTitle, { color: colors.ink }]}>ผลคำตอบของคุณ</Text>
                  <View
                    style={[
                      styles.scorePill,
                      { backgroundColor: roleplayEval.passed ? colors.greenBg : colors.amberBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.scorePillText,
                        { color: roleplayEval.passed ? colors.green : colors.amber },
                      ]}
                    >
                      {roleplayEval.scorePercent}% · {roleplayEval.passed ? "ผ่าน" : "ลองปรับเพิ่ม"}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.transcriptLine, { color: colors.ink }]}>
                  คุณตอบ: “{roleplayTranscript}”
                </Text>

                <View style={styles.tokenWrap}>
                  {roleplayEval.matchedPhrases.map((p) => (
                    <View
                      key={`m-${p}`}
                      style={[
                        styles.tokenChip,
                        { backgroundColor: colors.greenBg, borderColor: colors.green },
                      ]}
                    >
                      <Text style={[styles.tokenText, { color: colors.green }]}>✓ {p}</Text>
                    </View>
                  ))}
                  {roleplayEval.missingPhrases.map((p) => (
                    <View
                      key={`x-${p}`}
                      style={[
                        styles.tokenChip,
                        { backgroundColor: colors.amberBg, borderColor: colors.amber },
                      ]}
                    >
                      <Text style={[styles.tokenText, { color: colors.amber }]}>+ {p}</Text>
                    </View>
                  ))}
                </View>

                <Text style={[styles.feedbackText, { color: colors.inkSoft }]}>
                  {roleplayEval.feedbackTh}
                </Text>

                {/* Sample Answer */}
                <View style={[styles.sampleBox, { backgroundColor: colors.primarySoft }]}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.partnerLabel, { color: colors.primary }]}>
                      ตัวอย่างคำตอบธรรมชาติ:
                    </Text>
                    <Pressable
                      onPress={() => speakEnglish(currentTurn.sampleAnswerEn, ttsRate)}
                      style={styles.textLinkBtn}
                    >
                      <Ionicons name="volume-high-outline" size={16} color={colors.primary} />
                      <Text style={[styles.textLink, { color: colors.primary }]}>ฟังเสียง</Text>
                    </Pressable>
                  </View>
                  <Text style={[styles.sampleEn, { color: colors.ink }]}>
                    {currentTurn.sampleAnswerEn}
                  </Text>
                  <Text style={[styles.subInfo, { color: colors.inkSoft }]}>
                    {currentTurn.sampleAnswerTh}
                  </Text>
                </View>

                <Pressable
                  onPress={handleRoleplayNextTurn}
                  style={[styles.micBtn, { backgroundColor: colors.green }]}
                >
                  <Text style={[styles.micBtnText, { color: colors.onDark }]}>
                    {turnIndex + 1 >= activeScenario.turns.length
                      ? "สรุปผลบทสนทนานี้"
                      : "ไปตาถัดไป"}
                  </Text>
                  <Ionicons name="arrow-forward" size={20} color={colors.onDark} />
                </Pressable>
              </View>
            )}
          </ScrollView>
        ) : null
      ) : null}

      {/* ================= SUB-MODE 3: FREE TALK AI (OPTIONAL BYOK) ================= */}
      {subMode === "freetalk" ? (
        !hasGeminiKey ? (
          <View style={styles.centerDoneWrap}>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <View style={[styles.byokIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="key-outline" size={28} color={colors.primary} />
              </View>
              <Text style={[styles.scenarioTitle, { color: colors.ink }]}>
                คุยอิสระ AI (โหมดเสริม BYOK)
              </Text>
              <Text style={[styles.feedbackText, { color: colors.inkSoft }]}>
                โหมดนี้ใช้ Gemini API Key ส่วนตัวของคุณเอง (ขอฟรีได้ที่ Google AI Studio) โดยคีย์จะเก็บไว้เฉพาะในเครื่องนี้เท่านั้น ไม่ส่งออกในไฟล์ Export/Backup
              </Text>
              <View style={[styles.focusBox, { backgroundColor: colors.greenBg }]}>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.green} />
                <Text style={[styles.focusText, { color: colors.green }]}>
                  โหมด "พูดตาม" และ "บทสนทนา" ใช้งานได้ฟรี 100% โดยไม่ต้องใส่คีย์
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  stopAllAudioActivity();
                  onOpenSettings();
                }}
                style={[styles.micBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="settings-outline" size={20} color={colors.onDark} />
                <Text style={[styles.micBtnText, { color: colors.onDark }]}>
                  ไปใส่ Gemini API Key ในหน้าตั้งค่า
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            {/* Topic Selector Strip */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.topicStrip}
              style={{ flexGrow: 0 }}
            >
              {FREE_TALK_TOPICS.map((topic) => {
                const active = selectedTopic.id === topic.id;
                return (
                  <Pressable
                    key={topic.id}
                    onPress={() => selectFreeTalkTopic(topic)}
                    style={[
                      styles.topicChip,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.line,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.topicChipText,
                        { color: active ? colors.onDark : colors.inkSoft },
                      ]}
                    >
                      {topic.titleTh}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Chat Messages */}
            <ScrollView
              contentContainerStyle={styles.chatContent}
              showsVerticalScrollIndicator={false}
            >
              {chatHistory.map((turn, idx) => {
                const isUser = turn.role === "user";
                return (
                  <View
                    key={`ft-${idx}`}
                    style={[
                      styles.bubble,
                      isUser
                        ? [styles.userBubble, { backgroundColor: colors.primary }]
                        : [
                            styles.aiBubble,
                            { backgroundColor: colors.card, borderColor: colors.line },
                          ],
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleEn,
                        { color: isUser ? colors.onDark : colors.ink },
                      ]}
                    >
                      {turn.textEn}
                    </Text>
                    {!isUser && turn.textTh ? (
                      <Text style={[styles.bubbleTh, { color: colors.muted }]}>
                        {turn.textTh}
                      </Text>
                    ) : null}

                    {!isUser && (turn.recastEn || turn.tipTh) ? (
                      <View
                        style={[
                          styles.coachPill,
                          { backgroundColor: colors.greenBg, borderColor: colors.green },
                        ]}
                      >
                        {turn.recastEn ? (
                          <Text style={[styles.coachPillEn, { color: colors.green }]}>
                            พูดให้ธรรมชาติขึ้น: {turn.recastEn}
                          </Text>
                        ) : null}
                        {turn.tipTh ? (
                          <Text style={[styles.coachPillTh, { color: colors.inkSoft }]}>
                            {turn.tipTh}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}

                    {!isUser ? (
                      <Pressable
                        onPress={() => speakEnglish(turn.textEn, ttsRate)}
                        style={styles.bubbleAudioBtn}
                      >
                        <Ionicons name="volume-high-outline" size={15} color={colors.primary} />
                        <Text style={[styles.textLink, { color: colors.primary }]}>ฟังเสียง</Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}

              {freeTalkBusy ? (
                <View style={[styles.aiBubble, styles.bubble, { backgroundColor: colors.card, borderColor: colors.line }]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : null}

              {freeTalkError ? (
                <View style={[styles.focusBox, { backgroundColor: colors.redBg }]}>
                  <Text style={[styles.focusText, { color: colors.red }]}>{freeTalkError}</Text>
                </View>
              ) : null}
            </ScrollView>

            {/* Bottom Composer */}
            <View
              style={[
                styles.composerBar,
                {
                  backgroundColor: colors.card,
                  borderTopColor: colors.line,
                  paddingBottom: Math.max(insets.bottom, 12),
                },
              ]}
            >
              <Pressable
                onPress={() => {
                  void handleFreeTalkMic();
                }}
                disabled={listeningMic || freeTalkBusy}
                style={[
                  styles.composerMicBtn,
                  { backgroundColor: listeningMic ? colors.red : colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="mic"
                  size={21}
                  color={listeningMic ? colors.onDark : colors.primary}
                />
              </Pressable>

              <TextInput
                value={freeTalkInput}
                onChangeText={setFreeTalkInput}
                placeholder="พิมพ์หรือกดไมค์พูดภาษาอังกฤษ..."
                placeholderTextColor={colors.muted}
                style={[
                  styles.textInput,
                  {
                    flex: 1,
                    backgroundColor: colors.cardSoft,
                    borderColor: colors.line,
                    color: colors.ink,
                  },
                ]}
              />

              <Pressable
                onPress={() => {
                  void sendFreeTalkUtterance(freeTalkInput);
                }}
                disabled={freeTalkBusy || !freeTalkInput.trim()}
                style={[
                  styles.sendIconBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: freeTalkBusy || !freeTalkInput.trim() ? 0.5 : 1,
                  },
                ]}
              >
                <Ionicons name="send" size={18} color={colors.onDark} />
              </Pressable>
            </View>
          </View>
        )
      ) : null}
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
    segBar: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
    },
    segBtn: {
      flex: 1,
      minHeight: 42,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    segText: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    scrollContent: {
      padding: 16,
      gap: 14,
    },
    card: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    rowBetween: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    pill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    pillText: {
      fontSize: 12,
      fontWeight: "800",
    },
    counterText: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    sentenceEn: {
      fontSize: 19,
      lineHeight: 28,
      fontWeight: "800",
    },
    meaningTh: {
      fontSize: 14.5,
      lineHeight: 22,
      fontWeight: "400",
    },
    focusBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderRadius: 12,
      padding: 12,
    },
    focusText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 20,
      fontWeight: "600",
    },
    audioCompareRow: {
      flexDirection: "row",
      gap: 8,
    },
    outlineBtn: {
      flex: 1,
      minHeight: 46,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 10,
    },
    outlineBtnText: {
      fontSize: 13,
      fontWeight: "800",
    },
    playbackChip: {
      minHeight: 44,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 12,
    },
    playbackChipText: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    micBtn: {
      minHeight: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 16,
    },
    micBtnText: {
      fontSize: 16,
      fontWeight: "800",
    },
    altLinksRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 4,
    },
    textLinkBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      minHeight: 34,
    },
    textLink: {
      fontSize: 13,
      fontWeight: "700",
    },
    textInput: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 12,
      fontSize: 14.5,
      fontWeight: "400",
    },
    smallBtn: {
      minHeight: 46,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    smallBtnText: {
      fontSize: 14,
      fontWeight: "800",
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "800",
    },
    scorePill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    scorePillText: {
      fontSize: 13,
      fontWeight: "800",
    },
    transcriptLine: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "600",
    },
    tokenWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    tokenChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      borderWidth: 1,
    },
    tokenText: {
      fontSize: 13.5,
      fontWeight: "700",
    },
    feedbackText: {
      fontSize: 14,
      lineHeight: 21,
      fontWeight: "600",
    },
    navRow: {
      flexDirection: "row",
      gap: 10,
    },
    navBtn: {
      flex: 1,
      minHeight: 50,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    navBtnText: {
      fontSize: 14,
      fontWeight: "700",
    },
    subInfo: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "400",
    },
    scenarioTitle: {
      fontSize: 16.5,
      fontWeight: "800",
      lineHeight: 23,
    },
    partnerLabel: {
      fontSize: 12.5,
      fontWeight: "800",
    },
    inlineInputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sendIconBtn: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    sampleBox: {
      borderRadius: 14,
      padding: 12,
      gap: 6,
    },
    sampleEn: {
      fontSize: 14.5,
      lineHeight: 21,
      fontWeight: "700",
    },
    centerDoneWrap: {
      flex: 1,
      justifyContent: "center",
      padding: 18,
    },
    bigAvgScore: {
      fontSize: 28,
      fontWeight: "800",
    },
    byokIcon: {
      width: 56,
      height: 56,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    topicStrip: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 8,
    },
    topicChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
    },
    topicChipText: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    chatContent: {
      padding: 14,
      paddingBottom: 24,
      gap: 10,
    },
    bubble: {
      maxWidth: "90%",
      borderRadius: 16,
      padding: 13,
      gap: 6,
    },
    userBubble: {
      alignSelf: "flex-end",
    },
    aiBubble: {
      alignSelf: "flex-start",
      borderWidth: 1,
    },
    bubbleEn: {
      fontSize: 15,
      lineHeight: 22,
      fontWeight: "700",
    },
    bubbleTh: {
      fontSize: 13,
      lineHeight: 19,
      fontWeight: "400",
    },
    coachPill: {
      borderRadius: 12,
      borderWidth: 1,
      padding: 10,
      gap: 4,
      marginTop: 2,
    },
    coachPillEn: {
      fontSize: 13,
      lineHeight: 19,
      fontWeight: "800",
    },
    coachPillTh: {
      fontSize: 12.5,
      lineHeight: 18,
      fontWeight: "600",
    },
    bubbleAudioBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      alignSelf: "flex-start",
      marginTop: 2,
    },
    composerBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingTop: 10,
      borderTopWidth: 1,
    },
    composerMicBtn: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
