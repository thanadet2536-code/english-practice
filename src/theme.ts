import type { ImageStyle, TextStyle, ViewStyle } from "react-native";

export interface AppColors {
  bg: string;
  card: string;
  cardSoft: string;
  line: string;
  ink: string;
  inkSoft: string;
  muted: string;
  deep: string;
  primary: string;
  primarySoft: string;
  green: string;
  greenBg: string;
  amber: string;
  amberBg: string;
  red: string;
  redBg: string;
  onDark: string;
  onDarkSoft: string;
  overlay: string;
  track: string;
}

export const LIGHT_COLORS: AppColors = {
  bg: "#F7F9FC",
  card: "#FFFFFF",
  cardSoft: "#EEF2F7",
  line: "#DCE3EE",
  ink: "#0F172A",
  inkSoft: "#334155",
  muted: "#64748B",
  deep: "#0F2942",
  primary: "#1D4ED8",
  primarySoft: "#EFF6FF",
  green: "#059669",
  greenBg: "#ECFDF5",
  amber: "#D97706",
  amberBg: "#FFFBEB",
  red: "#DC2626",
  redBg: "#FEF2F2",
  onDark: "#FFFFFF",
  onDarkSoft: "#CBD5E1",
  overlay: "rgba(15,23,42,0.56)",
  track: "#E2E8F0",
};

export const DARK_COLORS: AppColors = {
  bg: "#0B1220",
  card: "#131E32",
  cardSoft: "#1B2A44",
  line: "#283B5B",
  ink: "#F1F5F9",
  inkSoft: "#CBD5E1",
  muted: "#94A3B8",
  deep: "#142E52",
  primary: "#60A5FA",
  primarySoft: "#172A4D",
  green: "#34D399",
  greenBg: "#0D2B22",
  amber: "#FBBF24",
  amberBg: "#33250B",
  red: "#F87171",
  redBg: "#361519",
  onDark: "#FFFFFF",
  onDarkSoft: "#CBD5E1",
  overlay: "rgba(2,6,23,0.75)",
  track: "#24344D",
};

export const THAI_FONT_MAP = {
  "400": "NotoSansThai_400Regular",
  "500": "NotoSansThai_400Regular",
  "600": "NotoSansThai_600SemiBold",
  "700": "NotoSansThai_700Bold",
  "800": "NotoSansThai_800ExtraBold",
} as const;

export type ThaiFontWeight = keyof typeof THAI_FONT_MAP;

/**
 * Apply Noto Sans Thai static weight fontFamily once loaded.
 * Falls back cleanly to system fontWeight before expo-font finishes loading.
 */
export function thaiFont(
  weight: ThaiFontWeight,
  loaded: boolean,
): Pick<TextStyle, "fontFamily" | "fontWeight"> {
  if (!loaded) return { fontWeight: weight };
  return { fontFamily: THAI_FONT_MAP[weight] };
}

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * Maps fontWeight / fontSize text styles across a StyleSheet definition to
 * static Noto Sans Thai fontFamily faces (omitting fontWeight on Android so
 * bundled TTF weights render crisply without faux-bold synthesis).
 */
export function withThaiFonts<T extends NamedStyles>(styles: T, loaded = true): T {
  if (!loaded) return styles;
  const out = {} as Record<string, ViewStyle | TextStyle | ImageStyle>;
  for (const [key, raw] of Object.entries(styles)) {
    const st = raw as TextStyle;
    const fw = st.fontWeight ? String(st.fontWeight) : undefined;
    if (fw && fw in THAI_FONT_MAP) {
      const { fontWeight: _omit, ...rest } = st;
      out[key] = { ...rest, fontFamily: THAI_FONT_MAP[fw as ThaiFontWeight] };
    } else if (st.fontSize !== undefined && !st.fontFamily) {
      out[key] = { ...st, fontFamily: THAI_FONT_MAP["400"] };
    } else {
      out[key] = raw;
    }
  }
  return out as T;
}
