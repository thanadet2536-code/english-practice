import { Ionicons } from "@expo/vector-icons";
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import { formatSizeTh } from "../update/updateLogic";
import type { UpdateManifest } from "../update/updateLogic";
import {
  checkForUpdate,
  downloadAndInstall,
  getInstalledVersion,
  openInstallPermissionSettings,
} from "../update/updateService";
import type { DownloadPhase, InstalledVersion } from "../update/updateService";

export interface UpdateManagerHandle {
  checkManually: () => void;
}

interface PendingUpdate {
  manifest: UpdateManifest;
  decision: "optional" | "force";
  installed: InstalledVersion;
}

export const UpdateManager = forwardRef<UpdateManagerHandle, { colors: AppColors }>(
  function UpdateManager({ colors }, ref) {
    const [pending, setPending] = useState<PendingUpdate | null>(null);
    const [phase, setPhase] = useState<DownloadPhase | null>(null);
    const [fraction, setFraction] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const busyRef = useRef(false);

    const runCheck = useCallback(async (manual: boolean) => {
      if (busyRef.current) return;
      busyRef.current = true;
      try {
        const result = await checkForUpdate({ manual });
        if (result.status === "update_available") {
          setError(null);
          setPending({
            manifest: result.manifest,
            decision: result.decision,
            installed: result.installed,
          });
        } else if (manual) {
          if (result.status === "not_configured") {
            Alert.alert(
              "ยังไม่ได้ตั้งค่าเซิร์ฟเวอร์อัปเดต",
              "แอปเวอร์ชันนี้ยังไม่ได้ใส่ที่อยู่ R2 สำหรับตรวจการอัปเดต (app.json → extra.updateManifestUrl)",
            );
          } else if (result.status === "up_to_date") {
            Alert.alert(
              "เป็นเวอร์ชันล่าสุดแล้ว",
              `English Practice ${result.installed.versionName} (build ${result.installed.versionCode})`,
            );
          } else {
            Alert.alert("ตรวจการอัปเดตไม่สำเร็จ", result.message);
          }
        }
      } finally {
        busyRef.current = false;
      }
    }, []);

    useEffect(() => {
      const timer = setTimeout(() => {
        void runCheck(false);
      }, 2500);
      return () => clearTimeout(timer);
    }, [runCheck]);

    useImperativeHandle(ref, () => ({
      checkManually: () => {
        void runCheck(true);
      },
    }));

    const startInstall = async () => {
      if (!pending || phase) return;
      setError(null);
      try {
        await downloadAndInstall(pending.manifest, (nextPhase, nextFraction) => {
          setPhase(nextPhase);
          setFraction(nextFraction);
        });
        setPhase(null);
        setPending(null);
      } catch (err) {
        setPhase(null);
        setError(err instanceof Error ? err.message : "อัปเดตไม่สำเร็จ กรุณาลองใหม่");
      }
    };

    const installed = pending?.installed ?? getInstalledVersion();
    const phaseText =
      phase === "downloading"
        ? `กำลังดาวน์โหลด… ${Math.round(fraction * 100)}%`
        : phase === "verifying"
          ? "กำลังตรวจความถูกต้องของไฟล์ (SHA-256)…"
          : phase === "installing"
            ? "กำลังเปิดตัวติดตั้ง Android…"
            : null;

    return (
      <Modal visible={pending !== null} transparent animationType="fade">
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <View style={styles.headRow}>
              <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="cloud-download-outline" size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.ink }]}>
                  {pending?.decision === "force"
                    ? "ต้องอัปเดตแอปก่อนใช้งานต่อ"
                    : "มีเวอร์ชันใหม่ของ English Practice"}
                </Text>
                <Text style={[styles.sub, { color: colors.muted }]}>
                  v{installed.versionName} → v{pending?.manifest.versionName} ·{" "}
                  {pending ? formatSizeTh(pending.manifest.sizeBytes) : ""}
                </Text>
              </View>
            </View>

            {pending?.manifest.releaseNotesTh ? (
              <View style={[styles.notes, { backgroundColor: colors.cardSoft }]}>
                <Text style={[styles.notesText, { color: colors.inkSoft }]}>
                  {pending.manifest.releaseNotesTh}
                </Text>
              </View>
            ) : null}

            {phaseText ? (
              <View style={styles.progressWrap}>
                <View style={[styles.progressTrack, { backgroundColor: colors.track }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: phase === "verifying" ? colors.green : colors.primary,
                        width: `${Math.round(fraction * 100)}%`,
                      },
                    ]}
                  />
                </View>
                <View style={styles.progressRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[styles.progressText, { color: colors.inkSoft }]}>{phaseText}</Text>
                </View>
              </View>
            ) : null}

            {error ? (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: colors.redBg, borderColor: colors.red },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.red }]}>{error}</Text>
                <Pressable
                  onPress={() => {
                    void openInstallPermissionSettings().catch(() => {});
                  }}
                  style={styles.settingsLink}
                >
                  <Ionicons name="settings-outline" size={16} color={colors.red} />
                  <Text style={[styles.settingsLinkText, { color: colors.red }]}>
                    เปิดหน้าตั้งค่าอนุญาตติดตั้งแอป
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                void startInstall();
              }}
              disabled={phase !== null}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: phase ? 0.6 : pressed ? 0.86 : 1,
                },
              ]}
            >
              <Ionicons name="download-outline" size={20} color={colors.onDark} />
              <Text style={[styles.primaryText, { color: colors.onDark }]}>
                {error ? "ลองดาวน์โหลดอีกครั้ง" : "ดาวน์โหลดและติดตั้ง"}
              </Text>
            </Pressable>

            {pending?.decision !== "force" && !phase ? (
              <Pressable
                onPress={() => setPending(null)}
                style={({ pressed }) => [styles.ghostBtn, pressed && { opacity: 0.7 }]}
              >
                <Text style={[styles.ghostText, { color: colors.inkSoft }]}>ไว้ทีหลัง</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    );
  },
);

const styles = StyleSheet.create(
  withThaiFonts({
    backdrop: { flex: 1, justifyContent: "flex-end", padding: 16 },
    sheet: { borderRadius: 24, borderWidth: 1, padding: 20, gap: 14 },
    headRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    iconBadge: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    title: { fontSize: 18, fontWeight: "800", lineHeight: 25 },
    sub: { fontSize: 13.5, fontWeight: "600", marginTop: 2 },
    notes: { borderRadius: 14, padding: 14 },
    notesText: { fontSize: 14.5, lineHeight: 22, fontWeight: "600" },
    progressWrap: { gap: 8 },
    progressTrack: { height: 10, borderRadius: 999, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 999 },
    progressRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    progressText: { fontSize: 14, fontWeight: "700" },
    errorBox: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
    errorText: { fontSize: 14, lineHeight: 21, fontWeight: "700" },
    settingsLink: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 38 },
    settingsLinkText: { fontSize: 14, fontWeight: "800", textDecorationLine: "underline" },
    primaryBtn: {
      minHeight: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    primaryText: { fontSize: 16.5, fontWeight: "800" },
    ghostBtn: { minHeight: 46, alignItems: "center", justifyContent: "center" },
    ghostText: { fontSize: 15, fontWeight: "700" },
  }),
);
