import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  computeStreakDays,
  daysUntilExam,
  getDueErrorEntries,
  getDueVocabWords,
  todayIsoLocal,
} from "../domain";
import type { MergedContent } from "../sync/contentPackSync";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { AppState, DailyTaskItem } from "../types";

export interface TodayTabProps {
  colors: AppColors;
  state: AppState;
  content: MergedContent;
  syncing: boolean;
  syncBannerText: string | null;
  onSyncNow: () => void;
  onStartDiagnostic: () => void;
  onStartPart5: () => void;
  onStartReading: () => void;
  onStartListening: () => void;
  onOpenErrorQueue: () => void;
  onOpenVocab: () => void;
  onOpenSpeaking: () => void;
  onOpenSettings: () => void;
}

function formatThaiTimestamp(iso: string | null): string {
  if (!iso) return "ข้อมูลในเครื่อง";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear() + 543;
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${day}/${month}/${year} ${hh}:${mm}`;
  } catch {
    return iso.slice(0, 10);
  }
}

function getGreetingTh(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "สวัสดีตอนเช้า";
  if (hour < 17) return "สวัสดีตอนบ่าย";
  return "สวัสดีตอนเย็น";
}

export function TodayTab({
  colors,
  state,
  content,
  syncing,
  syncBannerText,
  onSyncNow,
  onStartDiagnostic,
  onStartPart5,
  onStartReading,
  onStartListening,
  onOpenErrorQueue,
  onOpenVocab,
  onOpenSpeaking,
  onOpenSettings,
}: TodayTabProps) {
  const [rulesExpanded, setRulesExpanded] = useState(false);

  const todayIso = todayIsoLocal();
  const dueErrors = useMemo(
    () => getDueErrorEntries(state.errorLog, todayIso),
    [state.errorLog, todayIso],
  );
  const dueVocab = useMemo(
    () => getDueVocabWords(state.vocabularyState, todayIso),
    [state.vocabularyState, todayIso],
  );
  const streakDays = useMemo(
    () => computeStreakDays(state.sessions, todayIso),
    [state.sessions, todayIso],
  );
  const examDaysLeft = useMemo(
    () => daysUntilExam(state.settings.examDate, todayIso),
    [state.settings.examDate, todayIso],
  );

  const launchTaskType = (taskType: string) => {
    switch (taskType) {
      case "diagnostic":
        onStartDiagnostic();
        return;
      case "error_review":
        onOpenErrorQueue();
        return;
      case "part5":
        onStartPart5();
        return;
      case "reading":
        onStartReading();
        return;
      case "listening":
        onStartListening();
        return;
      case "vocab":
        onOpenVocab();
        return;
      case "speaking":
        onOpenSpeaking();
        return;
      default:
        onStartPart5();
    }
  };

  // Hero Priority:
  // 1) Due Day 3/7/14 errors
  // 2) Diagnostic if never completed
  // 3) Due vocab OR first daily task from content pack
  const heroAction = useMemo(() => {
    if (dueErrors.length > 0) {
      return {
        eyebrow: "กฎเหล็กข้อ 3 · ปิดจุดผิดก่อนทำโจทย์ใหม่",
        title: `ทวนจุดผิดครบกำหนด ${dueErrors.length} ข้อ`,
        subtitle: "ทำซ้ำแบบจับเวลาและสลับช้อยส์ หากไม่เดาและอธิบายได้จะเลื่อนรอบ Day 3 → 7 → 14",
        ctaLabel: "เริ่มทวนจุดผิดเลย",
        icon: "refresh-circle-outline" as const,
        accent: colors.amber,
        onPress: onOpenErrorQueue,
      };
    }
    if (state.diagnostic === null) {
      return {
        eyebrow: "ก้าวแรกที่สำคัญที่สุด",
        title: "ทำชุดวัดระดับ Diagnostic 25 ข้อ",
        subtitle: "จับเวลาจริง 20 นาที + ตรวจ 1:1 เพื่อรู้จุดอ่อนและส่งผลให้ Muse วางแผน",
        ctaLabel: "เริ่มทำ Diagnostic",
        icon: "speedometer-outline" as const,
        accent: colors.primary,
        onPress: onStartDiagnostic,
      };
    }
    if (dueVocab.length > 0) {
      return {
        eyebrow: "คิวคำศัพท์ถึงรอบวันนี้",
        title: `ทบทวนคำศัพท์ครบกำหนด ${dueVocab.length} คำ`,
        subtitle: "พลิกการ์ดฟังเสียงอ่านและฝึกพูดประโยคตัวอย่างให้จำแม่นขึ้นจริง",
        ctaLabel: "เปิดคิวคำศัพท์",
        icon: "book-outline" as const,
        accent: colors.primary,
        onPress: onOpenVocab,
      };
    }
    const nextTask: DailyTaskItem | undefined =
      content.dailyTasks.find((t) => t.type !== "diagnostic" && t.type !== "error_review") ??
      content.dailyTasks[0];
    if (nextTask) {
      return {
        eyebrow: `แผนฝึกวันนี้ · ทำ ${nextTask.minutes} นาที + ตรวจ ${nextTask.reviewMinutes} นาที`,
        title: nextTask.title,
        subtitle: "เน้นคุณภาพการตรวจ 1:1 ทุกครั้งหลังจบจับเวลา",
        ctaLabel: "เริ่มฝึกบล็อกนี้",
        icon: "play-circle-outline" as const,
        accent: colors.primary,
        onPress: () => launchTaskType(nextTask.type),
      };
    }
    return {
      eyebrow: "ฝึกประจำวัน",
      title: "บล็อกจับเวลา Part 5 (10 ข้อ)",
      subtitle: "จับเวลา 7 นาที พร้อมตรวจละเอียด 1:1",
      ctaLabel: "เริ่มฝึก Part 5",
      icon: "flash-outline" as const,
      accent: colors.primary,
      onPress: onStartPart5,
    };
  }, [
    dueErrors.length,
    state.diagnostic,
    dueVocab.length,
    content.dailyTasks,
    colors.amber,
    colors.primary,
    onOpenErrorQueue,
    onStartDiagnostic,
    onOpenVocab,
    onStartPart5,
  ]);

  // Estimate current week in roadmap from first session date or week 1
  const currentWeekItem = useMemo(() => {
    if (content.weeklyPlan.length === 0) return null;
    if (state.sessions.length === 0) return content.weeklyPlan[0];
    const sorted = [...state.sessions].sort((a, b) => a.date.localeCompare(b.date));
    const firstDate = sorted[0]?.date;
    if (!firstDate) return content.weeklyPlan[0];
    const daysElapsed = Math.max(0, -(daysUntilExam(firstDate, todayIso) ?? 0));
    const weekNumber = Math.min(content.weeklyPlan.length, Math.floor(daysElapsed / 7) + 1);
    return (
      content.weeklyPlan.find((w) => w.week === weekNumber) ??
      content.weeklyPlan[Math.min(weekNumber - 1, content.weeklyPlan.length - 1)]
    );
  }, [content.weeklyPlan, state.sessions, todayIso]);

  const examBadgeText =
    examDaysLeft === null
      ? "ยังไม่ตั้งวันสอบ"
      : examDaysLeft > 0
        ? `เหลือ ${examDaysLeft} วัน`
        : examDaysLeft === 0
          ? "วันสอบวันนี้!"
          : `เลยวันสอบ ${Math.abs(examDaysLeft)} วัน`;

  const totalDueToday = dueErrors.length + dueVocab.length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Greeting & Compact Pills */}
      <View style={styles.headerBlock}>
        <Text style={[styles.greeting, { color: colors.ink }]}>{getGreetingTh()}</Text>
        <View style={styles.pillsRow}>
          <Pressable
            onPress={onOpenSettings}
            style={[styles.pill, { backgroundColor: colors.card, borderColor: colors.line }]}
          >
            <Ionicons name="flag-outline" size={14} color={colors.primary} />
            <Text style={[styles.pillText, { color: colors.ink }]}>
              {state.settings.targetScore
                ? `เป้า ${state.settings.targetScore}`
                : "ตั้งเป้าหมาย"}
            </Text>
          </Pressable>

          <Pressable
            onPress={onOpenSettings}
            style={[styles.pill, { backgroundColor: colors.card, borderColor: colors.line }]}
          >
            <Ionicons name="calendar-outline" size={14} color={colors.inkSoft} />
            <Text style={[styles.pillText, { color: colors.inkSoft }]}>{examBadgeText}</Text>
          </Pressable>

          <View
            style={[
              styles.pill,
              {
                backgroundColor: streakDays > 0 ? colors.greenBg : colors.card,
                borderColor: streakDays > 0 ? colors.green : colors.line,
              },
            ]}
          >
            <Ionicons
              name="flame-outline"
              size={14}
              color={streakDays > 0 ? colors.green : colors.muted}
            />
            <Text
              style={[
                styles.pillText,
                { color: streakDays > 0 ? colors.green : colors.muted },
              ]}
            >
              {streakDays} วันติด
            </Text>
          </View>
        </View>
      </View>

      {/* Hero Action Card — Single Dominant Primary CTA */}
      <View
        style={[
          styles.heroCard,
          { backgroundColor: colors.deep, borderColor: colors.deep },
        ]}
      >
        <Text style={[styles.heroEyebrow, { color: colors.onDarkSoft }]}>
          งานสำคัญตอนนี้ · {heroAction.eyebrow}
        </Text>
        <Text style={[styles.heroTitle, { color: colors.onDark }]}>{heroAction.title}</Text>
        <Text style={[styles.heroSub, { color: colors.onDarkSoft }]}>
          {heroAction.subtitle}
        </Text>

        <Pressable
          onPress={heroAction.onPress}
          style={({ pressed }) => [
            styles.heroBtn,
            {
              backgroundColor:
                dueErrors.length > 0 ? colors.amber : colors.primary,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
        >
          <Ionicons name={heroAction.icon} size={22} color={colors.onDark} />
          <Text style={[styles.heroBtnText, { color: colors.onDark }]}>
            {heroAction.ctaLabel}
          </Text>
        </Pressable>
      </View>

      {/* 3 Compact Stat Cards */}
      <View style={styles.statsRow}>
        <Pressable
          onPress={dueErrors.length > 0 ? onOpenErrorQueue : onOpenVocab}
          style={({ pressed }) => [
            styles.statCard,
            {
              backgroundColor: colors.card,
              borderColor: totalDueToday > 0 ? colors.amber : colors.line,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.statValue,
              { color: totalDueToday > 0 ? colors.amber : colors.ink },
            ]}
          >
            {totalDueToday}
          </Text>
          <Text style={[styles.statLabel, { color: colors.muted }]}>คิวทวนวันนี้</Text>
          <Text style={[styles.statHint, { color: colors.inkSoft }]}>
            ผิด {dueErrors.length} · ศัพท์ {dueVocab.length}
          </Text>
        </Pressable>

        <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.statValue, { color: colors.green }]}>{streakDays}</Text>
          <Text style={[styles.statLabel, { color: colors.muted }]}>สตรีค (วัน)</Text>
          <Text style={[styles.statHint, { color: colors.inkSoft }]}>
            รวม {state.sessions.length} รอบ
          </Text>
        </View>

        <Pressable
          onPress={onOpenSettings}
          style={({ pressed }) => [
            styles.statCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.line,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.statValue, { color: colors.ink }]}>
            {state.settings.dailyMinutes ? `${state.settings.dailyMinutes}` : "—"}
          </Text>
          <Text style={[styles.statLabel, { color: colors.muted }]}>เวลาฝึก/วัน</Text>
          <Text style={[styles.statHint, { color: colors.inkSoft }]}>
            {state.settings.dailyMinutes ? "นาที/วัน" : "แตะเพื่อตั้ง"}
          </Text>
        </Pressable>
      </View>

      {/* Muse Coach Card */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <View style={styles.cardHeadRow}>
          <View style={styles.cardTitleGroup}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>ข้อความจากโค้ช Muse</Text>
              <Text style={[styles.cardMeta, { color: colors.muted }]}>
                แพ็ก v{content.packVersion} · {formatThaiTimestamp(content.updatedAt)}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onSyncNow}
            disabled={syncing}
            style={({ pressed }) => [
              styles.syncChip,
              {
                backgroundColor: colors.cardSoft,
                borderColor: colors.line,
                opacity: syncing ? 0.65 : pressed ? 0.78 : 1,
              },
            ]}
          >
            {syncing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="sync-outline" size={15} color={colors.primary} />
            )}
            <Text style={[styles.syncChipText, { color: colors.primary }]}>ซิงก์</Text>
          </Pressable>
        </View>

        <Text style={[styles.coachBody, { color: colors.inkSoft }]}>
          {content.coachMessage}
        </Text>

        {syncBannerText ? (
          <View style={[styles.statusBar, { backgroundColor: colors.cardSoft }]}>
            <Ionicons name="information-circle-outline" size={15} color={colors.inkSoft} />
            <Text style={[styles.statusText, { color: colors.inkSoft }]}>{syncBannerText}</Text>
          </View>
        ) : null}
      </View>

      {/* Current Week Plan */}
      {currentWeekItem ? (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={styles.weekHeader}>
            <View style={[styles.weekBadge, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.weekBadgeText, { color: colors.primary }]}>
                สัปดาห์ที่ {currentWeekItem.week}
              </Text>
            </View>
            <Text style={[styles.cardTitle, { color: colors.ink, flex: 1 }]}>
              {currentWeekItem.focus}
            </Text>
          </View>

          <View style={styles.taskList}>
            {currentWeekItem.tasks.map((task, idx) => (
              <View key={`wk-${currentWeekItem.week}-${idx}`} style={styles.taskRow}>
                <View style={[styles.bulletDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.taskText, { color: colors.inkSoft }]}>{task}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Collapsible 3 Iron Rules */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <Pressable
          onPress={() => setRulesExpanded((prev) => !prev)}
          style={styles.collapseHeader}
        >
          <View style={styles.cardTitleGroup}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.green} />
            <Text style={[styles.cardTitle, { color: colors.ink }]}>กฎเหล็ก 3 ข้อ (ทำให้เก่งขึ้นจริง)</Text>
          </View>
          <Ionicons
            name={rulesExpanded ? "chevron-up" : "chevron-down"}
            size={20}
            color={colors.muted}
          />
        </Pressable>

        {rulesExpanded ? (
          <View style={styles.rulesList}>
            {content.ironRules.map((rule, idx) => (
              <View
                key={`rule-${idx}`}
                style={[styles.ruleRow, { backgroundColor: colors.cardSoft }]}
              >
                <View style={[styles.ruleNum, { backgroundColor: colors.greenBg }]}>
                  <Text style={[styles.ruleNumText, { color: colors.green }]}>{idx + 1}</Text>
                </View>
                <Text style={[styles.ruleText, { color: colors.inkSoft }]}>{rule}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.collapsedHint, { color: colors.muted }]}>
            แตะเพื่อดูสรุปกฎ 1:1 · จับเวลาจริง · ทวน Day 3/7/14
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create(
  withThaiFonts({
    content: {
      padding: 16,
      paddingBottom: 32,
      gap: 14,
    },
    headerBlock: {
      gap: 10,
    },
    greeting: {
      fontSize: 24,
      fontWeight: "800",
    },
    pillsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
    },
    pillText: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    heroCard: {
      borderRadius: 22,
      borderWidth: 1,
      padding: 18,
      gap: 10,
    },
    heroEyebrow: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    heroTitle: {
      fontSize: 20,
      fontWeight: "800",
      lineHeight: 28,
    },
    heroSub: {
      fontSize: 13.5,
      fontWeight: "400",
      lineHeight: 20,
    },
    heroBtn: {
      marginTop: 6,
      minHeight: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 16,
    },
    heroBtnText: {
      fontSize: 16.5,
      fontWeight: "800",
    },
    statsRow: {
      flexDirection: "row",
      gap: 10,
    },
    statCard: {
      flex: 1,
      borderRadius: 16,
      borderWidth: 1,
      paddingVertical: 14,
      paddingHorizontal: 10,
      alignItems: "center",
      gap: 2,
    },
    statValue: {
      fontSize: 22,
      fontWeight: "800",
    },
    statLabel: {
      fontSize: 12,
      fontWeight: "700",
    },
    statHint: {
      fontSize: 11,
      fontWeight: "600",
      marginTop: 2,
    },
    card: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    cardHeadRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    cardTitleGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
    },
    iconCircle: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    cardTitle: {
      fontSize: 15.5,
      fontWeight: "800",
    },
    cardMeta: {
      fontSize: 12,
      fontWeight: "600",
      marginTop: 1,
    },
    syncChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 12,
      minHeight: 36,
      borderRadius: 999,
      borderWidth: 1,
    },
    syncChipText: {
      fontSize: 13,
      fontWeight: "800",
    },
    coachBody: {
      fontSize: 14.5,
      lineHeight: 23,
      fontWeight: "400",
    },
    statusBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    statusText: {
      fontSize: 12.5,
      fontWeight: "600",
      flex: 1,
    },
    weekHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    weekBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    weekBadgeText: {
      fontSize: 12,
      fontWeight: "800",
    },
    taskList: {
      gap: 8,
    },
    taskRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    bulletDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      marginTop: 8,
    },
    taskText: {
      flex: 1,
      fontSize: 14,
      lineHeight: 21,
      fontWeight: "400",
    },
    collapseHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 32,
    },
    collapsedHint: {
      fontSize: 13,
      fontWeight: "600",
    },
    rulesList: {
      gap: 8,
    },
    ruleRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      borderRadius: 12,
      padding: 12,
    },
    ruleNum: {
      width: 24,
      height: 24,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    ruleNumText: {
      fontSize: 13,
      fontWeight: "800",
    },
    ruleText: {
      flex: 1,
      fontSize: 14,
      lineHeight: 21,
      fontWeight: "600",
    },
  }),
);
