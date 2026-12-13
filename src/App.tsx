import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Flame,
  MessageSquare,
  Mic,
  Moon,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { AiFreeChatView } from './components/AiFreeChatView';
import { LessonPlayer } from './components/LessonPlayer';
import { LessonsView } from './components/LessonsView';
import { ProgressSettingsView } from './components/ProgressSettingsView';
import { SpeakingTestView } from './components/SpeakingTestView';
import { ALL_LESSONS } from './data';
import { AppTab, DifficultyLevel, Lesson, UserProgress, VoiceSettings } from './types';
import { initVoices, stopSpeaking } from './utils/speech';
import {
  DEFAULT_PROGRESS,
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from './utils/storage';

const NAV_ITEMS: {
  id: AppTab;
  labelKm: string;
  shortKm: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'lessons', labelKm: 'មេរៀនសន្ទនា (B1-C1)', shortKm: 'មេរៀន', icon: BookOpen },
  { id: 'chat', labelKm: 'ជជែកផ្ទាល់ជាមួយ AI', shortKm: 'ជជែក AI', icon: MessageSquare },
  { id: 'test', labelKm: 'តេស្តសាកល្បងនិយាយ', shortKm: 'តេស្តនិយាយ', icon: Mic },
  { id: 'progress', labelKm: 'វឌ្ឍនភាព & ការកំណត់', shortKm: 'វឌ្ឍនភាព', icon: BarChart3 },
];

