export type DifficultyLevel = 'B1' | 'B2' | 'C1';

export type AppTab = 'lessons' | 'chat' | 'test' | 'progress';

export interface VocabItem {
  en: string;
  ipa: string;
  km: string;
  tipKm?: string;
}

export interface DialogueTurn {
  id: string;
  speaker: 'ai' | 'user';
  en: string;
  km: string;
  ipa?: string;
  pronunciationTipKm?: string;
  alternatives?: string[];
}

export interface SpeakingTestItem {
  id: string;
  lessonId: string;
  level: DifficultyLevel;
  en: string;
  km: string;
  ipa: string;
  focusTipKm: string;
  contextKm: string;
}

export interface Lesson {
  id: string;
  level: DifficultyLevel;
  levelLabelKm: string;
  titleEn: string;
  titleKm: string;
  descriptionKm: string;
  categoryKm: string;
  durationMinutes: number;
  aiPersonaName: string;
  aiPersonaRoleKm: string;
  userRoleKm: string;
  iconName: string;
  vocabulary: VocabItem[];
  dialogue: DialogueTurn[];
  testSentences: SpeakingTestItem[];
}

export type WordMatchStatus = 'correct' | 'close' | 'wrong' | 'missing';

export interface WordEvaluation {
  expected: string;
  spoken?: string;
  status: WordMatchStatus;
  similarity: number;
}

export interface SpeechEvaluationResult {
  transcript: string;
  target: string;
  score: number; // 0-100
  isCorrect: boolean;
  verdictTitleKm: string;
  verdictTitleEn: string;
  feedbackKm: string;
  feedbackEn: string;
  correctionTipKm: string;
  words: WordEvaluation[];
  extraWords: string[];
  needsRepeat: boolean;
  repeatPromptEn: string;
  repeatPromptKm: string;
  aiCoachingKm?: string;
}

export interface FreeChatMessage {
  id: string;
  sender: 'ai' | 'user';
  en: string;
  km: string;
  correction?: {
    original: string;
    improvedEn: string;
    explanationKm: string;
    isNatural: boolean;
  };
  timestamp: number;
}

export interface VoiceSettings {
  accent: 'en-US' | 'en-GB';
  rate: number; // 0.75, 0.9, 1.0, 1.15
  autoSpeakAI: boolean;
  showKhmerDefault: boolean;
  soundEffects: boolean;
  darkMode: boolean;
  geminiApiKey: string;
  geminiModel: string;
}

export interface TestAttemptRecord {
  id: string;
  sentenceId: string;
  level: DifficultyLevel;
  score: number;
  passed: boolean;
  timestamp: number;
}

export interface UserProgress {
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  completedLessonIds: string[];
  masteredSentenceIds: string[];
  lessonDialogueSteps: Record<string, number>;
  testHistory: TestAttemptRecord[];
  totalSpokenTurns: number;
}
