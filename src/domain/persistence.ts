import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppState, LocalSecrets } from "../types.ts";
import {
  createDefaultAppState,
  createDefaultLocalSecrets,
  parseAndValidateBackupJson,
  sanitizeLocalSecrets,
  serializeBackupJson,
} from "./storage.ts";

export const STATE_STORAGE_KEY = "englishpractice:state:v1";
export const SECRETS_STORAGE_KEY = "englishpractice:secrets:v1";

export async function loadAppState(): Promise<AppState> {
  try {
    const raw = await AsyncStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return createDefaultAppState();
    const parsed = parseAndValidateBackupJson(raw);
    return parsed.ok ? parsed.state : createDefaultAppState();
  } catch {
    return createDefaultAppState();
  }
}

export async function saveAppState(state: AppState): Promise<void> {
  const serialized = serializeBackupJson(state);
  await AsyncStorage.setItem(STATE_STORAGE_KEY, serialized);
}

export async function loadLocalSecrets(): Promise<LocalSecrets> {
  try {
    const raw = await AsyncStorage.getItem(SECRETS_STORAGE_KEY);
    if (!raw) return createDefaultLocalSecrets();
    return sanitizeLocalSecrets(JSON.parse(raw));
  } catch {
    return createDefaultLocalSecrets();
  }
}

export async function saveLocalSecrets(secrets: LocalSecrets): Promise<void> {
  const clean = sanitizeLocalSecrets(secrets);
  await AsyncStorage.setItem(SECRETS_STORAGE_KEY, JSON.stringify(clean));
}
