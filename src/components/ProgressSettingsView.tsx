import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  KeyRound,
  Moon,
  RotateCcw,
  Sun,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { ALL_LESSONS, ALL_TEST_SENTENCES, LEVEL_META } from '../data';
import { DifficultyLevel, UserProgress, VoiceSettings } from '../types';
import { speakText } from '../utils/speech';

interface ProgressSettingsViewProps {
  progress: UserProgress;
  settings: VoiceSettings;
  onUpdateSettings: (patch: Partial<VoiceSettings>) => void;
  onResetProgress: () => void;
}

export const ProgressSettingsView: React.FC<ProgressSettingsViewProps> = ({
  progress,
  settings,
  onUpdateSettings,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.geminiApiKey);
  const [savedNotice, setSavedNotice] = useState(false);

  const avgScore =
    progress.testHistory.length > 0
      ? Math.round(
          progress.testHistory.reduce((sum, item) => sum + item.score, 0) /
            progress.testHistory.length
        )
      : 0;

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({ geminiApiKey: apiKeyDraft.trim() });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Stats Overview Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-amber-500">
            <Flame className="h-5 w-5" />
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              រៀនជាប់ៗគ្នា
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold font-en text-slate-900 dark:text-white">
            {progress.streakDays} ថ្ងៃ
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-indigo-500">
            <Zap className="h-5 w-5" />
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              ពិន្ទុបទពិសោធន៍
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold font-en text-slate-900 dark:text-white">
            {progress.xp} XP
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-500">
            <Trophy className="h-5 w-5" />
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              ប្រយោគស្ទាត់ជំនាញ
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold font-en text-slate-900 dark:text-white">
            {progress.masteredSentenceIds.length}/{ALL_TEST_SENTENCES.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-violet-500">
            <Award className="h-5 w-5" />
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              មធ្យមភាគតេស្តនិយាយ
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold font-en text-slate-900 dark:text-white">
            {avgScore}%
          </div>
        </div>
      </div>

      {/* Level Mastery Breakdown */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          វឌ្ឍនភាពតាមកម្រិតសិក្សា (B1 → B2 → C1)
        </h2>
        <div className="space-y-4">
          {(['B1', 'B2', 'C1'] as DifficultyLevel[]).map((lvl) => {
            const meta = LEVEL_META[lvl];
            const lessonsInLvl = ALL_LESSONS.filter((l) => l.level === lvl);
            const completed = lessonsInLvl.filter((l) =>
              progress.completedLessonIds.includes(l.id)
            ).length;
            const pct = Math.round((completed / lessonsInLvl.length) * 100);

            return (
              <div key={lvl} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${meta.badgeClass}`}>
                      {lvl}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {meta.labelKm}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {completed}/{lessonsInLvl.length} មេរៀន ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${meta.gradientClass} transition-all duration-500`}
                    style={{ width: `${Math.max(pct, 3)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Voice & Display Settings */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-sm space-y-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          ការកំណត់សំឡេង AI និងកម្មវិធី
        </h2>

        {/* Accent */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div>
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              សំនៀងភាសាអង់គ្លេសរបស់ AI (Accent)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              ជ្រើសរើសសំនៀងអាមេរិក (US) ឬអង់គ្លេស (UK)
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['en-US', 'en-GB'] as const).map((acc) => (
              <button
                key={acc}
                onClick={() => onUpdateSettings({ accent: acc })}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  settings.accent === acc
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {acc === 'en-US' ? '🇺🇸 American (US)' : '🇬🇧 British (UK)'}
              </button>
            ))}
            <button
              onClick={() =>
                speakText('Hello! I am your AI English speaking coach. Let us practice together!', {
                  accent: settings.accent,
                  rate: settings.rate,
                })
              }
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              សាកសំឡេង
            </button>
          </div>
        </div>

        {/* Speech Rate */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div>
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              ល្បឿននិយាយរបស់ AI (Speech Speed)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              កែល្បឿនសំឡេងឱ្យសមនឹងកម្រិតស្តាប់របស់អ្នក
            </div>
          </div>
          <div className="flex gap-2">
            {[
              { value: 0.78, label: '0.78x យឺត' },
              { value: 0.95, label: '0.95x ធម្មតា' },
              { value: 1.1, label: '1.1x លឿន' },
            ].map((opt) => (
              <button
                key={opt.value}
                onClick={() => onUpdateSettings({ rate: opt.value })}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  settings.rate === opt.value
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggle rows */}
        <div className="space-y-3">
          {[
            {
              key: 'autoSpeakAI' as const,
              title: 'ឱ្យ AI អានសំឡេងដោយស្វ័យប្រវត្តិ',
              desc: 'AI នឹងនិយាយភ្លាមៗពេលដល់វេនសន្ទនា ឬពេលកែតម្រូវការនិយាយ',
            },
            {
              key: 'showKhmerDefault' as const,
              title: 'បង្ហាញការបកប្រែភាសាខ្មែរជាលំនាំដើម',
              desc: 'បិទជម្រើសនេះប្រសិនបើអ្នកចង់ហ្វឹកហាត់ស្តាប់អង់គ្លេសសុទ្ធមុនមើលខ្មែរ',
            },
            {
              key: 'soundEffects' as const,
              title: 'សំឡេងជូនដំណឹងពេលត្រូវ ឬខុស',
              desc: 'បើកសំឡេងរោទ៍ស្រាលៗពេលចាប់ផ្តើមនិយាយ និងពេលឆ្លើយត្រូវ',
            },
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {item.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</div>
              </div>
              <button
                onClick={() => onUpdateSettings({ [item.key]: !settings[item.key] })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
                  settings[item.key] ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
                role="switch"
                aria-checked={settings[item.key]}
              >
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    settings[item.key] ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}

          {/* Theme Toggle */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                រូបរាងពណ៌ងងឹត (Dark Mode)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                ជួយការពារភ្នែកពេលរៀននៅពេលយប់
              </div>
            </div>
            <button
              onClick={() => onUpdateSettings({ darkMode: !settings.darkMode })}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-600 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              {settings.darkMode ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" /> ប្តូរទៅពន្លឺភ្លឺ
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-indigo-500" /> ប្តូរទៅពណ៌ងងឹត
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Optional Gemini API Key */}
      <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-800/70 bg-gradient-to-br from-indigo-50/70 to-white dark:from-indigo-950/40 dark:to-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              បន្ថែម Gemini API Key (ជម្រើសបន្ថែម)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              អេបនេះដំណើរការបានស្រាប់ដោយឥតគិតថ្លៃ។ ប៉ុន្តែប្រសិនបើអ្នកដាក់{' '}
              <span className="font-en font-semibold">Google Gemini API Key</span> របស់អ្នកនៅទីនេះ
              អ្នកនឹងទទួលបានការជជែកសន្ទនាសេរីកាន់តែឆ្លាតវៃ និងការវិភាគកែតម្រូវសំឡេងស៊ីជម្រៅពី Gemini!
              (Key ត្រូវបានរក្សាទុកតែក្នុង Browser របស់អ្នកប៉ុណ្ណោះ)
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveApiKey} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="AIzaSy... (ទុកទទេដើម្បីប្រើមុខងារឥតគិតថ្លៃស្រាប់)"
              className="font-en flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
            >
              រក្សាទុក Key
            </button>
          </div>

          {savedNotice && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              បានរក្សាទុកការកំណត់រួចរាល់!
            </div>
          )}
        </form>
      </div>

      {/* Reset Progress */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          ចង់ចាប់ផ្តើមរាប់ពិន្ទុ និងវឌ្ឍនភាពសិក្សាឡើងវិញពីសូន្យ?
        </div>
        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            សម្អាតវឌ្ឍនភាព
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              បញ្ជាក់សម្អាត
            </button>
            <button
              onClick={() => setConfirmReset(false)}
              className="rounded-xl bg-slate-100 dark:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              បោះបង់
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
