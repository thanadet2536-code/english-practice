import type { QuestionItem, SpeakingScenario, VocabItem } from "../types.ts";
import {
  ALL_BUNDLED_QUESTIONS,
  DIAGNOSTIC_QUESTIONS,
  PRACTICE_EXTRA_QUESTIONS,
} from "./diagnosticQuestions.ts";
import { LISTENING_QUESTIONS } from "./listeningItems.ts";
import { CORE_VOCABULARY } from "./vocabulary.ts";
import {
  FREE_TALK_TOPICS,
  SHADOWING_ITEMS,
  SPEAKING_SCENARIOS,
  type FreeTalkTopic,
} from "./speakingContent.ts";
import { DEFAULT_CONTENT_PACK } from "./defaultPlan.ts";

export {
  DIAGNOSTIC_QUESTIONS,
  PRACTICE_EXTRA_QUESTIONS,
  ALL_BUNDLED_QUESTIONS,
  LISTENING_QUESTIONS,
  CORE_VOCABULARY,
  SHADOWING_ITEMS,
  SPEAKING_SCENARIOS,
  FREE_TALK_TOPICS,
  DEFAULT_CONTENT_PACK,
  type FreeTalkTopic,
};

export const ALL_QUESTIONS: QuestionItem[] = [
  ...ALL_BUNDLED_QUESTIONS,
  ...LISTENING_QUESTIONS,
];

export function findQuestionById(
  id: string,
  extraQuestions?: QuestionItem[]
): QuestionItem | undefined {
  if (extraQuestions && extraQuestions.length > 0) {
    const fromExtra = extraQuestions.find((q) => q.id === id);
    if (fromExtra) {
      return fromExtra;
    }
  }
  return ALL_QUESTIONS.find((q) => q.id === id);
}

export function getMergedQuestions(
  extraQuestions?: QuestionItem[]
): QuestionItem[] {
  if (!extraQuestions || extraQuestions.length === 0) {
    return ALL_QUESTIONS;
  }
  const byId = new Map<string, QuestionItem>();
  for (const q of ALL_QUESTIONS) {
    byId.set(q.id, q);
  }
  for (const q of extraQuestions) {
    byId.set(q.id, q);
  }
  return Array.from(byId.values());
}

export function getMergedVocabulary(extraVocab?: VocabItem[]): VocabItem[] {
  if (!extraVocab || extraVocab.length === 0) {
    return CORE_VOCABULARY;
  }
  const byWord = new Map<string, VocabItem>();
  for (const item of CORE_VOCABULARY) {
    byWord.set(item.word.trim().toLowerCase(), item);
  }
  for (const item of extraVocab) {
    byWord.set(item.word.trim().toLowerCase(), item);
  }
  return Array.from(byWord.values());
}

export function getMergedSpeakingScenarios(
  extraScenarios?: SpeakingScenario[]
): SpeakingScenario[] {
  if (!extraScenarios || extraScenarios.length === 0) {
    return SPEAKING_SCENARIOS;
  }
  const byId = new Map<string, SpeakingScenario>();
  for (const scenario of SPEAKING_SCENARIOS) {
    byId.set(scenario.id, scenario);
  }
  for (const scenario of extraScenarios) {
    byId.set(scenario.id, scenario);
  }
  return Array.from(byId.values());
}
