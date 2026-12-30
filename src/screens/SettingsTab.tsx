import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { speakEnglish } from "../audio/speechService";
import {
  isValidIsoDate,
  parseAndValidateBackupJson,
  serializeBackupJson,
} from "../domain";
import { copyToClipboard } from "../native/englishNative";
import { validateHttpsEndpoint } from "../sync/museExport";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { AppState, LocalSecrets, UserSettings } from "../types";
import { getInstalledVersion } from "../update/updateService";

export interface SettingsTabProps {
  colors: AppColors;
  state: AppState;
  secrets: LocalSecrets;
  syncing: boolean;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onSaveSecrets: (next: LocalSecrets) => Promise<void>;
  onSyncContentPack: () => Promise<void>;
  onFlushUplinkNow: () => Promise<void>;
  onRestoreBackup: (nextState: AppState) => void;
  onCheckUpdate: () => void;
}

const TARGET_PRESETS = [600, 700, 750, 850];
const DAILY_MINUTE_PRESETS = [30, 45, 60, 90];
const TTS_RATE_OPTIONS = [
  { label: "0.85x ช้าชัด", value: 0.85 },
  { label: "1.0x ปกติ", value: 1.0 },
  { label: "1.15x เร็ว", value: 1.15 },
];
const THEME_OPTIONS: Array<{ label: string; value: UserSettings["themeMode"] }> = [
  { label: "ตามเครื่อง", value: "system" },
  { label: "สว่าง", value: "light" },
  { label: "มืด", value: "dark" },
];

