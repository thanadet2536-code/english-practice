import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { UpdateManager } from "./src/components/UpdateManager";
import type { UpdateManagerHandle } from "./src/components/UpdateManager";
import {
  ALL_QUESTIONS,
  CORE_VOCABULARY,
  DEFAULT_CONTENT_PACK,
  DIAGNOSTIC_QUESTIONS,
  SPEAKING_SCENARIOS,
} from "./src/data";
import {
  buildDiagnosticSummary,
  createDefaultAppState,
  createDefaultLocalSecrets,
  createErrorLogEntry,
  needsErrorLog,
  recordErrorReviewOutcome,
  recordVocabOutcome,
  summarizeAttempts,
  todayIsoLocal,
  updateSpeakingStats,
  upsertErrorLogEntries,
} from "./src/domain";
import {
  loadAppState,
  loadLocalSecrets,
  saveAppState,
  saveLocalSecrets,
} from "./src/domain/persistence";
import { ErrorQueuePlayer } from "./src/screens/ErrorQueuePlayer";
import type { ErrorQueueFinishSummary } from "./src/screens/ErrorQueuePlayer";
import { ExamPlayer } from "./src/screens/ExamPlayer";
import type { ExamFinishPayload } from "./src/screens/ExamPlayer";
import { ListeningPlayer } from "./src/screens/ListeningPlayer";
import { PracticeTab } from "./src/screens/PracticeTab";
import { ProgressTab } from "./src/screens/ProgressTab";
import { ReviewPlayer } from "./src/screens/ReviewPlayer";
import type { ReviewCompletePayload } from "./src/screens/ReviewPlayer";
import { SettingsTab } from "./src/screens/SettingsTab";
import { SpeakingPlayer } from "./src/screens/SpeakingPlayer";
import type { SpeakingCloseSummary, SpeakingSubMode } from "./src/screens/SpeakingPlayer";
import { TodayTab } from "./src/screens/TodayTab";
import { VocabPlayer } from "./src/screens/VocabPlayer";
import type { VocabCloseSummary } from "./src/screens/VocabPlayer";
import {
  DEFAULT_CONTENT_PACK_URL,
  fetchContentPack,
  mergeContentWithPack,
  shouldApplyContentPack,
} from "./src/sync/contentPackSync";
import {
  UPLINK_QUEUE_STORAGE_KEY,
  buildMuseExportPayload,
  enqueueUplinkPayload,
  flushUplinkQueue,
  isHttpsEndpointEnabled,
} from "./src/sync/museExport";
import type { UplinkQueueItem } from "./src/sync/museExport";
import { DARK_COLORS, LIGHT_COLORS, withThaiFonts } from "./src/theme";
import type {
  AppState,
  ErrorLogEntry,
  LocalSecrets,
  QuestionAttempt,
  QuestionItem,
  SessionRecord,
  UserSettings,
} from "./src/types";

type TabKey = "today" | "practice" | "progress" | "settings";

interface PendingReviewPayload {
  sessionType: "diagnostic" | "part5" | "reading" | "listening";
  titleTh: string;
  sourceSet: string;
  questions: QuestionItem[];
  attempts: QuestionAttempt[];
  startedAtIso: string;
  examSeconds: number;
}

type ActiveScreen =
  | { kind: "tabs" }
  | {
      kind: "exam";
      sessionType: "diagnostic" | "part5" | "reading";
      titleTh: string;
      sourceSet: string;
      questions: QuestionItem[];
      durationSec: number;
    }
  | {
      kind: "listening";
      titleTh: string;
      sourceSet: string;
      questions: QuestionItem[];
      durationSec: number;
    }
  | {
      kind: "review";
      payload: PendingReviewPayload;
    }
  | { kind: "errorQueue" }
  | { kind: "vocab" }
  | {
      kind: "speaking";
      initialMode?: SpeakingSubMode;
      initialSentenceEn?: string;
      initialMeaningTh?: string;
    };

function getContentPackUrl(): string {
  const extra = Constants.expoConfig?.extra as { contentPackUrl?: string } | undefined;
  return extra?.contentPackUrl?.trim() || DEFAULT_CONTENT_PACK_URL;
}

