import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatMmSs } from "../domain/timer";
import type { AppColors } from "../theme";
import { withThaiFonts } from "../theme";

export interface TimerHeaderProps {
  colors: AppColors;
  title: string;
  progressText?: string;
  seconds: number;
  mode?: "countdown" | "elapsed";
  guessed?: boolean;
  onToggleGuess?: () => void;
  onClose?: () => void;
  rightSlot?: React.ReactNode;
}

export function TimerHeader({
  colors,
  title,
  progressText,
  seconds,
  mode = "countdown",
  guessed,
  onToggleGuess,
  onClose,
  rightSlot,
}: TimerHeaderProps) {
  const insets = useSafeAreaInsets();

  const isCritical = mode === "countdown" && seconds < 20;
  const isWarning = mode === "countdown" && seconds >= 20 && seconds < 60;

  const timerBg = isCritical
    ? colors.redBg
    : isWarning
      ? colors.amberBg
      : mode === "elapsed"
        ? colors.greenBg
        : colors.primarySoft;

  const timerColor = isCritical
    ? colors.red
    : isWarning
      ? colors.amber
      : mode === "elapsed"
        ? colors.green
        : colors.primary;

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: Math.max(insets.top, 10) + 6,
          backgroundColor: colors.card,
          borderBottomColor: colors.line,
        },
      ]}
    >
      <View style={styles.row}>
        {onClose ? (
          <Pressable
            onPress={onClose}
            accessibilityLabel="ปิดหน้านี้"
            style={({ pressed }) => [
              styles.closeBtn,
              { backgroundColor: colors.cardSoft, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="close" size={22} color={colors.ink} />
          </Pressable>
        ) : null}

        <View style={styles.titleCol}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.ink }]}>
            {title}
          </Text>
          {progressText ? (
            <Text style={[styles.progress, { color: colors.muted }]}>{progressText}</Text>
          ) : null}
        </View>

        {onToggleGuess ? (
          <Pressable
            onPress={onToggleGuess}
            style={({ pressed }) => [
              styles.guessChip,
              {
                backgroundColor: guessed ? colors.amberBg : colors.cardSoft,
                borderColor: guessed ? colors.amber : colors.line,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Ionicons
              name={guessed ? "flag" : "flag-outline"}
              size={15}
              color={guessed ? colors.amber : colors.muted}
            />
            <Text
              style={[
                styles.guessText,
                { color: guessed ? colors.amber : colors.inkSoft },
              ]}
            >
              {guessed ? "เดา" : "เดา?"}
            </Text>
          </Pressable>
        ) : null}

        {rightSlot}

        <View style={[styles.timerPill, { backgroundColor: timerBg, borderColor: timerColor }]}>
          <Ionicons
            name={mode === "countdown" ? "timer-outline" : "time-outline"}
            size={15}
            color={timerColor}
          />
          <Text style={[styles.timerText, { color: timerColor }]}>{formatMmSs(seconds)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create(
  withThaiFonts({
    wrap: {
      paddingHorizontal: 14,
      paddingBottom: 12,
      borderBottomWidth: 1,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    closeBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    titleCol: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      fontSize: 15.5,
      fontWeight: "800",
    },
    progress: {
      fontSize: 12.5,
      fontWeight: "700",
      marginTop: 1,
    },
    guessChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      minHeight: 36,
      borderRadius: 999,
      borderWidth: 1,
    },
    guessText: {
      fontSize: 13,
      fontWeight: "800",
    },
    timerPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 11,
      minHeight: 36,
      borderRadius: 999,
      borderWidth: 1,
    },
    timerText: {
      fontSize: 14,
      fontWeight: "800",
      fontVariant: ["tabular-nums"],
    },
  }),
);