export function SettingsTab({
  colors,
  state,
  secrets,
  syncing,
  onUpdateSettings,
  onSaveSecrets,
  onSyncContentPack,
  onFlushUplinkNow,
  onRestoreBackup,
  onCheckUpdate,
}: SettingsTabProps) {
  const insets = useSafeAreaInsets();
  const installed = getInstalledVersion();

  const [targetText, setTargetText] = useState(
    state.settings.targetScore !== null ? String(state.settings.targetScore) : "",
  );
  const [examDateText, setExamDateText] = useState(state.settings.examDate ?? "");
  const [dailyMinutesText, setDailyMinutesText] = useState(
    state.settings.dailyMinutes !== null ? String(state.settings.dailyMinutes) : "",
  );

  const [showAutoSyncFields, setShowAutoSyncFields] = useState(
    secrets.syncEndpointUrl.length > 0,
  );
  const [endpointInput, setEndpointInput] = useState(secrets.syncEndpointUrl);
  const [tokenInput, setTokenInput] = useState(secrets.syncAuthToken);
  const [geminiKeyInput, setGeminiKeyInput] = useState(secrets.geminiApiKey);
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showToken, setShowToken] = useState(false);

  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreText, setRestoreText] = useState("");

  useEffect(() => {
    setTargetText(state.settings.targetScore !== null ? String(state.settings.targetScore) : "");
    setExamDateText(state.settings.examDate ?? "");
    setDailyMinutesText(
      state.settings.dailyMinutes !== null ? String(state.settings.dailyMinutes) : "",
    );
  }, [state.settings.targetScore, state.settings.examDate, state.settings.dailyMinutes]);

  useEffect(() => {
    setEndpointInput(secrets.syncEndpointUrl);
    setTokenInput(secrets.syncAuthToken);
    setGeminiKeyInput(secrets.geminiApiKey);
  }, [secrets.syncEndpointUrl, secrets.syncAuthToken, secrets.geminiApiKey]);

  const handleSaveGoals = () => {
    const trimmedTarget = targetText.trim();
    let parsedTarget: number | null = null;
    if (trimmedTarget !== "") {
      const n = Number(trimmedTarget);
      if (!Number.isFinite(n) || n < 10 || n > 990) {
        Alert.alert("เป้าหมายคะแนนไม่ถูกต้อง", "กรุณากรอกคะแนน TOEIC ระหว่าง 10 ถึง 990");
        return;
      }
      parsedTarget = Math.round(n);
    }

    const trimmedDate = examDateText.trim();
    let parsedDate: string | null = null;
    if (trimmedDate !== "") {
      if (!isValidIsoDate(trimmedDate)) {
        Alert.alert("รูปแบบวันสอบไม่ถูกต้อง", "กรุณากรอกวันสอบแบบ YYYY-MM-DD เช่น 2026-09-15");
        return;
      }
      parsedDate = trimmedDate;
    }

    const trimmedMins = dailyMinutesText.trim();
    let parsedMins: number | null = null;
    if (trimmedMins !== "") {
      const m = Number(trimmedMins);
      if (!Number.isFinite(m) || m < 5 || m > 480) {
        Alert.alert("เวลาฝึกต่อวันไม่ถูกต้อง", "กรุณากรอกจำนวนนาทีระหว่าง 5 ถึง 480");
        return;
      }
      parsedMins = Math.round(m);
    }

    onUpdateSettings({
      targetScore: parsedTarget,
      examDate: parsedDate,
      dailyMinutes: parsedMins,
    });
    Alert.alert("บันทึกเป้าหมายแล้ว", "อัปเดตเป้าหมายคะแนน วันสอบ และเวลาฝึกประจำวันเรียบร้อย");
  };

  const handleSaveAutoSync = async () => {
    const cleanUrl = endpointInput.trim();
    if (!validateHttpsEndpoint(cleanUrl)) {
      Alert.alert(
        "URL ไม่ถูกต้อง",
        "Endpoint สำหรับซิงก์อัตโนมัติต้องขึ้นต้นด้วย https:// เท่านั้น (หรือเว้นว่างเพื่อปิด)",
      );
      return;
    }
    await onSaveSecrets({
      ...secrets,
      syncEndpointUrl: cleanUrl,
      syncAuthToken: tokenInput.trim(),
    });
    Alert.alert(
      "บันทึกการตั้งค่าซิงก์แล้ว",
      cleanUrl ? "ระบบจะส่งสรุปผลอัตโนมัติหลังจบแต่ละรอบ" : "ปิดการส่งอัตโนมัติไปยัง Endpoint แล้ว",
    );
  };

  const handleSaveGeminiKey = async () => {
    await onSaveSecrets({
      ...secrets,
      geminiApiKey: geminiKeyInput.trim(),
    });
    Alert.alert(
      "บันทึก Gemini API Key แล้ว",
      "คีย์ถูกเก็บไว้เฉพาะในเครื่องนี้เท่านั้น และสามารถใช้งานโหมดคุยอิสระ AI ได้ทันที",
    );
  };

  const handleClearGeminiKey = async () => {
    setGeminiKeyInput("");
    await onSaveSecrets({
      ...secrets,
      geminiApiKey: "",
    });
    Alert.alert("ล้างคีย์เรียบร้อย", "ลบ Gemini API Key ออกจากเครื่องนี้แล้ว");
  };

  const handleBackupJson = async () => {
    const json = serializeBackupJson(state);
    try {
      await Share.share({
        title: "สำรองข้อมูล English Practice (JSON)",
        message: json,
      });
    } catch {
      const ok = await copyToClipboard(json);
      if (ok) {
        Alert.alert("คัดลอกไฟล์สำรองแล้ว", "คัดลอก JSON สำรองข้อมูลลงคลิปบอร์ดแล้ว (ไม่รวมคีย์ลับ)");
      }
    }
  };

  const handleCopyBackupJson = async () => {
    const json = serializeBackupJson(state);
    const ok = await copyToClipboard(json);
    if (ok) {
      Alert.alert("คัดลอกสำรองข้อมูลแล้ว", "คัดลอก JSON สำรองข้อมูลเรียบร้อย (ไม่รวม API Key/Token)");
    } else {
      Alert.alert("คัดลอกไม่สำเร็จ", "ลองกดปุ่มแชร์สำรองข้อมูล JSON แทน");
    }
  };

  const handleApplyRestore = () => {
    const parsed = parseAndValidateBackupJson(restoreText);
    if (!parsed.ok) {
      Alert.alert("กู้คืนข้อมูลไม่สำเร็จ", parsed.error);
      return;
    }
    Alert.alert(
      "ยืนยันการกู้คืนข้อมูล?",
      `พบประวัติการฝึก ${parsed.state.sessions.length} รอบ และจุดผิด ${parsed.state.errorLog.length} ข้อ ข้อมูลปัจจุบันจะถูกแทนที่`,
      [
        { text: "ยกเลิก", style: "cancel" },
        {
          text: "กู้คืนเลย",
          style: "destructive",
          onPress: () => {
            onRestoreBackup(parsed.state);
            setRestoreModalOpen(false);
            setRestoreText("");
            Alert.alert("กู้คืนข้อมูลเรียบร้อย", "นำเข้าประวัติการฝึกและเป้าหมายสำเร็จแล้ว");
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: colors.ink }]}>ตั้งค่า</Text>

        {/* 1. Goal & Preferences */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>เป้าหมายการฝึก</Text>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.inkSoft }]}>เป้าหมายคะแนน TOEIC</Text>
            <TextInput
              value={targetText}
              onChangeText={setTargetText}
              placeholder="เช่น 750"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              style={[
                styles.input,
                { backgroundColor: colors.cardSoft, borderColor: colors.line, color: colors.ink },
              ]}
            />
            <View style={styles.chipsRow}>
              {TARGET_PRESETS.map((score) => (
                <Pressable
                  key={score}
                  onPress={() => setTargetText(String(score))}
                  style={[
                    styles.miniChip,
                    {
                      backgroundColor:
                        targetText === String(score) ? colors.primarySoft : colors.cardSoft,
                      borderColor: targetText === String(score) ? colors.primary : colors.line,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      { color: targetText === String(score) ? colors.primary : colors.inkSoft },
                    ]}
                  >
                    {score}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.inkSoft }]}>วันสอบ (YYYY-MM-DD)</Text>
            <TextInput
              value={examDateText}
              onChangeText={setExamDateText}
              placeholder="เช่น 2026-09-15 (เว้นว่างได้)"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              style={[
                styles.input,
                { backgroundColor: colors.cardSoft, borderColor: colors.line, color: colors.ink },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.inkSoft }]}>เวลาว่างจริงต่อวัน (นาที)</Text>
            <TextInput
              value={dailyMinutesText}
              onChangeText={setDailyMinutesText}
              placeholder="เช่น 60"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              style={[
                styles.input,
                { backgroundColor: colors.cardSoft, borderColor: colors.line, color: colors.ink },
              ]}
            />
            <View style={styles.chipsRow}>
              {DAILY_MINUTE_PRESETS.map((mins) => (
                <Pressable
                  key={mins}
                  onPress={() => setDailyMinutesText(String(mins))}
                  style={[
                    styles.miniChip,
                    {
                      backgroundColor:
                        dailyMinutesText === String(mins) ? colors.primarySoft : colors.cardSoft,
                      borderColor:
                        dailyMinutesText === String(mins) ? colors.primary : colors.line,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      {
                        color:
                          dailyMinutesText === String(mins) ? colors.primary : colors.inkSoft,
                      },
                    ]}
                  >
                    {mins} นาที
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            onPress={handleSaveGoals}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>บันทึกเป้าหมาย</Text>
          </Pressable>
        </View>

        {/* 2. Audio & Appearance */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>เสียงพูดและหน้าจอ</Text>

          <View style={styles.fieldGroup}>
            <View style={styles.rowBetween}>
              <Text style={[styles.label, { color: colors.inkSoft }]}>ความเร็วเสียงพูดอังกฤษ</Text>
              <Pressable
                onPress={() =>
                  speakEnglish(
                    "Please submit your report before Friday afternoon.",
                    state.settings.ttsRate,
                  )
                }
                style={[styles.inlineLinkBtn, { backgroundColor: colors.primarySoft }]}
              >
                <Ionicons name="volume-high-outline" size={15} color={colors.primary} />
                <Text style={[styles.inlineLinkText, { color: colors.primary }]}>ทดลองฟัง</Text>
              </Pressable>
            </View>
            <View style={styles.segRow}>
              {TTS_RATE_OPTIONS.map((opt) => {
                const active = Math.abs(state.settings.ttsRate - opt.value) < 0.05;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => onUpdateSettings({ ttsRate: opt.value })}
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
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.inkSoft }]}>โหมดสี</Text>
            <View style={styles.segRow}>
              {THEME_OPTIONS.map((opt) => {
                const active = state.settings.themeMode === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => onUpdateSettings({ themeMode: opt.value })}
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
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* 3. Sync with Muse */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>ซิงก์กับ Muse</Text>
          <Text style={[styles.helperText, { color: colors.muted }]}>
            แพ็กแผนปัจจุบัน: v{Math.max(1, state.syncStatus.cachedPackVersion)} · ซิงก์ล่าสุด:{" "}
            {state.syncStatus.lastContentSyncAt
              ? state.syncStatus.lastContentSyncAt.slice(0, 16).replace("T", " ")
              : "ยังไม่ได้ซิงก์ออนไลน์"}
          </Text>

          <Pressable
            onPress={() => {
              void onSyncContentPack();
            }}
            disabled={syncing}
            style={({ pressed }) => [
              styles.outlineBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
                opacity: syncing ? 0.65 : pressed ? 0.84 : 1,
              },
            ]}
          >
            {syncing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="cloud-download-outline" size={19} color={colors.primary} />
            )}
            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
              ซิงก์แผนล่าสุดจาก R2
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowAutoSyncFields((prev) => !prev)}
            style={styles.collapseRow}
          >
            <Text style={[styles.label, { color: colors.ink }]}>
              ซิงก์ผลขึ้น Endpoint อัตโนมัติ (ทางเลือก)
            </Text>
            <Ionicons
              name={showAutoSyncFields ? "chevron-up" : "chevron-down"}
              size={18}
              color={colors.muted}
            />
          </Pressable>

          {showAutoSyncFields ? (
            <View style={{ gap: 10 }}>
              <Text style={[styles.helperText, { color: colors.muted }]}>
                ค่า URL และ Token เก็บเฉพาะในเครื่องนี้เท่านั้น จะไม่รวมในไฟล์ Export/Backup
              </Text>
              <TextInput
                value={endpointInput}
                onChangeText={setEndpointInput}
                placeholder="https://your-endpoint.example/sync"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  { backgroundColor: colors.cardSoft, borderColor: colors.line, color: colors.ink },
                ]}
              />
              <View style={styles.secretInputWrap}>
                <TextInput
                  value={tokenInput}
                  onChangeText={setTokenInput}
                  placeholder="รหัสซิงก์ (Sync Token — ถ้ามี)"
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!showToken}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      backgroundColor: colors.cardSoft,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => setShowToken((prev) => !prev)}
                  style={[styles.eyeBtn, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}
                >
                  <Ionicons
                    name={showToken ? "eye-off-outline" : "eye-outline"}
                    size={19}
                    color={colors.inkSoft}
                  />
                </Pressable>
              </View>

              <View style={styles.twoBtnRow}>
                <Pressable
                  onPress={() => {
                    void handleSaveAutoSync();
                  }}
                  style={[styles.smallSolidBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.smallSolidBtnText, { color: colors.onDark }]}>
                    บันทึก Endpoint
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    void onFlushUplinkNow();
                  }}
                  disabled={syncing}
                  style={[
                    styles.smallOutlineBtn,
                    { backgroundColor: colors.cardSoft, borderColor: colors.line },
                  ]}
                >
                  <Text style={[styles.smallOutlineBtnText, { color: colors.ink }]}>
                    ซิงก์ข้อมูลขึ้น Endpoint ตอนนี้
                  </Text>
                </Pressable>
              </View>

              <View style={[styles.infoBox, { backgroundColor: colors.cardSoft }]}>
                <Text style={[styles.helperText, { color: colors.inkSoft }]}>
                  ค้างส่งในคิว: {state.syncStatus.pendingUplinkQueueCount} รายการ
                </Text>
                <Text style={[styles.helperText, { color: colors.muted }]}>
                  ส่งล่าสุด:{" "}
                  {state.syncStatus.lastUplinkSyncAt
                    ? state.syncStatus.lastUplinkSyncAt.slice(0, 16).replace("T", " ")
                    : "ยังไม่เคยส่ง"}
                </Text>
                {state.syncStatus.lastUplinkError ? (
                  <Text style={[styles.helperText, { color: colors.red }]}>
                    ข้อผิดพลาดล่าสุด: {state.syncStatus.lastUplinkError}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>

        {/* 4. Optional BYOK Gemini API Key */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>
            AI คู่สนทนา (ทางเลือก · BYOK)
          </Text>
          <Text style={[styles.helperText, { color: colors.inkSoft }]}>
            ใช้เฉพาะโหมด "คุยอิสระ AI" ในหน้าฝึกพูด (โหมดพูดตามและบทสนทนาทำงานฟรี 100% โดยไม่ต้องใส่คีย์) คีย์นี้เก็บเฉพาะในเครื่องและส่งตรงไปยัง Google Gemini API เท่านั้น ไม่มีวันหลุดไปในไฟล์ส่งออกหรือสำรองข้อมูล
          </Text>

          <View style={styles.secretInputWrap}>
            <TextInput
              value={geminiKeyInput}
              onChangeText={setGeminiKeyInput}
              placeholder="วาง Gemini API Key จาก Google AI Studio"
              placeholderTextColor={colors.muted}
              secureTextEntry={!showGeminiKey}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: colors.cardSoft,
                  borderColor: colors.line,
                  color: colors.ink,
                },
              ]}
            />
            <Pressable
              onPress={() => setShowGeminiKey((prev) => !prev)}
              style={[styles.eyeBtn, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}
            >
              <Ionicons
                name={showGeminiKey ? "eye-off-outline" : "eye-outline"}
                size={19}
                color={colors.inkSoft}
              />
            </Pressable>
          </View>

          <View style={styles.twoBtnRow}>
            <Pressable
              onPress={() => {
                void handleSaveGeminiKey();
              }}
              style={[styles.smallSolidBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.smallSolidBtnText, { color: colors.onDark }]}>บันทึกคีย์</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleClearGeminiKey();
              }}
              style={[
                styles.smallOutlineBtn,
                { backgroundColor: colors.redBg, borderColor: colors.red },
              ]}
            >
              <Text style={[styles.smallOutlineBtnText, { color: colors.red }]}>ล้างคีย์</Text>
            </Pressable>
          </View>
        </View>

        {/* 5. JSON Backup & Restore */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>สำรอง / กู้คืนข้อมูล (JSON)</Text>
          <Text style={[styles.helperText, { color: colors.muted }]}>
            ย้ายเครื่องหรือเก็บประวัติฝึกไว้ปลอดภัย (ไม่รวม API Key และ Sync Token)
          </Text>

          <View style={styles.twoBtnRow}>
            <Pressable
              onPress={() => {
                void handleBackupJson();
              }}
              style={[
                styles.smallOutlineBtn,
                { backgroundColor: colors.cardSoft, borderColor: colors.line },
              ]}
            >
              <Ionicons name="share-outline" size={17} color={colors.ink} />
              <Text style={[styles.smallOutlineBtnText, { color: colors.ink }]}>
                สำรองข้อมูล JSON
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleCopyBackupJson();
              }}
              style={[
                styles.smallOutlineBtn,
                { backgroundColor: colors.cardSoft, borderColor: colors.line },
              ]}
            >
              <Ionicons name="copy-outline" size={17} color={colors.ink} />
              <Text style={[styles.smallOutlineBtnText, { color: colors.ink }]}>คัดลอก JSON</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setRestoreModalOpen(true)}
            style={[
              styles.outlineBtn,
              { backgroundColor: colors.cardSoft, borderColor: colors.line },
            ]}
          >
            <Ionicons name="download-outline" size={19} color={colors.ink} />
            <Text style={[styles.outlineBtnText, { color: colors.ink }]}>
              กู้คืนข้อมูลจาก JSON
            </Text>
          </Pressable>
        </View>

        {/* 6. App Version & R2 Update */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>แอปและการอัปเดต (R2)</Text>
          <Text style={[styles.helperText, { color: colors.inkSoft }]}>
            English Practice v{installed.versionName} (build {installed.versionCode})
          </Text>
          <Text style={[styles.helperText, { color: colors.muted }]}>
            แพ็กเกจ: com.thanadet.englishpractice
          </Text>

          <Pressable
            onPress={onCheckUpdate}
            style={({ pressed }) => [
              styles.outlineBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="refresh-outline" size={19} color={colors.primary} />
            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
              ตรวจการอัปเดตแอป
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Restore JSON Modal */}
      <Modal
        visible={restoreModalOpen}
        animationType="slide"
        onRequestClose={() => setRestoreModalOpen(false)}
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
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>กู้คืนข้อมูลจาก JSON</Text>
            <Pressable
              onPress={() => setRestoreModalOpen(false)}
              style={[styles.eyeBtn, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}
            >
              <Ionicons name="close" size={20} color={colors.ink} />
            </Pressable>
          </View>

          <View style={styles.modalBody}>
            <Text style={[styles.helperText, { color: colors.inkSoft }]}>
              วางข้อความ JSON ที่ได้จากการสำรองข้อมูลด้านล่าง ระบบจะตรวจสอบความถูกต้องก่อนแทนที่ข้อมูลปัจจุบัน
            </Text>
            <TextInput
              value={restoreText}
              onChangeText={setRestoreText}
              multiline
              textAlignVertical="top"
              placeholder='{"schemaVersion": 1, ...}'
              placeholderTextColor={colors.muted}
              style={[
                styles.restoreInput,
                { backgroundColor: colors.card, borderColor: colors.line, color: colors.ink },
              ]}
            />
            <Pressable
              onPress={handleApplyRestore}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
                ตรวจสอบและกู้คืนข้อมูล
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
      paddingBottom: 36,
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
    sectionTitle: {
      fontSize: 16,
      fontWeight: "800",
    },
    fieldGroup: {
      gap: 6,
    },
    rowBetween: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    label: {
      fontSize: 13.5,
      fontWeight: "700",
    },
    helperText: {
      fontSize: 12.5,
      lineHeight: 19,
      fontWeight: "400",
    },
    input: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      fontSize: 14.5,
      fontWeight: "600",
    },
    chipsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 2,
    },
    miniChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
    },
    miniChipText: {
      fontSize: 12.5,
      fontWeight: "700",
    },
    segRow: {
      flexDirection: "row",
      gap: 8,
    },
    segBtn: {
      flex: 1,
      minHeight: 44,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
    },
    segText: {
      fontSize: 13,
      fontWeight: "700",
    },
    inlineLinkBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    inlineLinkText: {
      fontSize: 12.5,
      fontWeight: "800",
    },
    primaryBtn: {
      minHeight: 56,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
    },
    primaryBtnText: {
      fontSize: 16,
      fontWeight: "800",
    },
    outlineBtn: {
      minHeight: 52,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 14,
    },
    outlineBtnText: {
      fontSize: 14.5,
      fontWeight: "800",
    },
    collapseRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 36,
      marginTop: 2,
    },
    secretInputWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    eyeBtn: {
      width: 48,
      height: 48,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    twoBtnRow: {
      flexDirection: "row",
      gap: 8,
    },
    smallSolidBtn: {
      flex: 1,
      minHeight: 46,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 10,
    },
    smallSolidBtnText: {
      fontSize: 13.5,
      fontWeight: "800",
    },
    smallOutlineBtn: {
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
    smallOutlineBtnText: {
      fontSize: 13,
      fontWeight: "700",
      textAlign: "center",
    },
    infoBox: {
      borderRadius: 12,
      padding: 12,
      gap: 4,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
    },
    modalBody: {
      flex: 1,
      padding: 16,
      gap: 12,
    },
    restoreInput: {
      flex: 1,
      borderRadius: 14,
      borderWidth: 1,
      padding: 14,
      fontSize: 13.5,
      fontWeight: "400",
    },
  }),
);
