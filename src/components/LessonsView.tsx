import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  HeartPulse,
  MessageSquare,
  Mic,
  Plane,
  Play,
  Scale,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';
import { ALL_LESSONS, LEVEL_META } from '../data';
import { DifficultyLevel, Lesson, UserProgress } from '../types';

interface LessonsViewProps {
  progress: UserProgress;
  onSelectLesson: (lesson: Lesson) => void;
  onStartLessonTest: (lesson: Lesson) => void;
  onGoToFreeChat: () => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  briefcase: Briefcase,
  utensils: Utensils,
  users: Users,
  plane: Plane,
  'trending-up': TrendingUp,
  'message-square': MessageSquare,
  cpu: Cpu,
  'heart-pulse': HeartPulse,
  'shield-alert': ShieldAlert,
  scale: Scale,
  sparkles: Sparkles,
  globe: Globe,
};

export const LessonsView: React.FC<LessonsViewProps> = ({
  progress,
  onSelectLesson,
  onStartLessonTest,
  onGoToFreeChat,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<'ALL' | DifficultyLevel>('ALL');

  const filteredLessons =
    selectedLevel === 'ALL'
      ? ALL_LESSONS
      : ALL_LESSONS.filter((l) => l.level === selectedLevel);

  const completedCount = progress.completedLessonIds.length;
  const totalCount = ALL_LESSONS.length;
  const percentComplete = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-800 p-6 sm:p-8 text-white shadow-xl shadow-indigo-500/20">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-52 w-52 rounded-full bg-emerald-400/20 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-medium backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>កម្មវិធីសិក្សាសន្ទនា អង់គ្លេស-ខ្មែរ ជាមួយ AI សំឡេងផ្ទាល់</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
              រៀននិយាយភាសាអង់គ្លេសពីកម្រិតមធ្យម ដល់កម្រិតពិបាក
            </h1>
            <p className="text-sm sm:text-base text-indigo-100 leading-relaxed">
              ជជែកសន្ទនាផ្ទាល់ជាមួយសំឡេង AI មានការបកប្រែភាសាខ្មែរច្បាស់លាស់ និងតេស្តចាប់សំឡេងពិនិត្យការនិយាយ — បើត្រូវ AI សរសើរ បើខុស AI កែតម្រូវ និងឱ្យនិយាយតាមភ្លាមៗ!
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={onGoToFreeChat}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50 transition cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                ជជែកសេរីជាមួយ AI ឥឡូវនេះ
              </button>
              <button
                onClick={() => onStartLessonTest(ALL_LESSONS[0])}
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/25 transition cursor-pointer"
              >
                <Mic className="h-4 w-4" />
                សាកល្បងតេស្តនិយាយ AI
              </button>
            </div>
          </div>

          {/* Progress Summary Pill Card */}
          <div className="rounded-2xl bg-white/12 p-4 sm:p-5 backdrop-blur-md ring-1 ring-white/20 min-w-[230px]">
            <div className="flex items-center justify-between text-xs text-indigo-100">
              <span>វឌ្ឍនភាពមេរៀនសរុប</span>
              <span className="font-bold text-white">{percentComplete}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-teal-300 transition-all duration-500"
                style={{ width: `${Math.max(percentComplete, 4)}%` }}
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl bg-white/10 p-2.5">
                <div className="text-xl font-bold font-en">
                  {completedCount}/{totalCount}
                </div>
                <div className="text-[11px] text-indigo-100">មេរៀនបានបញ្ចប់</div>
              </div>
              <div className="rounded-xl bg-white/10 p-2.5">
                <div className="text-xl font-bold font-en">{progress.xp} XP</div>
                <div className="text-[11px] text-indigo-100">ពិន្ទុបទពិសោធន៍</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Level Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedLevel('ALL')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
              selectedLevel === 'ALL'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            ទាំងអស់ ({ALL_LESSONS.length})
          </button>
          {(['B1', 'B2', 'C1'] as DifficultyLevel[]).map((lvl) => {
            const meta = LEVEL_META[lvl];
            const count = ALL_LESSONS.filter((l) => l.level === lvl).length;
            const active = selectedLevel === lvl;
            return (
              <button
                key={lvl}
                onClick={() => setSelectedLevel(lvl)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {meta.labelKm} ({lvl}) · {count}
              </button>
            );
          })}
        </div>
      </div>

      {/* Level Info Banner when specific level selected */}
      {selectedLevel !== 'ALL' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4 flex items-center gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${LEVEL_META[selectedLevel].gradientClass} text-white font-bold font-en text-lg shadow-sm`}
          >
            {selectedLevel}
          </div>
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">
              {LEVEL_META[selectedLevel].labelKm}{' '}
              <span className="font-en text-sm font-medium text-slate-500 dark:text-slate-400">
                — {LEVEL_META[selectedLevel].labelEn}
              </span>
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {LEVEL_META[selectedLevel].subtitleKm}
            </p>
          </div>
        </div>
      )}

      {/* Lesson Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {filteredLessons.map((lesson) => {
          const IconComponent = ICON_MAP[lesson.iconName] || MessageSquare;
          const levelMeta = LEVEL_META[lesson.level];
          const isCompleted = progress.completedLessonIds.includes(lesson.id);
          const savedStep = progress.lessonDialogueSteps?.[lesson.id];
          const isInProgress =
            savedStep !== undefined && savedStep > 1 && savedStep < lesson.dialogue.length;
          const masteredInLesson = lesson.testSentences.filter((t) =>
            progress.masteredSentenceIds.includes(t.id)
          ).length;

          return (
            <article
              key={lesson.id}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-5 shadow-sm hover:shadow-lg hover:border-indigo-300 dark:hover:border-indigo-500/60 transition-all duration-200"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${levelMeta.gradientClass} text-white shadow-sm`}
                    >
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-semibold ${levelMeta.badgeClass}`}
                        >
                          {lesson.levelLabelKm}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          {lesson.durationMinutes} នាទី
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {lesson.categoryKm} · ដៃគូ AI: {lesson.aiPersonaName}
                      </p>
                    </div>
                  </div>
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      រួចរាល់
                    </span>
                  ) : isInProgress ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 dark:bg-indigo-900/50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      កំពុងរៀន · ជុំ {Math.min(savedStep + 1, lesson.dialogue.length)}/{lesson.dialogue.length}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {lesson.titleKm}
                </h3>
                <p className="font-en text-sm font-medium text-indigo-600 dark:text-indigo-400">
                  {lesson.titleEn}
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lesson.descriptionKm}
                </p>

                {/* Quick stats */}
                <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="rounded-lg bg-slate-100 dark:bg-slate-700/70 px-2.5 py-1">
                    ពាក្យគន្លឹះ {lesson.vocabulary.length}
                  </span>
                  <span className="rounded-lg bg-slate-100 dark:bg-slate-700/70 px-2.5 py-1">
                    វគ្គសន្ទនា {lesson.dialogue.length} ជុំ
                  </span>
                  <span className="rounded-lg bg-slate-100 dark:bg-slate-700/70 px-2.5 py-1">
                    តេស្តនិយាយ {masteredInLesson}/{lesson.testSentences.length}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-700/70">
                <button
                  onClick={() => onSelectLesson(lesson)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {isInProgress
                    ? `បន្តរៀន (ជុំ ${Math.min(savedStep + 1, lesson.dialogue.length)}/${lesson.dialogue.length})`
                    : 'ចូលរៀនសន្ទនា'}
                </button>
                <button
                  onClick={() => onStartLessonTest(lesson)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  <Mic className="h-4 w-4" />
                  តេស្តនិយាយ
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