async function loadUplinkQueue(): Promise<UplinkQueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(UPLINK_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UplinkQueueItem[]) : [];
  } catch {
    return [];
  }
}

async function saveUplinkQueue(queue: UplinkQueueItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(UPLINK_QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Best-effort persistence for offline retry queue
  }
}

function selectPart5Block(allQuestions: QuestionItem[], rotationSeed: number): QuestionItem[] {
  const pool = allQuestions.filter((q) => q.part === "part5");
  if (pool.length <= 10) return pool;
  const nonDiag = pool.filter((q) => !q.isDiagnostic);
  const diag = pool.filter((q) => q.isDiagnostic);
  const ordered = [...nonDiag, ...diag];
  const offset = (rotationSeed * 3) % ordered.length;
  const rotated = [...ordered.slice(offset), ...ordered.slice(0, offset)];
  return rotated.slice(0, 10);
}

function selectReadingBlock(allQuestions: QuestionItem[], rotationSeed: number): QuestionItem[] {
  const pool = allQuestions.filter((q) => q.part === "part6" || q.part === "part7");
  if (pool.length <= 10) return pool;

  // Group by passageId so every passage stays intact with its questions
  const groups = new Map<string, QuestionItem[]>();
  for (const q of pool) {
    const key = q.passageId ?? q.id;
    const list = groups.get(key) ?? [];
    list.push(q);
    groups.set(key, list);
  }
  const groupList = Array.from(groups.values());
  const offset = rotationSeed % groupList.length;
  const rotatedGroups = [...groupList.slice(offset), ...groupList.slice(0, offset)];

  const picked: QuestionItem[] = [];
  for (const grp of rotatedGroups) {
    if (picked.length + grp.length <= 10) {
      picked.push(...grp);
    }
    if (picked.length === 10) break;
  }
  if (picked.length < 10) {
    for (const grp of rotatedGroups) {
      for (const q of grp) {
        if (!picked.some((p) => p.id === q.id)) {
          picked.push(q);
        }
        if (picked.length === 10) break;
      }
      if (picked.length === 10) break;
    }
  }
  return picked;
}

function selectListeningBlock(allQuestions: QuestionItem[], rotationSeed: number): QuestionItem[] {
  const pool = allQuestions.filter((q) => q.part === "listening");
  if (pool.length <= 8) return pool;

  const mcqs = pool.filter((q) => !q.clozeAnswer);
  const clozes = pool.filter((q) => Boolean(q.clozeAnswer));

  const mcqOffset = mcqs.length > 0 ? (rotationSeed * 2) % mcqs.length : 0;
  const clozeOffset = clozes.length > 0 ? rotationSeed % clozes.length : 0;

  const rotatedMcqs = [...mcqs.slice(mcqOffset), ...mcqs.slice(0, mcqOffset)];
  const rotatedClozes = [...clozes.slice(clozeOffset), ...clozes.slice(0, clozeOffset)];

  const picked = [...rotatedMcqs.slice(0, 5), ...rotatedClozes.slice(0, 3)];
  if (picked.length < 8) {
    for (const q of pool) {
      if (!picked.some((p) => p.id === q.id)) picked.push(q);
      if (picked.length === 8) break;
    }
  }
  return picked;
}

