import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { findQuestionById } from "../data";
import {
  ERROR_REASON_LABELS,
  PART_LABELS,
  formatMmSs,
  getDueErrorEntries,
  todayIsoLocal,
} from "../domain";
import { copyToClipboard } from "../native/englishNative";
import type { MergedContent } from "../sync/contentPackSync";
import {
  buildMuseExportPayload,
  buildMuseThaiSummary,
  buildShareBundleText,
} from "../sync/museExport";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { AppState, ErrorLogEntry, ErrorReason } from "../types";

export interface ProgressTabProps {
  colors: AppColors;
  state: AppState;
  content: MergedContent;
  onOpenErrorQueue: () => void;
}

const ALL_REASONS: ErrorReason[] = ["vocab", "grammar", "time", "careless"];

function stageLabelTh(entry: ErrorLogEntry): string {
  if (entry.closed || entry.stage === "closed") return "ปิดจุดผิดแล้ว";
  if (entry.stage === "day3") return "รอบ Day 3";
  if (entry.stage === "day7") return "รอบ Day 7";
  return "รอบ Day 14";
}

export function ProgressTab({
  colors,
  state,
  content,
  onOpenErrorQueue,
}: ProgressTabProps) {
  const insets = useSafeAreaInsets();
  const [errorFilter, setErrorFilter] = useState<"open" | "closed" | "all">("open");
  const [previewOpen, setPreviewOpen] = useState(false);

  const todayIso = todayIsoLocal();
  const dueErrors = useMemo(
    () => getDueErrorEntries(state.errorLog, todayIso),
    [state.errorLog, todayIso],
  );

  const openErrors = useMemo(
    () => state.errorLog.filter((e) => !e.closed),
    [state.errorLog],
  );
  const closedErrors = useMemo(
    () => state.errorLog.filter((e) => e.closed),
    [state.errorLog],
  );

  const nextUpcomingDueDate = useMemo(() => {
    const dates = openErrors
      .map((e) => e.nextDueDate)
      .filter((d): d is string => Boolean(d))
      .sort();
    return dates[0] ?? null;
  }, [openErrors]);

  const reasonCounts = useMemo(() => {
    const counts: Record<ErrorReason, number> = {
      vocab: 0,
      grammar: 0,
      time: 0,
      careless: 0,
    };
    for (const e of state.errorLog) {
      counts[e.reason] = (counts[e.reason] ?? 0) + 1;
    }
    return counts;
  }, [state.errorLog]);

  const maxReasonCount = Math.max(1, ...ALL_REASONS.map((r) => reasonCounts[r]));

  const filteredErrors = useMemo(() => {
    const list =
      errorFilter === "open"
        ? openErrors
        : errorFilter === "closed"
          ? closedErrors
          : state.errorLog;
    return [...list].sort((a, b) => b.createdDate.localeCompare(a.createdDate)).slice(0, 30);
  }, [errorFilter, openErrors, closedErrors, state.errorLog]);

  const recentSessions = useMemo(
    () =>
      [...state.sessions]
        .sort((a, b) => (b.finishedAt || b.date).localeCompare(a.finishedAt || a.date))
        .slice(0, 20),
    [state.sessions],
  );

  const buildPayloadNow = () => buildMuseExportPayload(state, new Date().toISOString());

  const handleShareMuse = async () => {
    try {
      const bundle = buildShareBundleText(buildPayloadNow());
      await Share.share({
        title: "สรุปผลฝึก English Practice ส่งให้ Muse",
        message: bundle,
      });
    } catch {
      Alert.alert("แชร์ไม่สำเร็จ", "ลองใช้ปุ่มคัดลอกสรุป + JSON แทนได้เลย");
    }
  };

  const handleCopyMuse = async () => {
    const bundle = buildShareBundleText(buildPayloadNow());
    const copied = await copyToClipboard(bundle);
    if (copied) {
      Alert.alert(
        "คัดลอกเรียบร้อย",
        "คัดลอกสรุปภาษาไทยและ JSON สำหรับ Muse แล้ว สามารถนำไปวางในแชตได้ทันที",
      );
    } else {
      Alert.alert("คัดลอกไม่สำเร็จ", "ลองเปิดดูตัวอย่างหรือกดแชร์แทน");
    }
  };

  const previewSummary = useMemo(
    () => (previewOpen ? buildMuseThaiSummary(buildPayloadNow()) : ""),
    [previewOpen, state],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: colors.ink }]}>จุดผิด & สถิติ</Text>

        {/* Export / Share to Muse Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="paper-plane-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>ส่งผลให้ Muse</Text>
              <Text style={[styles.cardSub, { color: colors.muted }]}>
                สรุปผลฝึก จุดอ่อน และข้อมูล JSON (ไม่รวมคีย์ส่วนตัว)
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              void handleShareMuse();
            }}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Ionicons name="share-social-outline" size={20} color={colors.onDark} />
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>แชร์ส่ง Muse</Text>
          </Pressable>

          <View style={styles.secondaryBtnRow}>
            <Pressable
              onPress={() => {
                void handleCopyMuse();
              }}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: colors.cardSoft,
                  borderColor: colors.line,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons name="copy-outline" size={17} color={colors.ink} />
              <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>คัดลอกสรุป + JSON</Text>
            </Pressable>

            <Pressable
              onPress={() => setPreviewOpen(true)}
              style={({ pressed }) => [
                styles.previewBtn,
                {
                  backgroundColor: colors.cardSoft,
                  borderColor: colors.line,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons name="eye-outline" size={17} color={colors.inkSoft} />
              <Text style={[styles.secondaryBtnText, { color: colors.inkSoft }]}>ดูตัวอย่าง</Text>
            </Pressable>
          </View>
        </View>

        {/* Diagnostic Baseline Card (if completed) */}
        {state.diagnostic ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>ผลวัดระดับ Diagnostic ล่าสุด</Text>
            <View style={styles.diagRow}>
              <View style={[styles.diagBox, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.diagValue, { color: colors.primary }]}>
                  ~{state.diagnostic.estimatedToeicReading}
                </Text>
                <Text style={[styles.diagLabel, { color: colors.inkSoft }]}>ประเมิน Reading</Text>
              </View>
              <View style={[styles.diagBox, { backgroundColor: colors.cardSoft }]}>
                <Text style={[styles.diagValue, { color: colors.ink }]}>
                  {state.diagnostic.part5Correct}/{state.diagnostic.part5Total}
                </Text>
                <Text style={[styles.diagLabel, { color: colors.muted }]}>Part 5</Text>
              </View>
              <View style={[styles.diagBox, { backgroundColor: colors.cardSoft }]}>
                <Text style={[styles.diagValue, { color: colors.ink }]}>
                  {state.diagnostic.readingCorrect}/{state.diagnostic.readingTotal}
                </Text>
                <Text style={[styles.diagLabel, { color: colors.muted }]}>Part 6 & 7</Text>
              </View>
            </View>
            <Text style={[styles.cardSub, { color: colors.inkSoft }]}>
              พาร์ตตึงมือ: {state.diagnostic.hardestPart} · เดาทั้งหมด {state.diagnostic.guessedCount} ข้อ
            </Text>
          </View>
        ) : null}

        {/* Day 3 / 7 / 14 Error Queue Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>คิวทวนจุดผิด Day 3 / 7 / 14</Text>
              <Text style={[styles.cardSub, { color: colors.muted }]}>
                ค้างทวน {openErrors.length} ข้อ · ปิดจุดผิดแล้ว {closedErrors.length} ข้อ
              </Text>
            </View>
            <View
              style={[
                styles.countPill,
                { backgroundColor: dueErrors.length > 0 ? colors.amberBg : colors.greenBg },
              ]}
            >
              <Text
                style={[
                  styles.countPillText,
                  { color: dueErrors.length > 0 ? colors.amber : colors.green },
                ]}
              >
                ถึงรอบวันนี้ {dueErrors.length}
              </Text>
            </View>
          </View>

          {dueErrors.length > 0 ? (
            <Pressable
              onPress={onOpenErrorQueue}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.amber, opacity: pressed ? 0.88 : 1 },
              ]}
            >
              <Ionicons name="refresh-circle-outline" size={20} color={colors.onDark} />
              <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
                เริ่มทวนจุดผิดครบกำหนด ({dueErrors.length} ข้อ)
              </Text>
            </Pressable>
          ) : (
            <View style={[styles.calmNote, { backgroundColor: colors.cardSoft }]}>
              <Ionicons name="checkmark-circle-outline" size={18} color={colors.green} />
              <Text style={[styles.calmNoteText, { color: colors.inkSoft }]}>
                {openErrors.length > 0 && nextUpcomingDueDate
                  ? `วันนี้ไม่มีข้อครบกำหนด · รอบถัดไปวันที่ ${nextUpcomingDueDate}`
                  : "ยอดเยี่ยม! ยังไม่มีจุดผิดค้างทวน"}
              </Text>
            </View>
          )}

          {/* 4-Category Root Cause Bar Breakdown */}
          <View style={styles.reasonBlock}>
            <Text style={[styles.sectionMini, { color: colors.ink }]}>สรุปสาเหตุที่ผิด/เดา</Text>
            {ALL_REASONS.map((reason) => {
              const count = reasonCounts[reason];
              const widthPct = state.errorLog.length > 0 ? Math.round((count / maxReasonCount) * 100) : 0;
              return (
                <View key={reason} style={styles.reasonRow}>
                  <Text style={[styles.reasonLabel, { color: colors.inkSoft }]}>
                    {ERROR_REASON_LABELS[reason]}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.track }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${widthPct}%`,
                          backgroundColor:
                            reason === "time"
                              ? colors.amber
                              : reason === "careless"
                                ? colors.red
                                : colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.reasonCount, { color: colors.ink }]}>{count}</Text>
                </View>
              );
            })}
          </View>

          {/* Filterable Error Log List */}
          {state.errorLog.length > 0 ? (
            <View style={styles.errorListSection}>
              <View style={styles.filterRow}>
                {(
                  [
                    { key: "open", label: `ค้างทวน (${openErrors.length})` },
                    { key: "closed", label: `ปิดแล้ว (${closedErrors.length})` },
                    { key: "all", label: `ทั้งหมด (${state.errorLog.length})` },
                  ] as const
                ).map((tab) => {
                  const active = errorFilter === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => setErrorFilter(tab.key)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? colors.primary : colors.cardSoft,
                          borderColor: active ? colors.primary : colors.line,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? colors.onDark : colors.inkSoft },
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {filteredErrors.length === 0 ? (
                <Text style={[styles.emptySmall, { color: colors.muted }]}>
                  ไม่มีรายการในหมวดนี้
                </Text>
              ) : (
                filteredErrors.map((entry) => {
                  const q = findQuestionById(entry.questionId, content.questions);
                  const isDue = !entry.closed && entry.nextDueDate !== null && entry.nextDueDate <= todayIso;
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.errorItem,
                        {
                          backgroundColor: colors.cardSoft,
                          borderColor: isDue ? colors.amber : colors.line,
                        },
                      ]}
                    >
                      <View style={styles.errorItemTop}>
                        <Text style={[styles.errorPart, { color: colors.muted }]}>
                          {PART_LABELS[entry.part] ?? entry.part}
                        </Text>
                        <View
                          style={[
                            styles.stagePill,
                            {
                              backgroundColor: entry.closed
                                ? colors.greenBg
                                : isDue
                                  ? colors.amberBg
                                  : colors.primarySoft,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.stagePillText,
                              {
                                color: entry.closed
                                  ? colors.green
                                  : isDue
                                    ? colors.amber
                                    : colors.primary,
                              },
                            ]}
                          >
                            {stageLabelTh(entry)}
                          </Text>
                        </View>
                      </View>

                      <Text numberOfLines={2} style={[styles.errorPrompt, { color: colors.ink }]}>
                        {q?.prompt ?? `ข้อ ${entry.questionId}`}
                      </Text>

                      <View style={styles.errorMetaRow}>
                        <Text style={[styles.errorMetaChip, { color: colors.inkSoft }]}>
                          สาเหตุ: {ERROR_REASON_LABELS[entry.reason]}
                        </Text>
                        {entry.wasGuessed ? (
                          <Text style={[styles.errorMetaChip, { color: colors.amber }]}>
                            • เดา
                          </Text>
                        ) : null}
                        {entry.nextDueDate && !entry.closed ? (
                          <Text style={[styles.errorMetaChip, { color: colors.muted }]}>
                            • นัดทวน {entry.nextDueDate}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ) : null}
        </View>

        {/* Session History */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>ประวัติการฝึก</Text>
          {recentSessions.length === 0 ? (
            <Text style={[styles.emptySmall, { color: colors.muted }]}>
              ยังไม่มีประวัติการฝึก เริ่มทำชุด Diagnostic หรือบล็อกฝึกเพื่อเก็บสถิติได้เลย
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              {recentSessions.map((session) => (
                <View
                  key={session.id}
                  style={[
                    styles.sessionRow,
                    { backgroundColor: colors.cardSoft, borderColor: colors.line },
                  ]}
                >
                  <View style={styles.sessionTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sessionTitle, { color: colors.ink }]}>
                        {session.titleTh || session.type}
                      </Text>
                      <Text style={[styles.sessionDate, { color: colors.muted }]}>
                        {session.date} · ได้ {session.correctCount}/{session.totalCount} (
                        {session.scorePercent}%) · เดา {session.guessedCount}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.ratioBadge,
                        {
                          backgroundColor: session.reviewRatioMet
                            ? colors.greenBg
                            : colors.amberBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.ratioBadgeText,
                          {
                            color: session.reviewRatioMet ? colors.green : colors.amber,
                          },
                        ]}
                      >
                        {session.reviewRatioMet ? "1:1 ผ่าน" : "ตรวจยังไม่ครบ 1:1"}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.sessionTiming, { color: colors.inkSoft }]}>
                    เวลาทำ {formatMmSs(session.examSeconds)} : เวลาตรวจ{" "}
                    {formatMmSs(session.reviewSeconds)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Export Preview Modal */}
      <Modal
        visible={previewOpen}
        animationType="slide"
        onRequestClose={() => setPreviewOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: colors.bg,
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          }}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.line }]}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>ตัวอย่างข้อมูลส่ง Muse</Text>
            <Pressable
              onPress={() => setPreviewOpen(false)}
              style={[styles.modalClose, { backgroundColor: colors.cardSoft }]}
            >
              <Ionicons name="close" size={20} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <Text selectable style={[styles.previewText, { color: colors.ink }]}>
                {previewSummary}
              </Text>
            </View>
            <Text style={[styles.cardSub, { color: colors.muted }]}>
              หมายเหตุ: ปุ่ม "แชร์ส่ง Muse" และ "คัดลอกสรุป + JSON" จะแนบ JSON โครงสร้างเต็มด้านล่างสรุปนี้ให้อัตโนมัติ โดยไม่รวม API Key หรือ Token ส่วนตัว
            </Text>
          </ScrollView>

          <View style={[styles.modalFooter, { borderTopColor: colors.line }]}>
            <Pressable
              onPress={() => {
                void handleCopyMuse();
              }}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="copy-outline" size={20} color={colors.onDark} />
              <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
                คัดลอกสรุป + JSON
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create(
  withThaiFonts({
    content: {
      padding: 16,
      paddingBottom: 32,
      gap: 14,
    },
    heading: {
      fontSize: 23,
      fontWeight: "800",
    },
    card: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
      gap: 12,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: "800",
    },
    cardSub: {
      fontSize: 12.5,
      fontWeight: "600",
      marginTop: 2,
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
      fontSize: 16,
      fontWeight: "800",
    },
    secondaryBtnRow: {
      flexDirection: "row",
      gap: 8,
    },
    secondaryBtn: {
      flex: 1.5,
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 10,
    },
    previewBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 10,
    },
    secondaryBtnText: {
      fontSize: 13.5,
      fontWeight: "700",
    },
    diagRow: {
      flexDirection: "row",
      gap: 8,
    },
    diagBox: {
      flex: 1,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 8,
      alignItems: "center",
    },
    diagValue: {
      fontSize: 18,
      fontWeight: "800",
    },
    diagLabel: {
      fontSize: 11.5,
      fontWeight: "700",
      marginTop: 2,
    },
    countPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    countPillText: {
      fontSize: 12.5,
      fontWeight: "800",
    },
    calmNote: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderRadius: 12,
      padding: 12,
    },
    calmNoteText: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: "600",
    },
    reasonBlock: {
      gap: 8,
      marginTop: 4,
    },
    sectionMini: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    reasonRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    reasonLabel: {
      width: 68,
      fontSize: 13,
      fontWeight: "700",
    },
    barTrack: {
      flex: 1,
      height: 10,
      borderRadius: 999,
      overflow: "hidden",
    },
    barFill: {
      height: "100%",
      borderRadius: 999,
    },
    reasonCount: {
      width: 28,
      textAlign: "right",
      fontSize: 13,
      fontWeight: "800",
    },
    errorListSection: {
      gap: 10,
      marginTop: 4,
    },
    filterRow: {
      flexDirection: "row",
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      borderWidth: 1,
    },
    filterChipText: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    errorItem: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 12,
      gap: 6,
    },
    errorItemTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    errorPart: {
      fontSize: 11.5,
      fontWeight: "700",
    },
    stagePill: {
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 999,
    },
    stagePillText: {
      fontSize: 11.5,
      fontWeight: "800",
    },
    errorPrompt: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "600",
    },
    errorMetaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    errorMetaChip: {
      fontSize: 12,
      fontWeight: "600",
    },
    emptySmall: {
      fontSize: 13.5,
      fontWeight: "600",
      lineHeight: 20,
    },
    sessionRow: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 12,
      gap: 6,
    },
    sessionTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
    },
    sessionTitle: {
      fontSize: 14.5,
      fontWeight: "800",
    },
    sessionDate: {
      fontSize: 12.5,
      fontWeight: "600",
      marginTop: 2,
    },
    ratioBadge: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    ratioBadgeText: {
      fontSize: 11.5,
      fontWeight: "800",
    },
    sessionTiming: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
    },
    modalClose: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    modalBody: {
      padding: 16,
      gap: 12,
    },
    previewText: {
      fontSize: 13.5,
      lineHeight: 21,
      fontWeight: "400",
    },
    modalFooter: {
      padding: 16,
      borderTopWidth: 1,
    },
  }),
);
