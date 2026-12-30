import { NativeModules, PermissionsAndroid, Platform } from "react-native";

export interface SpeechRecognitionResult {
  transcript: string;
  alternatives: string[];
}

interface EnglishNativeModuleShape {
  copyToClipboard?: (text: string) => Promise<boolean>;
  isSpeechAvailable?: () => Promise<boolean>;
  startInAppListening?: (locale: string) => Promise<SpeechRecognitionResult>;
  stopInAppListening?: () => void;
  recognizeWithDialog?: (locale: string, prompt: string) => Promise<SpeechRecognitionResult>;
}

const nativeModule = NativeModules.EnglishNative as EnglishNativeModuleShape | undefined;

function normalizeSpeechResult(raw: unknown): SpeechRecognitionResult {
  if (!raw || typeof raw !== "object") {
    return { transcript: "", alternatives: [] };
  }
  const record = raw as { transcript?: unknown; alternatives?: unknown };
  const alternatives = Array.isArray(record.alternatives)
    ? record.alternatives
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : [];
  const transcript =
    typeof record.transcript === "string" && record.transcript.trim().length > 0
      ? record.transcript.trim()
      : (alternatives[0] ?? "");
  return { transcript, alternatives };
}

async function ensureAndroidAudioPermission(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  try {
    const alreadyGranted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );
    if (alreadyGranted) return true;
    const status = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
      title: "ขออนุญาตใช้ไมโครโฟน",
      message: "แอปต้องใช้ไมโครโฟนเพื่อฝึกพูดและตรวจคำตอบภาษาอังกฤษ",
      buttonPositive: "อนุญาต",
      buttonNegative: "ยกเลิก",
    });
    return status === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (nativeModule?.copyToClipboard) {
    try {
      return Boolean(await nativeModule.copyToClipboard(text));
    } catch {
      return false;
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function isNativeSpeechAvailable(): Promise<boolean> {
  if (!nativeModule?.isSpeechAvailable) return false;
  try {
    return Boolean(await nativeModule.isSpeechAvailable());
  } catch {
    return false;
  }
}

export async function startInAppSpeechRecognition(
  locale = "en-US",
): Promise<SpeechRecognitionResult> {
  if (!nativeModule?.startInAppListening) {
    throw new Error("Native in-app speech recognition is unavailable on this platform.");
  }
  const granted = await ensureAndroidAudioPermission();
  if (!granted) {
    throw new Error("Microphone permission was not granted.");
  }
  const raw = await nativeModule.startInAppListening(locale);
  return normalizeSpeechResult(raw);
}

export function stopInAppSpeechRecognition(): void {
  if (!nativeModule?.stopInAppListening) return;
  try {
    nativeModule.stopInAppListening();
  } catch {
    // Ignore stop errors if native recognizer is inactive
  }
}

export async function recognizeSpeechWithDialog(
  locale = "en-US",
  promptTh = "พูดคำตอบเป็นภาษาอังกฤษ",
): Promise<SpeechRecognitionResult> {
  if (!nativeModule?.recognizeWithDialog) {
    throw new Error("Native speech recognition dialog is unavailable on this platform.");
  }
  const raw = await nativeModule.recognizeWithDialog(locale, promptTh);
  return normalizeSpeechResult(raw);
}