function MainApp() {
  const insets = useSafeAreaInsets();
  const systemScheme = useColorScheme();
  const updateRef = useRef<UpdateManagerHandle>(null);

  const [fontsLoaded, fontError] = useFonts({
    NotoSansThai_400Regular: require("./assets/fonts/NotoSansThai-Regular.ttf"),
    NotoSansThai_600SemiBold: require("./assets/fonts/NotoSansThai-SemiBold.ttf"),
    NotoSansThai_700Bold: require("./assets/fonts/NotoSansThai-Bold.ttf"),
    NotoSansThai_800ExtraBold: require("./assets/fonts/NotoSansThai-ExtraBold.ttf"),
  });

  const [hydrated, setHydrated] = useState(false);
  const [appState, setAppState] = useState<AppState>(() => createDefaultAppState());
  const [secrets, setSecrets] = useState<LocalSecrets>(() => createDefaultLocalSecrets());
  const [activeTab, setActiveTab] = useState<TabKey>("today");
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>({ kind: "tabs" });
  const [syncing, setSyncing] = useState(false);
  const [syncBannerText, setSyncBannerText] = useState<string | null>(null);

  const stateRef = useRef<AppState>(appState);
  const secretsRef = useRef<LocalSecrets>(secrets);
  const uplinkQueueRef = useRef<UplinkQueueItem[]>([]);

  stateRef.current = appState;
  secretsRef.current = secrets;

  const isDark =
    appState.settings.themeMode === "dark" ||
    (appState.settings.themeMode === "system" && systemScheme === "dark");
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const mergedContent = useMemo(
    () =>
      mergeContentWithPack(
        DEFAULT_CONTENT_PACK,
        ALL_QUESTIONS,
        CORE_VOCABULARY,
        SPEAKING_SCENARIOS,
        appState.cachedContentPack,
      ),
    [appState.cachedContentPack],
  );

  // Persist AppState on every change after initial hydration
  useEffect(() => {
    if (!hydrated) return;
    void saveAppState(appState).catch(() => {});
  }, [appState, hydrated]);

  const flushPendingUplink = useCallback(
    async (
      currentSecrets: LocalSecrets,
      enqueueState?: AppState,
    ): Promise<{ sentCount: number; error: string | null; remainingCount: number }> => {
      let queue = [...uplinkQueueRef.current];
      if (enqueueState && isHttpsEndpointEnabled(currentSecrets.syncEndpointUrl)) {
        const payload = buildMuseExportPayload(enqueueState, new Date().toISOString());
        queue = enqueueUplinkPayload(queue, payload);
        uplinkQueueRef.current = queue;
        await saveUplinkQueue(queue);
      }

      if (!isHttpsEndpointEnabled(currentSecrets.syncEndpointUrl) || queue.length === 0) {
        return { sentCount: 0, error: null, remainingCount: queue.length };
      }

      const result = await flushUplinkQueue(queue, currentSecrets);
      uplinkQueueRef.current = result.remaining;
      await saveUplinkQueue(result.remaining);

      setAppState((prev) => ({
        ...prev,
        syncStatus: {
          ...prev.syncStatus,
          pendingUplinkQueueCount: result.remaining.length,
          lastUplinkSyncAt: result.lastSyncedAt ?? prev.syncStatus.lastUplinkSyncAt,
          lastUplinkError: result.lastError,
        },
      }));

      return {
        sentCount: result.sentCount,
        error: result.lastError,
        remainingCount: result.remaining.length,
      };
    },
    [],
  );

  const syncContentAndFlush = useCallback(
    async (manual: boolean) => {
      if (syncing) return;
      setSyncing(true);
      try {
        const res = await fetchContentPack(getContentPackUrl());
        const nowIso = new Date().toISOString();
        let contentMessage = "";

        if (res.ok) {
          const currentVer = stateRef.current.syncStatus.cachedPackVersion;
          if (shouldApplyContentPack(currentVer, res.pack.packVersion, { force: manual })) {
            setAppState((prev) => ({
              ...prev,
              cachedContentPack: res.pack,
              syncStatus: {
                ...prev.syncStatus,
                cachedPackVersion: res.pack.packVersion,
                lastContentSyncAt: nowIso,
              },
            }));
            contentMessage = `อัปเดตแผน Muse v${res.pack.packVersion} เรียบร้อย`;
          } else {
            setAppState((prev) => ({
              ...prev,
              syncStatus: {
                ...prev.syncStatus,
                lastContentSyncAt: nowIso,
              },
            }));
            contentMessage = `แผนฝึกเป็นเวอร์ชันล่าสุดแล้ว (v${Math.max(1, currentVer)})`;
          }
        } else if (manual) {
          contentMessage = res.error;
        }

        const uplinkRes = await flushPendingUplink(secretsRef.current);

        if (manual) {
          const uplinkNote =
            uplinkRes.sentCount > 0
              ? ` · ส่งผลขึ้น Endpoint แล้ว ${uplinkRes.sentCount} รายการ`
              : uplinkRes.error
                ? ` · ซิงก์ผลไม่สำเร็จ (${uplinkRes.error})`
                : "";
          setSyncBannerText(`${contentMessage}${uplinkNote}`);
        }
      } finally {
        setSyncing(false);
      }
    },
    [flushPendingUplink, syncing],
  );

  // Hydrate AppState, LocalSecrets, and offline uplink queue on mount -> then silent sync
  useEffect(() => {
    let active = true;
    void (async () => {
      const [loadedState, loadedSecrets, loadedQueue] = await Promise.all([
        loadAppState(),
        loadLocalSecrets(),
        loadUplinkQueue(),
      ]);
      if (!active) return;
      uplinkQueueRef.current = loadedQueue;
      const syncedState: AppState = {
        ...loadedState,
        syncStatus: {
          ...loadedState.syncStatus,
          pendingUplinkQueueCount: loadedQueue.length,
        },
      };
      stateRef.current = syncedState;
      secretsRef.current = loadedSecrets;
      setAppState(syncedState);
      setSecrets(loadedSecrets);
      setHydrated(true);

      // Silent background downlink sync + uplink flush
      const res = await fetchContentPack(getContentPackUrl());
      if (!active) return;
      if (
        res.ok &&
        shouldApplyContentPack(syncedState.syncStatus.cachedPackVersion, res.pack.packVersion)
      ) {
        const nowIso = new Date().toISOString();
        setAppState((prev) => ({
          ...prev,
          cachedContentPack: res.pack,
          syncStatus: {
            ...prev.syncStatus,
            cachedPackVersion: res.pack.packVersion,
            lastContentSyncAt: nowIso,
          },
        }));
      }
      if (loadedQueue.length > 0 && isHttpsEndpointEnabled(loadedSecrets.syncEndpointUrl)) {
        await flushPendingUplink(loadedSecrets);
      }
    })();

    return () => {
      active = false;
    };
  }, [flushPendingUplink]);

  // --- Launchers ---
  const startDiagnostic = useCallback(() => {
    setActiveScreen({
      kind: "exam",
      sessionType: "diagnostic",
      titleTh: "ชุดวัดระดับ Diagnostic",
      sourceSet: "diagnostic-v1",
      questions: DIAGNOSTIC_QUESTIONS,
      durationSec: 20 * 60,
    });
  }, []);

  const startPart5 = useCallback(() => {
    const selected = selectPart5Block(mergedContent.questions, stateRef.current.sessions.length);
    setActiveScreen({
      kind: "exam",
      sessionType: "part5",
      titleTh: "บล็อกจับเวลา Part 5",
      sourceSet: `part5-${todayIsoLocal()}`,
      questions: selected,
      durationSec: 7 * 60,
    });
  }, [mergedContent.questions]);

  const startReading = useCallback(() => {
    const selected = selectReadingBlock(mergedContent.questions, stateRef.current.sessions.length);
    setActiveScreen({
      kind: "exam",
      sessionType: "reading",
      titleTh: "บล็อกจับเวลา Reading (Part 6 & 7)",
      sourceSet: `reading-${todayIsoLocal()}`,
      questions: selected,
      durationSec: 9 * 60,
    });
  }, [mergedContent.questions]);

  const startListening = useCallback(() => {
    const selected = selectListeningBlock(
      mergedContent.questions,
      stateRef.current.sessions.length,
    );
    setActiveScreen({
      kind: "listening",
      titleTh: "ฝึกฟัง TTS จับเวลา",
      sourceSet: `listening-${todayIsoLocal()}`,
      questions: selected,
      durationSec: 6 * 60,
    });
  }, [mergedContent.questions]);

  const openErrorQueue = useCallback(() => {
    setActiveScreen({ kind: "errorQueue" });
  }, []);

  const openVocab = useCallback(() => {
    setActiveScreen({ kind: "vocab" });
  }, []);

  const openSpeaking = useCallback(
    (opts?: {
      initialMode?: SpeakingSubMode;
      initialSentenceEn?: string;
      initialMeaningTh?: string;
    }) => {
      setActiveScreen({
        kind: "speaking",
        initialMode: opts?.initialMode ?? "shadowing",
        initialSentenceEn: opts?.initialSentenceEn,
        initialMeaningTh: opts?.initialMeaningTh,
      });
    },
    [],
  );

  // --- Player Completion Handlers ---
  const handleExamOrListeningFinish = useCallback(
    (
      meta: {
        sessionType: "diagnostic" | "part5" | "reading" | "listening";
        titleTh: string;
        sourceSet: string;
        questions: QuestionItem[];
      },
      finishData: ExamFinishPayload,
    ) => {
      setActiveScreen({
        kind: "review",
        payload: {
          ...meta,
          attempts: finishData.attempts,
          startedAtIso: finishData.startedAtIso,
          examSeconds: finishData.examSeconds,
        },
      });
    },
    [],
  );

  const handleReviewComplete = useCallback(
    (pending: PendingReviewPayload, reviewResult: ReviewCompletePayload) => {
      const todayIso = todayIsoLocal();
      const finishedAtIso = new Date().toISOString();
      const sessionId = `sess-${Date.now()}`;
      const summary = summarizeAttempts(reviewResult.finalAttempts);

      const newSession: SessionRecord = {
        id: sessionId,
        date: todayIso,
        startedAt: pending.startedAtIso,
        finishedAt: finishedAtIso,
        type: pending.sessionType,
        titleTh: pending.titleTh,
        examSeconds: pending.examSeconds,
        reviewSeconds: reviewResult.reviewSeconds,
        reviewRatioMet: reviewResult.reviewRatioMet,
        correctCount: summary.correctCount,
        totalCount: summary.totalCount,
        scorePercent: summary.scorePercent,
        guessedCount: summary.guessedCount,
        partBreakdown: summary.partBreakdown,
        hardestPart: summary.hardestPart,
      };

      const questionById = new Map<string, QuestionItem>();
      for (const q of pending.questions) {
        questionById.set(q.id, q);
      }

      const incomingErrors: ErrorLogEntry[] = [];
      for (const attempt of reviewResult.finalAttempts) {
        if (!needsErrorLog(attempt)) continue;
        const q = questionById.get(attempt.questionId);
        if (!q) continue;
        incomingErrors.push(
          createErrorLogEntry({
            id: `err-${Date.now()}-${q.id}`,
            question: q,
            attempt,
            createdDate: todayIso,
            sourceSet: pending.sourceSet,
            reason: attempt.reason,
            eliminationStrategyTh: attempt.eliminationNoteTh,
          }),
        );
      }

      const prevState = stateRef.current;
      const nextErrorLog = upsertErrorLogEntries(prevState.errorLog, incomingErrors);
      const nextDiagnostic =
        pending.sessionType === "diagnostic"
          ? buildDiagnosticSummary(
              sessionId,
              finishedAtIso,
              reviewResult.finalAttempts,
              pending.examSeconds,
              reviewResult.reviewSeconds,
            )
          : prevState.diagnostic;

      const nextState: AppState = {
        ...prevState,
        diagnostic: nextDiagnostic,
        sessions: [newSession, ...prevState.sessions],
        errorLog: nextErrorLog,
      };

      setAppState(nextState);
      void flushPendingUplink(secretsRef.current, nextState);

      if (reviewResult.jumpToShadowSentence) {
        setActiveScreen({
          kind: "speaking",
          initialMode: "shadowing",
          initialSentenceEn: reviewResult.jumpToShadowSentence,
          initialMeaningTh: reviewResult.jumpToShadowMeaning,
        });
      } else {
        setActiveTab("progress");
        setActiveScreen({ kind: "tabs" });
      }
    },
    [flushPendingUplink],
  );

  const handleRecordErrorOutcome = useCallback(
    (entry: ErrorLogEntry, passedWithoutGuess: boolean, reviewDateIso: string) => {
      const updated = recordErrorReviewOutcome(entry, passedWithoutGuess, reviewDateIso);
      setAppState((prev) => ({
        ...prev,
        errorLog: prev.errorLog.map((e) => (e.id === entry.id ? updated : e)),
      }));
    },
    [],
  );

  const handleErrorQueueFinish = useCallback(
    (summary: ErrorQueueFinishSummary) => {
      if (summary.reviewedCount > 0) {
        const todayIso = todayIsoLocal();
        const session: SessionRecord = {
          id: `sess-err-${Date.now()}`,
          date: todayIso,
          startedAt: summary.startedAtIso,
          finishedAt: new Date().toISOString(),
          type: "error_review",
          titleTh: "ทวนจุดผิด Day 3/7/14",
          examSeconds: Math.max(1, summary.totalSeconds),
          reviewSeconds: Math.max(1, summary.totalSeconds),
          reviewRatioMet: true,
          correctCount: summary.passedCount,
          totalCount: summary.reviewedCount,
          scorePercent: Math.round((summary.passedCount / summary.reviewedCount) * 100),
          guessedCount: 0,
        };
        const nextState: AppState = {
          ...stateRef.current,
          sessions: [session, ...stateRef.current.sessions],
        };
        setAppState(nextState);
        void flushPendingUplink(secretsRef.current, nextState);
      }
      setActiveScreen({ kind: "tabs" });
    },
    [flushPendingUplink],
  );

  const handleGradeVocab = useCallback((word: string, remembered: boolean) => {
    const todayIso = todayIsoLocal();
    const nowIso = new Date().toISOString();
    setAppState((prev) => {
      const key = word.trim().toLowerCase();
      const idx = prev.vocabularyState.findIndex(
        (v) => v.word.trim().toLowerCase() === key,
      );
      const updated = recordVocabOutcome(
        idx >= 0 ? prev.vocabularyState[idx] : undefined,
        word,
        remembered,
        todayIso,
        nowIso,
      );
      const nextList =
        idx >= 0
          ? prev.vocabularyState.map((v, i) => (i === idx ? updated : v))
          : [...prev.vocabularyState, updated];
      return {
        ...prev,
        vocabularyState: nextList,
      };
    });
  }, []);

  const handleVocabClose = useCallback(
    (summary: VocabCloseSummary) => {
      if (summary.reviewedCount > 0) {
        const session: SessionRecord = {
          id: `sess-vocab-${Date.now()}`,
          date: todayIsoLocal(),
          startedAt: summary.startedAtIso,
          finishedAt: new Date().toISOString(),
          type: "vocab",
          titleTh: "ทบทวนคำศัพท์แกน TOEIC",
          examSeconds: Math.max(1, summary.totalSeconds),
          reviewSeconds: Math.max(1, summary.totalSeconds),
          reviewRatioMet: true,
          correctCount: summary.rememberedCount,
          totalCount: summary.reviewedCount,
          scorePercent: Math.round((summary.rememberedCount / summary.reviewedCount) * 100),
          guessedCount: 0,
        };
        const nextState: AppState = {
          ...stateRef.current,
          sessions: [session, ...stateRef.current.sessions],
        };
        setAppState(nextState);
        void flushPendingUplink(secretsRef.current, nextState);
      }
      setActiveScreen({ kind: "tabs" });
    },
    [flushPendingUplink],
  );

  const handleRecordSpeakingResult = useCallback(
    (accuracyPercent: number, missingWords: string[]) => {
      const nowIso = new Date().toISOString();
      setAppState((prev) => ({
        ...prev,
        speakingStats: updateSpeakingStats(
          prev.speakingStats,
          accuracyPercent,
          missingWords,
          nowIso,
        ),
      }));
    },
    [],
  );

  const handleSpeakingClose = useCallback(
    (summary: SpeakingCloseSummary) => {
      if (summary.practicedCount > 0) {
        const session: SessionRecord = {
          id: `sess-spk-${Date.now()}`,
          date: todayIsoLocal(),
          startedAt: summary.startedAtIso,
          finishedAt: new Date().toISOString(),
          type: "speaking",
          titleTh: "ฝึกพูดโต้ตอบ (Speaking)",
          examSeconds: Math.max(1, summary.totalSeconds),
          reviewSeconds: Math.max(1, summary.totalSeconds),
          reviewRatioMet: true,
          correctCount: Math.round((summary.avgAccuracy / 100) * summary.practicedCount),
          totalCount: summary.practicedCount,
          scorePercent: summary.avgAccuracy,
          guessedCount: 0,
        };
        const nextState: AppState = {
          ...stateRef.current,
          sessions: [session, ...stateRef.current.sessions],
        };
        setAppState(nextState);
        void flushPendingUplink(secretsRef.current, nextState);
      }
      setActiveScreen({ kind: "tabs" });
    },
    [flushPendingUplink],
  );

  // --- Settings Handlers ---
  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setAppState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const handleSaveSecrets = useCallback(async (next: LocalSecrets) => {
    secretsRef.current = next;
    setSecrets(next);
    await saveLocalSecrets(next);
  }, []);

  const handleManualFlushUplink = useCallback(async () => {
    if (!isHttpsEndpointEnabled(secretsRef.current.syncEndpointUrl)) {
      Alert.alert(
        "ยังไม่ได้ตั้งค่า Endpoint",
        "กรุณากรอก HTTPS Endpoint URL และกดบันทึก Endpoint ก่อนซิงก์ข้อมูลขึ้นเซิร์ฟเวอร์",
      );
      return;
    }
    setSyncing(true);
    try {
      const res = await flushPendingUplink(secretsRef.current, stateRef.current);
      if (res.error) {
        Alert.alert("ส่งข้อมูลไม่สำเร็จ", res.error);
      } else {
        Alert.alert(
          "ซิงก์ข้อมูลสำเร็จ",
          `ส่งสรุปผลขึ้น Endpoint เรียบร้อยแล้ว (${res.sentCount} รายการ)`,
        );
      }
    } finally {
      setSyncing(false);
    }
  }, [flushPendingUplink]);

  const handleRestoreBackup = useCallback((restoredState: AppState) => {
    setAppState({
      ...restoredState,
      syncStatus: {
        ...restoredState.syncStatus,
        pendingUplinkQueueCount: uplinkQueueRef.current.length,
      },
    });
  }, []);

  if ((!fontsLoaded && !fontError) || !hydrated) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.bg }]}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.splashText, { color: colors.inkSoft }]}>
          กำลังเตรียม English Practice…
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Fullscreen Players (hide bottom tab bar completely) */}
      {activeScreen.kind === "exam" ? (
        <ExamPlayer
          colors={colors}
          titleTh={activeScreen.titleTh}
          questions={activeScreen.questions}
          durationSec={activeScreen.durationSec}
          onFinish={(res) =>
            handleExamOrListeningFinish(
              {
                sessionType: activeScreen.sessionType,
                titleTh: activeScreen.titleTh,
                sourceSet: activeScreen.sourceSet,
                questions: activeScreen.questions,
              },
              res,
            )
          }
          onCancel={() => setActiveScreen({ kind: "tabs" })}
        />
      ) : activeScreen.kind === "listening" ? (
        <ListeningPlayer
          colors={colors}
          titleTh={activeScreen.titleTh}
          questions={activeScreen.questions}
          durationSec={activeScreen.durationSec}
          defaultTtsRate={appState.settings.ttsRate}
          onFinish={(res) =>
            handleExamOrListeningFinish(
              {
                sessionType: "listening",
                titleTh: activeScreen.titleTh,
                sourceSet: activeScreen.sourceSet,
                questions: activeScreen.questions,
              },
              res,
            )
          }
          onCancel={() => setActiveScreen({ kind: "tabs" })}
        />
      ) : activeScreen.kind === "review" ? (
        <ReviewPlayer
          colors={colors}
          titleTh={activeScreen.payload.titleTh}
          questions={activeScreen.payload.questions}
          attempts={activeScreen.payload.attempts}
          examSeconds={activeScreen.payload.examSeconds}
          ttsRate={appState.settings.ttsRate}
          onComplete={(res) => handleReviewComplete(activeScreen.payload, res)}
        />
      ) : activeScreen.kind === "errorQueue" ? (
        <ErrorQueuePlayer
          colors={colors}
          errorLog={appState.errorLog}
          questions={mergedContent.questions}
          ttsRate={appState.settings.ttsRate}
          onRecordOutcome={handleRecordErrorOutcome}
          onFinish={handleErrorQueueFinish}
        />
      ) : activeScreen.kind === "vocab" ? (
        <VocabPlayer
          colors={colors}
          vocabulary={mergedContent.vocabulary}
          vocabularyState={appState.vocabularyState}
          ttsRate={appState.settings.ttsRate}
          onGradeWord={handleGradeVocab}
          onPracticeSentence={(sentenceEn, meaningTh) =>
            openSpeaking({
              initialMode: "shadowing",
              initialSentenceEn: sentenceEn,
              initialMeaningTh: meaningTh,
            })
          }
          onClose={handleVocabClose}
        />
      ) : activeScreen.kind === "speaking" ? (
        <SpeakingPlayer
          colors={colors}
          scenarios={mergedContent.speakingScenarios}
          ttsRate={appState.settings.ttsRate}
          geminiApiKey={secrets.geminiApiKey}
          initialMode={activeScreen.initialMode}
          initialSentenceEn={activeScreen.initialSentenceEn}
          initialMeaningTh={activeScreen.initialMeaningTh}
          onRecordResult={handleRecordSpeakingResult}
          onOpenSettings={() => {
            setActiveScreen({ kind: "tabs" });
            setActiveTab("settings");
          }}
          onClose={handleSpeakingClose}
        />
      ) : (
        /* Main 4-Tab Shell */
        <View style={{ flex: 1, paddingTop: insets.top }}>
          <View style={{ flex: 1 }}>
            {activeTab === "today" ? (
              <TodayTab
                colors={colors}
                state={appState}
                content={mergedContent}
                syncing={syncing}
                syncBannerText={syncBannerText}
                onSyncNow={() => {
                  void syncContentAndFlush(true);
                }}
                onStartDiagnostic={startDiagnostic}
                onStartPart5={startPart5}
                onStartReading={startReading}
                onStartListening={startListening}
                onOpenErrorQueue={openErrorQueue}
                onOpenVocab={openVocab}
                onOpenSpeaking={() => openSpeaking()}
                onOpenSettings={() => setActiveTab("settings")}
              />
            ) : activeTab === "practice" ? (
              <PracticeTab
                colors={colors}
                state={appState}
                content={mergedContent}
                onStartDiagnostic={startDiagnostic}
                onStartPart5={startPart5}
                onStartReading={startReading}
                onStartListening={startListening}
                onOpenVocab={openVocab}
                onOpenSpeaking={() => openSpeaking()}
                onOpenErrorQueue={openErrorQueue}
              />
            ) : activeTab === "progress" ? (
              <ProgressTab
                colors={colors}
                state={appState}
                content={mergedContent}
                onOpenErrorQueue={openErrorQueue}
              />
            ) : (
              <SettingsTab
                colors={colors}
                state={appState}
                secrets={secrets}
                syncing={syncing}
                onUpdateSettings={handleUpdateSettings}
                onSaveSecrets={handleSaveSecrets}
                onSyncContentPack={() => syncContentAndFlush(true)}
                onFlushUplinkNow={handleManualFlushUplink}
                onRestoreBackup={handleRestoreBackup}
                onCheckUpdate={() => updateRef.current?.checkManually()}
              />
            )}
          </View>

          {/* Clean 4-Tab Bottom Bar */}
          <View
            style={[
              styles.tabBar,
              {
                backgroundColor: colors.card,
                borderTopColor: colors.line,
                paddingBottom: Math.max(insets.bottom, 8),
              },
            ]}
          >
            {(
              [
                {
                  key: "today",
                  label: "วันนี้",
                  icon: "sunny-outline",
                  activeIcon: "sunny",
                },
                {
                  key: "practice",
                  label: "ฝึก",
                  icon: "book-outline",
                  activeIcon: "book",
                },
                {
                  key: "progress",
                  label: "จุดผิด & สถิติ",
                  icon: "stats-chart-outline",
                  activeIcon: "stats-chart",
                },
                {
                  key: "settings",
                  label: "ตั้งค่า",
                  icon: "settings-outline",
                  activeIcon: "settings",
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={styles.tabItem}
                >
                  <Ionicons
                    name={active ? tab.activeIcon : tab.icon}
                    size={22}
                    color={active ? colors.primary : colors.muted}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.tabLabel,
                      {
                        color: active ? colors.primary : colors.muted,
                        fontWeight: active ? "800" : "600",
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <UpdateManager ref={updateRef} colors={colors} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create(
  withThaiFonts({
    splash: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },
    splashText: {
      fontSize: 15,
      fontWeight: "700",
    },
    tabBar: {
      flexDirection: "row",
      borderTopWidth: 1,
      paddingTop: 8,
      paddingHorizontal: 6,
    },
    tabItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 48,
      gap: 3,
    },
    tabLabel: {
      fontSize: 11.5,
    },
  }),
);
