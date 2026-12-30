// Optional BYOK Gemini Free-Talk client for English Speaking practice.
// Pure TypeScript module (no react-native / expo-* imports).
//
// Security: ZERO hardcoded API keys. The user provides their own Gemini API
// key stored only in device-local LocalSecrets, sent via the x-goog-api-key header.

export const GEMINI_FREE_TALK_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

const FREE_TALK_TIMEOUT_MS = 20_000;
const MAX_HISTORY_TURNS = 12;

export interface FreeTalkTurn {
  role: "user" | "assistant";
  textEn: string;
  textTh?: string;
  recastEn?: string;
  tipTh?: string;
}

export interface SendFreeTalkParams {
  apiKey: string;
  topicContextEn: string;
  history: FreeTalkTurn[];
  userUtteranceEn: string;
  fetchImpl?: typeof fetch;
}

export type FreeTalkResult =
  | { ok: true; replyEn: string; replyTh: string; recastEn: string; tipTh: string }
  | { ok: false; error: string };

function buildSystemInstruction(topicContextEn: string): string {
  const safeTopic = topicContextEn.trim() || "Everyday workplace and TOEIC English conversation";
  return [
    "You are a friendly, practical English speaking coach for a Thai learner preparing for TOEIC and real-world communication.",
    `Conversation context: ${safeTopic}`,
    "Respond ONLY with a valid JSON object matching this exact shape:",
    '{"replyEn":"...","replyTh":"...","recastEn":"...","tipTh":"..."}',
    "- replyEn: Natural, concise English reply continuing the conversation (1-3 sentences).",
    "- replyTh: Clear Thai translation of replyEn.",
    "- recastEn: A natural, polished English version of the user's latest utterance.",
    "- tipTh: One short, encouraging Thai coaching tip on grammar, vocabulary, or phrasing.",
  ].join("\n");
}

function tryParseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Safely parses the JSON text returned by Gemini, stripping markdown code
 * fences (```json ... ```) or surrounding prose if present.
 */
export function parseFreeTalkJson(rawText: string): FreeTalkResult {
  const trimmed = rawText.trim();
  if (trimmed === "") {
    return { ok: false, error: "AI ส่งคำตอบว่างกลับมา กรุณาลองใหม่" };
  }

  let obj = tryParseJsonObject(trimmed);

  if (!obj) {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      obj = tryParseJsonObject(fenced[1].trim());
    }
  }

  if (!obj) {
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      obj = tryParseJsonObject(trimmed.slice(firstBrace, lastBrace + 1));
    }
  }

  if (!obj) {
    return { ok: false, error: "ไม่สามารถอ่านรูปแบบ JSON จากคำตอบของ AI ได้" };
  }

  const replyEn = typeof obj.replyEn === "string" ? obj.replyEn.trim() : "";
  if (replyEn === "") {
    return { ok: false, error: "คำตอบจาก AI ไม่มีข้อความภาษาอังกฤษ (replyEn)" };
  }

  return {
    ok: true,
    replyEn,
    replyTh: typeof obj.replyTh === "string" ? obj.replyTh.trim() : "",
    recastEn: typeof obj.recastEn === "string" ? obj.recastEn.trim() : "",
    tipTh: typeof obj.tipTh === "string" ? obj.tipTh.trim() : "",
  };
}

export async function sendFreeTalkMessage(params: SendFreeTalkParams): Promise<FreeTalkResult> {
  const apiKey = params.apiKey.trim();
  if (apiKey === "") {
    return {
      ok: false,
      error: "ยังไม่ได้ใส่ Gemini API Key กรุณาตั้งค่าคีย์ของคุณเองในหน้าตั้งค่าก่อนใช้งานโหมด Free-Talk",
    };
  }

  const userUtterance = params.userUtteranceEn.trim();
  if (userUtterance === "") {
    return { ok: false, error: "กรุณาพูดหรือพิมพ์ประโยคภาษาอังกฤษก่อนส่ง" };
  }

  const fetchImpl = params.fetchImpl ?? fetch;
  const recentHistory = params.history.slice(-MAX_HISTORY_TURNS);
  const contents = [
    ...recentHistory.map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.textEn }],
    })),
    {
      role: "user",
      parts: [{ text: userUtterance }],
    },
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FREE_TALK_TIMEOUT_MS);
  try {
    const res = await fetchImpl(GEMINI_FREE_TALK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemInstruction(params.topicContextEn) }],
        },
        contents,
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.7,
          maxOutputTokens: 512,
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { ok: false, error: "Gemini API Key ไม่ถูกต้องหรือไม่มีสิทธิ์เข้าถึง" };
      }
      if (res.status === 429) {
        return { ok: false, error: "เกินโควต้าการใช้งาน Gemini API ชั่วคราว กรุณารอสักครู่แล้วลองใหม่" };
      }
      return { ok: false, error: `Gemini API ตอบกลับรหัส ${res.status}` };
    }

    const body = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: unknown }>;
        };
      }>;
    };

    const parts = body?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      return { ok: false, error: "ไม่ได้รับข้อความตอบกลับจาก Gemini" };
    }
    const combinedText = parts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("\n")
      .trim();

    return parseFreeTalkJson(combinedText);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, error: "หมดเวลาการเชื่อมต่อ Gemini API กรุณาลองใหม่" };
    }
    return { ok: false, error: "เชื่อมต่อ Gemini API ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่" };
  } finally {
    clearTimeout(timer);
  }
}
