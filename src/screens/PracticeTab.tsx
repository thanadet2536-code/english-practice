import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getDueErrorEntries, getDueVocabWords, todayIsoLocal } from "../domain";
import type { MergedContent } from "../sync/contentPackSync";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";
import type { AppState } from "../types";

export interface PracticeTabProps {
  colors: AppColors;
  state: AppState;
  content: MergedContent;
  onStartDiagnostic: () => void;
  onStartPart5: () => void;
  onStartReading: () => void;
  onStartListening: () => void;
  onOpenVocab: () => void;
  onOpenSpeaking: () => void;
  onOpenErrorQueue: () => void;
}

interface PracticeCardItem {
  key: string;
  title: string;
  badge: string;
  desc: string;
  meta: string;
  icon: keyof typeof Ionicons.glyphMap;
  highlight?: boolean;
  onPress: () => void;
}

export function PracticeTab({
  colors,
  state,
  content,
  onStartDiagnostic,
  onStartPart5,
  onStartReading,
  onStartListening,
  onOpenVocab,
  onOpenSpeaking,
  onOpenErrorQueue,
}: PracticeTabProps) {
  const todayIso = todayIsoLocal();
  const dueErrors = useMemo(
    () => getDueErrorEntries(state.errorLog, todayIso),
    [state.errorLog, todayIso],
  );
  const dueVocab = useMemo(
    () => getDueVocabWords(state.vocabularyState, todayIso),
    [state.vocabularyState, todayIso],
  );

  const cards: PracticeCardItem[] = [
    {
      key: "diagnostic",
      title: "ชุดวัดระดับ Diagnostic",
      badge: "25 ข้อ · 20 นาที + ตรวจ 1:1",
      desc: "Part 5 จำนวน 15 ข้อ + Part 6/7 จำนวน 10 ข้อ จับเวลาจริงไม่มีปุ่มหยุด เพื่อหาจุดอ่อนตั้งต้น",
      meta: state.diagnostic
        ? `ผลล่าสุด ${state.diagnostic.totalCorrect}/${state.diagnostic.totalQuestions} ข้อ (ประเมิน Reading ~${state.diagnostic.estimatedToeicReading})`
        : "แนะนำทำชุดนี้เป็นอย่างแรกก่อนเริ่มแผนฝึก",
      icon: "speedometer-outline",
      highlight: state.diagnostic === null,
      onPress: onStartDiagnostic,
    },
    {
      key: "part5",
      title: "บล็อกจับเวลา Part 5",
      badge: "10 ข้อ · 7 นาที + ตรวจ 1:1",
      desc: "ซ้อมแกรมมาร์ Word Family, Tenses, คำเชื่อม และคำศัพท์ธุรกิจให้ตัดตัวเลือกได้ไว",
      meta: "จับเวลาจริงทุกบล็อก · จบแล้วเข้าโหมดตรวจ 1:1 ทันที",
      icon: "flash-outline",
      onPress: onStartPart5,
    },
    {
      key: "reading",
      title: "บล็อกจับเวลา Reading (Part 6 & 7)",
      badge: "10 ข้อ · 9 นาที + ตรวจ 1:1",
      desc: "อ่านอีเมล ประกาศ และแชตงานแบบเชื่อมบทความ ฝึกสแกนคำสำคัญภายใต้เวลาจำกัด",
      meta: "ห้ามซ้อมแบบไม่จับเวลาตามกฎเหล็กข้อ 2",
      icon: "document-text-outline",
      onPress: onStartReading,
    },
    {
      key: "listening",
      title: "ฝึกฟัง TTS จับเวลา",
      badge: "8 ข้อ · 6 นาที + ตรวจ 1:1",
      desc: "ฟังเสียงภาษาอังกฤษ (ซ่อนสคริปต์ระหว่างทำ) ทั้งแบบเลือกคำตอบ 4 ช้อยส์ และเติมคำ Cloze",
      meta: "ปรับความเร็ว 0.85x / 1.0x / 1.15x ได้ระหว่างฟัง",
      icon: "headset-outline",
      onPress: onStartListening,
    },
    {
      key: "vocab",
      title: "บัตรคำศัพท์แกน TOEIC",
      badge: `${content.vocabulary.length} คำ · ถึงรอบทวน ${dueVocab.length} คำ`,
      desc: "การ์ดพลิกคำศัพท์พร้อมเสียงอ่าน ประโยคตัวอย่าง ทิป TOEIC และปุ่มกระโดดไปฝึกพูดทันที",
      meta: "ระบบทวนซ้ำอัตโนมัติ Day 3 / Day 7 / Day 14",
      icon: "albums-outline",
      onPress: onOpenVocab,
    },
    {
      key: "speaking",
      title: "ฝึกพูดโต้ตอบ (Hybrid Speaking)",
      badge: "Shadowing · Roleplay · คุยอิสระ AI",
      desc: "พูดตามประโยคพร้อมตรวจคำตกหล่น สวมบทสนทนาทำงาน 6+ สถานการณ์ และอัดเสียงฟังเทียบ",
      meta: `ฝึกพูดไปแล้ว ${state.speakingStats.totalPracticed} ครั้ง${
        state.speakingStats.totalPracticed > 0
          ? ` · เฉลี่ย ${state.speakingStats.avgAccuracyPercent}%`
          : ""
      }`,
      icon: "mic-outline",
      onPress: onOpenSpeaking,
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topHeader}>
        <Text style={[styles.heading, { color: colors.ink }]}>เลือกบล็อกฝึก</Text>
        <Text style={[styles.subheading, { color: colors.muted }]}>
          ทุกบล็อกจับเวลาจริงและบังคับตรวจ 1:1 เพื่อปิดจุดอ่อนอย่างแท้จริง
        </Text>
      </View>

      {dueErrors.length > 0 ? (
        <Pressable
          onPress={onOpenErrorQueue}
          style={({ pressed }) => [
            styles.dueBanner,
            {
              backgroundColor: colors.amberBg,
              borderColor: colors.amber,
              opacity: pressed ? 0.86 : 1,
            },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={22} color={colors.amber} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.dueTitle, { color: colors.ink }]}>
              มีจุดผิดครบกำหนดทวนวันนี้ {dueErrors.length} ข้อ
            </Text>
            <Text style={[styles.dueSub, { color: colors.inkSoft }]}>
              แตะเพื่อเคลียร์คิว Day 3/7/14 ก่อนเริ่มชุดใหม่
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.amber} />
        </Pressable>
      ) : null}

      <View style={styles.list}>
        {cards.map((item) => (
          <Pressable
            key={item.key}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: item.highlight ? colors.primary : colors.line,
                borderWidth: item.highlight ? 1.5 : 1,
                opacity: pressed ? 0.86 : 1,
              },
            ]}
          >
            <View style={styles.cardTop}>
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: item.highlight ? colors.primary : colors.primarySoft,
                  },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={item.highlight ? colors.onDark : colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.ink }]}>{item.title}</Text>
                <View style={[styles.badge, { backgroundColor: colors.cardSoft }]}>
                  <Text style={[styles.badgeText, { color: colors.primary }]}>{item.badge}</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </View>

            <Text style={[styles.cardDesc, { color: colors.inkSoft }]}>{item.desc}</Text>
            <Text style={[styles.cardMeta, { color: colors.muted }]}>{item.meta}</Text>
          </Pressable>
        ))}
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
    topHeader: {
      gap: 4,
    },
    heading: {
      fontSize: 23,
      fontWeight: "800",
    },
    subheading: {
      fontSize: 13.5,
      fontWeight: "600",
      lineHeight: 20,
    },
    dueBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
    },
    dueTitle: {
      fontSize: 14.5,
      fontWeight: "800",
    },
    dueSub: {
      fontSize: 12.5,
      fontWeight: "600",
      marginTop: 1,
    },
    list: {
      gap: 12,
    },
    card: {
      borderRadius: 18,
      padding: 16,
      gap: 10,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: "800",
    },
    badge: {
      alignSelf: "flex-start",
      marginTop: 4,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 8,
    },
    badgeText: {
      fontSize: 12,
      fontWeight: "700",
    },
    cardDesc: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: "400",
    },
    cardMeta: {
      fontSize: 12,
      fontWeight: "600",
    },
  }),
);