const ACTIVE_LESSON_KEY = 'speakk_kh_active_lesson_id_v1';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('lessons');
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(() => {
    try {
      const savedId = localStorage.getItem(ACTIVE_LESSON_KEY);
      if (savedId) {
        return ALL_LESSONS.find((l) => l.id === savedId) || null;
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [testLessonId, setTestLessonId] = useState<string | null>(null);
  const [settings, setSettings] = useState<VoiceSettings>(() => loadSettings());
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

  useEffect(() => {
    try {
      if (selectedLesson) {
        localStorage.setItem(ACTIVE_LESSON_KEY, selectedLesson.id);
      } else {
        localStorage.removeItem(ACTIVE_LESSON_KEY);
      }
    } catch {
      // ignore
    }
  }, [selectedLesson]);

  useEffect(() => {
    initVoices();
  }, []);

  useEffect(() => {
    saveSettings(settings);
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const handleUpdateSettings = (patch: Partial<VoiceSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleSwitchTab = (tab: AppTab) => {
    stopSpeaking();
    setActiveTab(tab);
    if (tab !== 'lessons') {
      setSelectedLesson(null);
    }
    if (tab !== 'test') {
      setTestLessonId(null);
    }
  };

  const handleUpdateLessonStep = (lessonId: string, step: number) => {
    setProgress((prev) => ({
      ...prev,
      lessonDialogueSteps: {
        ...(prev.lessonDialogueSteps || {}),
        [lessonId]: step,
      },
    }));
  };

  const handleCompleteLesson = (lessonId: string, earnedXp: number) => {
    setProgress((prev) => {
      const already = prev.completedLessonIds.includes(lessonId);
      return {
        ...prev,
        xp: prev.xp + (already ? Math.round(earnedXp / 2) : earnedXp),
        completedLessonIds: already
          ? prev.completedLessonIds
          : [...prev.completedLessonIds, lessonId],
      };
    });
  };

  const handleRecordSpokenTurn = () => {
    setProgress((prev) => ({
      ...prev,
      xp: prev.xp + 5,
      totalSpokenTurns: prev.totalSpokenTurns + 1,
    }));
  };

  const handleRecordTestAttempt = (
    sentenceId: string,
    level: DifficultyLevel,
    score: number,
    passed: boolean
  ) => {
    setProgress((prev) => {
      const alreadyMastered = prev.masteredSentenceIds.includes(sentenceId);
      const nextMastered =
        passed && !alreadyMastered
          ? [...prev.masteredSentenceIds, sentenceId]
          : prev.masteredSentenceIds;

      return {
        ...prev,
        xp: prev.xp + (passed ? 25 : 8),
        totalSpokenTurns: prev.totalSpokenTurns + 1,
        masteredSentenceIds: nextMastered,
        testHistory: [
          {
            id: `${Date.now()}`,
            sentenceId,
            level,
            score,
            passed,
            timestamp: Date.now(),
          },
          ...prev.testHistory.slice(0, 49),
        ],
      };
    });
  };

  const handleStartLessonTest = (lesson: Lesson) => {
    stopSpeaking();
    setSelectedLesson(null);
    setTestLessonId(lesson.id);
    setActiveTab('test');
  };

  const handleResetProgress = () => {
    setProgress(DEFAULT_PROGRESS);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            onClick={() => {
              setSelectedLesson(null);
              handleSwitchTab('lessons');
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="font-en text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                SpeakKH <span className="text-indigo-600 dark:text-indigo-400">AI</span>
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                រៀនសន្ទនាអង់គ្លេស-ខ្មែរ
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50">
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              <span>{progress.streakDays} ថ្ងៃ</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 px-3 py-1.5 text-xs font-bold font-en text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/50">
              <Zap className="h-3.5 w-3.5 text-indigo-500" />
              <span>{progress.xp} XP</span>
            </div>
            <button
              onClick={() => handleUpdateSettings({ darkMode: !settings.darkMode })}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              aria-label="ប្តូរពន្លឺ ឬពណ៌ងងឹត"
              title="ប្តូរពន្លឺ / ពណ៌ងងឹត"
            >
              {settings.darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="mx-auto flex max-w-6xl gap-6 px-4 pt-6 pb-24 sm:px-6 lg:pb-10">
        {/* Desktop Sidebar Nav */}
        <aside className="hidden lg:block w-64 shrink-0">
          <nav className="sticky top-24 space-y-1.5 rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSwitchTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{item.labelKm}</span>
                </button>
              );
            })}

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 px-2">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/80 p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  🎧 គន្លឹះប្រើមីក្រូហ្វូន
                </div>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  ប្រើ Google Chrome ឬ Edge ហើយចុច Allow Microphone ដើម្បីឱ្យ AI ចាប់សំឡេងបានច្បាស់បំផុត។
                </p>
              </div>
            </div>
          </nav>
        </aside>

        {/* Active View Area */}
        <main className="min-w-0 flex-1">
          {activeTab === 'lessons' &&
            (selectedLesson ? (
              <LessonPlayer
                lesson={selectedLesson}
                savedStep={progress.lessonDialogueSteps?.[selectedLesson.id]}
                settings={settings}
                onBack={() => setSelectedLesson(null)}
                onStepChange={handleUpdateLessonStep}
                onCompleteLesson={handleCompleteLesson}
                onRecordSpokenTurn={handleRecordSpokenTurn}
                onGoToLessonTest={handleStartLessonTest}
              />
            ) : (
              <LessonsView
                progress={progress}
                onSelectLesson={(lesson) => setSelectedLesson(lesson)}
                onStartLessonTest={handleStartLessonTest}
                onGoToFreeChat={() => handleSwitchTab('chat')}
              />
            ))}

          {activeTab === 'chat' && (
            <AiFreeChatView
              settings={settings}
              onRecordSpokenTurn={handleRecordSpokenTurn}
              onOpenSettings={() => handleSwitchTab('progress')}
            />
          )}

          {activeTab === 'test' && (
            <SpeakingTestView
              settings={settings}
              initialLessonId={testLessonId}
              masteredSentenceIds={progress.masteredSentenceIds}
              onRecordAttempt={handleRecordTestAttempt}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressSettingsView
              progress={progress}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResetProgress={handleResetProgress}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-4 px-2 py-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSwitchTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? 'scale-110' : ''} transition-transform`} />
                <span>{item.shortKm}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default App;
