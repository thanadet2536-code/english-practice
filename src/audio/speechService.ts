import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";

export type UiCueKind = "tick" | "start" | "done";

const CUE_ASSETS: Record<UiCueKind, number> = {
  tick: require("../../assets/sounds/tick.wav") as number,
  start: require("../../assets/sounds/start.wav") as number,
  done: require("../../assets/sounds/done.wav") as number,
};

const cuePlayers: Partial<Record<UiCueKind, AudioPlayer>> = {};

function getCuePlayer(kind: UiCueKind): AudioPlayer | null {
  try {
    let player = cuePlayers[kind];
    if (!player) {
      player = createAudioPlayer(CUE_ASSETS[kind]);
      player.volume = kind === "tick" ? 0.45 : 0.7;
      cuePlayers[kind] = player;
    }
    return player;
  } catch {
    return null;
  }
}

export async function prepareAudioForPlayback(): Promise<void> {
  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: "duckOthers",
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Audio mode setup is best-effort on emulators / unsupported devices.
  }
}

export async function prepareAudioForRecording(): Promise<void> {
  try {
    await Speech.stop();
  } catch {
    // Ignore if speech engine is idle.
  }
  try {
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: "doNotMix",
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Best-effort on emulators / unsupported devices.
  }
}

export function stopEnglishSpeech(): void {
  try {
    void Speech.stop();
  } catch {
    // Ignore speech stop errors.
  }
}

export function speakEnglish(
  text: string,
  rate = 0.92,
  opts?: { onDone?: () => void; onStart?: () => void; onError?: () => void },
): void {
  const cleaned = text.trim();
  if (!cleaned) {
    opts?.onDone?.();
    return;
  }

  const safeRate = Number.isFinite(rate) ? Math.max(0.6, Math.min(1.4, rate)) : 0.92;

  void (async () => {
    try {
      await Speech.stop();
    } catch {
      // Ignore stop failures.
    }
    await prepareAudioForPlayback();
    try {
      Speech.speak(cleaned, {
        language: "en-US",
        rate: safeRate,
        pitch: 1.0,
        onStart: () => {
          opts?.onStart?.();
        },
        onDone: () => {
          opts?.onDone?.();
        },
        onStopped: () => {
          opts?.onDone?.();
        },
        onError: () => {
          opts?.onError?.();
          opts?.onDone?.();
        },
      });
    } catch {
      opts?.onError?.();
      opts?.onDone?.();
    }
  })();
}

export function playUiCue(kind: UiCueKind): void {
  void (async () => {
    try {
      const player = getCuePlayer(kind);
      if (!player) return;
      await player.seekTo(0).catch(() => {});
      player.play();
    } catch {
      // Subtle cue sound should never block user flows.
    }
  })();
}
