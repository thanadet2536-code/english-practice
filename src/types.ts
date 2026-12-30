export type QuestionPart = "part5" | "part6" | "part7" | "listening";

export type ErrorReason = "vocab" | "grammar" | "time" | "careless";

export type ReviewStage = "day3" | "day7" | "day14" | "closed";

export type StageOutcome = "pending" | "pass" | "fail";

export type SessionType =
  | "diagnostic"
  | "part5"
  | "reading"
  | "listening"
  | "error_review"
  | "vocab"
  | "speaking";

export type DailyTaskType =
  | "diagnostic"
  | "part5"
  | "reading"
  | "listening"
  | "vocab"
  | "speaking"
  | "error_review";

export interface QuestionItem {
  id: string;
  part: QuestionPart;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanationTh: string;
  passageId?: string;
  passageTitle?: string;
  passageText?: string;
  audioScript?: string;
  clozeAnswer?: string;
  suggestedReason?: ErrorReason;
  ruleToRememberTh?: string;
  eliminationHintTh?: string;
  isDiagnostic?: boolean;
}

export interface VocabItem {
  id: string;
  word: string;
  partOfSpeech?: string;
  meaningTh: string;
  example: string;
  exampleTh?: string;
  toeicTipTh?: string;
}

export interface VocabProgress {
  word: string;
  status: "new" | "reviewing" | "mastered";
  stage: ReviewStage;
  day3Date: string | null;
  day7Date: string | null;
  day14Date: string | null;
  nextDueDate: string | null;
  lastReviewedAt: string | null;
  lapses: number;
}

export interface SpeakingTurn {
  id: string;
  coachEn: string;
  coachTh: string;
  hintTh: string;
  sampleAnswerEn: string;
  sampleAnswerTh: string;
  keyPhrases: string[];
  timeLimitSec: number;
}

export interface SpeakingScenario {
  id: string;
  titleTh: string;
  contextTh: string;
  category: "work" | "toeic" | "travel" | "daily";
  turns: SpeakingTurn[];
}

export interface ShadowingItem {
  id: string;
  sentenceEn: string;
  meaningTh: string;
  focusTh: string;
  category: string;
}

export interface ErrorLogEntry {
  id: string;
  questionId: string;
  createdDate: string;
  sourceSet: string;
  part: QuestionPart;
  wasGuessed: boolean;
  wasWrong: boolean;
  selectedIndex: number | null;
  reason: ErrorReason;
  causeNoteTh: string;
  ruleToRememberTh: string;
  eliminationStrategyTh: string;
  spentSeconds: number;
  stage: ReviewStage;
  day3Date: string;
  day3Result: StageOutcome;
  day7Date: string;
  day7Result: StageOutcome;
  day14Date: string;
  day14Result: StageOutcome;
  nextDueDate: string | null;
  closed: boolean;
  closedAt: string | null;
  lapses: number;
}

export interface QuestionAttempt {
  questionId: string;
  part: QuestionPart;
  selectedIndex: number | null;
  textAnswer?: string;
  isCorrect: boolean;
  guessed: boolean;
  spentSeconds: number;
  reason?: ErrorReason;
  eliminationNoteTh?: string;
}

export interface SessionRecord {
  id: string;
  date: string;
  startedAt: string;
  finishedAt: string;
  type: SessionType;
  titleTh: string;
  examSeconds: number;
  reviewSeconds: number;
  reviewRatioMet: boolean;
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  guessedCount: number;
  partBreakdown?: Record<string, { correct: number; total: number; guessed: number }>;
  hardestPart?: string | null;
  notesTh?: string;
}

export interface DiagnosticSummary {
  completedAt: string;
  sessionId: string;
  totalCorrect: number;
  totalQuestions: number;
  estimatedToeicReading: number;
  part5Correct: number;
  part5Total: number;
  readingCorrect: number;
  readingTotal: number;
  guessedCount: number;
  examSeconds: number;
  reviewSeconds: number;
  hardestPart: string;
  mostGuessedPart: string;
}

export interface SpeakingStats {
  totalPracticed: number;
  avgAccuracyPercent: number;
  lastPracticedAt: string | null;
  weakPhrases: string[];
}

export interface UserSettings {
  targetScore: number | null;
  examDate: string | null;
  dailyMinutes: number | null;
  themeMode: "system" | "light" | "dark";
  ttsRate: number;
}

export interface LocalSecrets {
  syncEndpointUrl: string;
  syncAuthToken: string;
  geminiApiKey: string;
}

export interface SyncStatus {
  lastContentSyncAt: string | null;
  cachedPackVersion: number;
  lastUplinkSyncAt: string | null;
  lastUplinkError: string | null;
  pendingUplinkQueueCount: number;
}

export interface WeeklyPlanItem {
  week: number;
  focus: string;
  tasks: string[];
}

export interface DailyTaskItem {
  id: string;
  title: string;
  type: string;
  minutes: number;
  reviewMinutes: number;
}

export interface ContentPack {
  schemaVersion: number;
  packVersion: number;
  updatedAt: string;
  coachMessage: string;
  ironRules: string[];
  weeklyPlan: WeeklyPlanItem[];
  dailyTasks: DailyTaskItem[];
  vocabulary: VocabItem[];
  questions: QuestionItem[];
  speakingScenarios?: SpeakingScenario[];
}

export interface AppState {
  schemaVersion: number;
  settings: UserSettings;
  diagnostic: DiagnosticSummary | null;
  sessions: SessionRecord[];
  errorLog: ErrorLogEntry[];
  vocabularyState: VocabProgress[];
  speakingStats: SpeakingStats;
  cachedContentPack: ContentPack | null;
  syncStatus: SyncStatus;
}

export interface MuseExportPayload {
  schemaVersion: number;
  exportedAt: string;
  settings: {
    targetScore: number | null;
    examDate: string | null;
    dailyMinutes: number | null;
  };
  diagnostic: DiagnosticSummary | null;
  sessions: SessionRecord[];
  errorLog: ErrorLogEntry[];
  vocabularyState: VocabProgress[];
  speakingSummary: SpeakingStats;
}
