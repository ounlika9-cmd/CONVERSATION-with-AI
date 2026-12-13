import { UserProgress, VoiceSettings } from '../types';

const PROGRESS_KEY = 'speakk_kh_progress_v1';
const SETTINGS_KEY = 'speakk_kh_settings_v1';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export const DEFAULT_SETTINGS: VoiceSettings = {
  accent: 'en-US',
  rate: 0.95,
  autoSpeakAI: true,
  showKhmerDefault: true,
  soundEffects: true,
  darkMode: false,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
};

export const DEFAULT_PROGRESS: UserProgress = {
  xp: 0,
  streakDays: 1,
  lastActiveDate: todayKey(),
  completedLessonIds: [],
  masteredSentenceIds: [],
  lessonDialogueSteps: {},
  testHistory: [],
  totalSpokenTurns: 0,
};

export function loadSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: VoiceSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota error
  }
}

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed: UserProgress = {
      ...DEFAULT_PROGRESS,
      ...JSON.parse(raw),
      lessonDialogueSteps: {
        ...DEFAULT_PROGRESS.lessonDialogueSteps,
        ...(JSON.parse(raw).lessonDialogueSteps || {}),
      },
    };
    const today = todayKey();
    if (parsed.lastActiveDate !== today) {
      const prev = new Date(parsed.lastActiveDate);
      const curr = new Date(today);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        parsed.streakDays += 1;
      } else if (diffDays > 1) {
        parsed.streakDays = 1;
      }
      parsed.lastActiveDate = today;
    }
    return parsed;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
}
