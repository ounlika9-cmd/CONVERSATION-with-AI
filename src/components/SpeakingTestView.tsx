import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  Keyboard,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { ALL_LESSONS, ALL_TEST_SENTENCES, LEVEL_META } from '../data';
import { DifficultyLevel, SpeechEvaluationResult, VoiceSettings } from '../types';
import { fetchGeminiPronunciationCoach } from '../utils/aiTutor';
import { evaluateSpokenSentence } from '../utils/evaluator';
import {
  isSpeechRecognitionSupported,
  ListeningController,
  playSoundEffect,
  speakText,
  speakVoiceCoaching,
  startListening,
  stopSpeaking,
} from '../utils/speech';
import { AudioWave } from './AudioWave';

interface SpeakingTestViewProps {
  settings: VoiceSettings;
  initialLessonId?: string | null;
  masteredSentenceIds: string[];
  onRecordAttempt: (
    sentenceId: string,
    level: DifficultyLevel,
    score: number,
    passed: boolean
  ) => void;
}

export const SpeakingTestView: React.FC<SpeakingTestViewProps> = ({
  settings,
  initialLessonId,
  masteredSentenceIds,
  onRecordAttempt,
}) => {
  const [levelFilter, setLevelFilter] = useState<'ALL' | DifficultyLevel>('ALL');
  const [lessonFilter, setLessonFilter] = useState<string>(initialLessonId || 'ALL');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showKhmer, setShowKhmer] = useState(settings.showKhmerDefault);

  const [isListening, setIsListening] = useState(false);
  const [isSpeakingAI, setIsSpeakingAI] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [micError, setMicError] = useState('');
  const [evaluation, setEvaluation] = useState<SpeechEvaluationResult | null>(null);
  const [geminiTip, setGeminiTip] = useState<string | null>(null);
  const [loadingGemini, setLoadingGemini] = useState(false);

  const [repeatCount, setRepeatCount] = useState(0);
  const [sessionPassed, setSessionPassed] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [showTextTest, setShowTextTest] = useState(false);
  const [typedTest, setTypedTest] = useState('');

  const listenerRef = useRef<ListeningController | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    if (initialLessonId) {
      setLessonFilter(initialLessonId);
      setLevelFilter('ALL');
      setCurrentIndex(0);
      resetQuestionState();
    }
  }, [initialLessonId]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      listenerRef.current?.abort();
    };
  }, []);

  const testPool = useMemo(() => {
    if (lessonFilter !== 'ALL') {
      return ALL_TEST_SENTENCES.filter((s) => s.lessonId === lessonFilter);
    }
    if (levelFilter !== 'ALL') {
      return ALL_TEST_SENTENCES.filter((s) => s.level === levelFilter);
    }
    return ALL_TEST_SENTENCES;
  }, [levelFilter, lessonFilter]);

  const currentItem = testPool[currentIndex] || testPool[0];
  const levelMeta = currentItem ? LEVEL_META[currentItem.level] : LEVEL_META.B1;
  const isAlreadyMastered = currentItem ? masteredSentenceIds.includes(currentItem.id) : false;

  const resetQuestionState = () => {
    stopSpeaking();
    listenerRef.current?.abort();
    setIsListening(false);
    setInterimText('');
    setMicError('');
    setEvaluation(null);
    setGeminiTip(null);
    setRepeatCount(0);
    setTypedTest('');
  };

  const handlePlayModel = (rate = settings.rate) => {
    if (!currentItem) return;
    speakText(currentItem.en, {
      accent: settings.accent,
      rate,
      onStart: () => setIsSpeakingAI(true),
      onEnd: () => setIsSpeakingAI(false),
      onError: () => setIsSpeakingAI(false),
    });
  };

  const handleEvaluate = async (spoken: string) => {
    if (!currentItem) return;
    const result = evaluateSpokenSentence(spoken, currentItem.en, currentItem.focusTipKm);
    setEvaluation(result);
    setGeminiTip(null);
    setSessionTotal((n) => n + 1);

    onRecordAttempt(currentItem.id, currentItem.level, result.score, result.isCorrect);

    if (result.isCorrect) {
      setSessionPassed((n) => n + 1);
      playSoundEffect('success', settings.soundEffects);
      if (settings.autoSpeakAI) {
        speakVoiceCoaching({
          isCorrect: true,
          focusWords: [],
          targetSentenceEn: currentItem.en,
          accent: settings.accent,
          rate: settings.rate,
          onStart: () => setIsSpeakingAI(true),
          onEnd: () => setIsSpeakingAI(false),
        });
      }
    } else {
      setRepeatCount((c) => c + 1);
      playSoundEffect('retry', settings.soundEffects);
      const focusWords = result.words
        .filter((w) => w.status === 'wrong' || w.status === 'close' || w.status === 'missing')
        .map((w) => w.expected);
      // Bilingual Khmer + English coaching & slow corrected model
      if (settings.autoSpeakAI) {
        speakVoiceCoaching({
          isCorrect: false,
          focusWords,
          targetSentenceEn: currentItem.en,
          accent: settings.accent,
          rate: settings.rate,
          onStart: () => setIsSpeakingAI(true),
          onEnd: () => setIsSpeakingAI(false),
        });
      }
    }

    // Optional Gemini deep coaching when API key is configured
    if (settings.geminiApiKey.trim()) {
      setLoadingGemini(true);
      const aiNote = await fetchGeminiPronunciationCoach(result, currentItem.contextKm, settings);
      setGeminiTip(aiNote);
      setLoadingGemini(false);
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      listenerRef.current?.stop();
      setIsListening(false);
      return;
    }

    setMicError('');
    setInterimText('');
    playSoundEffect('start', settings.soundEffects);

    listenerRef.current = startListening({
      accent: settings.accent,
      onStart: () => setIsListening(true),
      onInterim: (txt) => setInterimText(txt),
      onFinal: (finalTxt) => {
        setInterimText(finalTxt);
        handleEvaluate(finalTxt);
      },
      onError: (msg) => setMicError(msg),
      onEnd: () => setIsListening(false),
    });
  };

  const handleNext = () => {
    resetQuestionState();
    setCurrentIndex((prev) => (prev + 1) % testPool.length);
  };

  const handlePrev = () => {
    resetQuestionState();
    setCurrentIndex((prev) => (prev - 1 + testPool.length) % testPool.length);
  };

  if (!currentItem) return null;

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Filter Bar */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-900/40 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              ប្រព័ន្ធ AI ចាប់សំឡេង & កែតម្រូវការនិយាយ
            </div>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              តេស្តសាកល្បងនិយាយភាសាអង់គ្លេស
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              និយាយឱ្យ AI ស្តាប់៖ បើត្រូវ AI សរសើរថា «ល្អ» — បើខុស AI កែតម្រូវពាក្យខុស និងអានឱ្យនិយាយតាម!
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 px-4 py-2 text-center border border-emerald-200/70 dark:border-emerald-800">
              <div className="text-lg font-bold font-en text-emerald-700 dark:text-emerald-300">
                {sessionPassed}/{sessionTotal}
              </div>
              <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                ជាប់ក្នុងវគ្គនេះ
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/80">
          {(['ALL', 'B1', 'B2', 'C1'] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => {
                setLevelFilter(lvl);
                setLessonFilter('ALL');
                setCurrentIndex(0);
                resetQuestionState();
              }}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                levelFilter === lvl && lessonFilter === 'ALL'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              {lvl === 'ALL' ? 'គ្រប់កម្រិត (B1-C1)' : `${LEVEL_META[lvl].labelKm} (${lvl})`}
            </button>
          ))}

          <select
            value={lessonFilter}
            onChange={(e) => {
              setLessonFilter(e.target.value);
              setCurrentIndex(0);
              resetQuestionState();
            }}
            className="ml-auto rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none max-w-full"
          >
            <option value="ALL">ជ្រើសរើសតាមមេរៀនទាំងអស់</option>
            {ALL_LESSONS.map((l) => (
              <option key={l.id} value={l.id}>
                [{l.level}] {l.titleKm}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Speaking Test Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 sm:p-8 shadow-md space-y-6">
        {/* Question Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${levelMeta.badgeClass}`}>
              {levelMeta.labelKm} ({currentItem.level})
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              សំណួរទី {currentIndex + 1} / {testPool.length}
            </span>
            {isAlreadyMastered && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Award className="h-3.5 w-3.5" />
                ស្ទាត់ហើយ
              </span>
            )}
          </div>

          <button
            onClick={() => setShowKhmer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            {showKhmer ? <Eye className="h-3.5 w-3.5 text-indigo-500" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showKhmer ? 'លាក់អត្ថន័យខ្មែរ' : 'បង្ហាញអត្ថន័យខ្មែរ'}
          </button>
        </div>

        {/* Context & Target English Sentence */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 p-5 sm:p-6 text-center space-y-3">
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
            📌 ស្ថានភាពប្រើប្រាស់៖ {currentItem.contextKm}
          </p>

          <p className="font-en text-xl sm:text-2xl md:text-[26px] font-bold text-slate-900 dark:text-white leading-snug">
            “{currentItem.en}”
          </p>

          <p className="font-en text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {currentItem.ipa}
          </p>

          {showKhmer && (
            <p className="pt-2 border-t border-slate-200/70 dark:border-slate-700 text-sm sm:text-base font-medium text-slate-700 dark:text-slate-200">
              🇰🇭 {currentItem.km}
            </p>
          )}

          {/* Audio Model Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              onClick={() => handlePlayModel(settings.rate)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition cursor-pointer"
            >
              {isSpeakingAI ? (
                <AudioWave active colorClass="bg-white" size="sm" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              ស្តាប់ AI អានគំរូ
            </button>
            <button
              onClick={() => handlePlayModel(0.72)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-3.5 py-2 text-xs sm:text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition cursor-pointer"
            >
              🐢 អានយឺតៗ (0.7x)
            </button>
          </div>
        </div>

        {/* Pronunciation Tip */}
        <div className="rounded-xl bg-amber-50/90 dark:bg-amber-900/20 border border-amber-200/60 dark:border-amber-800/60 px-4 py-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          💡 <strong>គន្លឹះបញ្ចេញសំឡេង៖</strong> {currentItem.focusTipKm}
        </div>

        {/* Big Microphone Button Area */}
        <div className="flex flex-col items-center gap-3 py-2">
          <div className="relative flex items-center justify-center">
            {isListening && (
              <>
                <span className="absolute h-24 w-24 rounded-full bg-rose-500/30 animate-mic-ring" />
                <span className="absolute h-20 w-20 rounded-full bg-rose-500/20 animate-ping" />
              </>
            )}
            <button
              onClick={handleToggleMic}
              className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full text-white shadow-xl transition-transform active:scale-95 cursor-pointer ${
                isListening
                  ? 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/40'
                  : evaluation?.needsRepeat
                    ? 'bg-gradient-to-br from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-amber-500/35'
                    : 'bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-indigo-500/35'
              }`}
              aria-label={isListening ? 'បញ្ឈប់ការស្តាប់' : 'ចុចនិយាយ'}
            >
              {isListening ? <MicOff className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
            </button>
          </div>

          <div className="text-center min-h-[28px]">
            {isListening ? (
              <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 dark:bg-rose-900/30 px-4 py-1 text-sm font-semibold text-rose-600 dark:text-rose-300">
                <AudioWave active colorClass="bg-rose-500" size="sm" />
                <span>
                  {interimText ? (
                    <span className="font-en text-slate-900 dark:text-white">“{interimText}”</span>
                  ) : (
                    'កំពុងចាប់សំឡេងរបស់អ្នក... សូមនិយាយឥឡូវនេះ!'
                  )}
                </span>
              </div>
            ) : (
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {evaluation?.needsRepeat
                  ? '🔄 ចុចមីក្រូហ្វូនដើម្បី «និយាយតាម AI» ម្តងទៀត!'
                  : 'ចុចមីក្រូហ្វូន រួចអានប្រយោគខាងលើឱ្យឮៗ'}
              </p>
            )}
          </div>

          {!micSupported && (
            <p className="text-xs text-amber-600 dark:text-amber-400 text-center">
              ⚠️ កម្មវិធីរុករកនេះមិនគាំទ្រ Web Speech Mic ទេ។ សូមប្រើ Google Chrome / Edge ឬប្រើប្រអប់វាយសាកល្បងខាងក្រោម។
            </p>
          )}

          {micError && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-900/30 px-4 py-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{micError}</span>
            </div>
          )}
        </div>

        {/* AI Evaluation & Repeat-After-Me Feedback Panel */}
        {evaluation && (
          <div
            className={`rounded-2xl border-2 p-5 space-y-4 transition-all ${
              evaluation.isCorrect
                ? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/75 dark:bg-emerald-950/40'
                : 'border-amber-400 dark:border-amber-600 bg-amber-50/80 dark:bg-amber-950/40'
            }`}
          >
            {/* Verdict Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                    evaluation.isCorrect ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                >
                  {evaluation.isCorrect ? (
                    <CheckCircle2 className="h-7 w-7" />
                  ) : (
                    <XCircle className="h-7 w-7" />
                  )}
                </div>
                <div>
                  <h3
                    className={`text-base sm:text-lg font-bold ${
                      evaluation.isCorrect
                        ? 'text-emerald-900 dark:text-emerald-200'
                        : 'text-amber-950 dark:text-amber-200'
                    }`}
                  >
                    {evaluation.verdictTitleKm}
                  </h3>
                  <p className="font-en text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {evaluation.verdictTitleEn}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className={`rounded-2xl px-4 py-2 text-center font-en ${
                    evaluation.isCorrect
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  <div className="text-xl font-extrabold leading-none">{evaluation.score}%</div>
                  <div className="text-[10px] opacity-90 mt-0.5">ពិន្ទុត្រឹមត្រូវ</div>
                </div>
              </div>
            </div>

            {/* What AI heard */}
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 p-3.5 border border-slate-200/70 dark:border-slate-700">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                អ្វីដែល AI ចាប់បានពីសំឡេងរបស់អ្នក៖
              </div>
              <p className="font-en text-sm sm:text-base font-medium text-slate-900 dark:text-white">
                “{evaluation.transcript}”
              </p>
            </div>

            {/* Word-by-word comparison chips */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold">ការវិភាគពាក្យនីមួយៗ (Word-by-Word):</span>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> ត្រូវ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> ជិតត្រូវ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> ខុស/បាត់
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {evaluation.words.map((w, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3 py-1.5 text-sm font-en font-semibold border ${
                      w.status === 'correct'
                        ? 'bg-emerald-100/90 border-emerald-300 text-emerald-900 dark:bg-emerald-900/50 dark:border-emerald-700 dark:text-emerald-200'
                        : w.status === 'close'
                          ? 'bg-amber-100 border-amber-300 text-amber-950 dark:bg-amber-900/50 dark:border-amber-700 dark:text-amber-200'
                          : 'bg-rose-100 border-rose-300 text-rose-900 dark:bg-rose-900/50 dark:border-rose-700 dark:text-rose-200'
                    }`}
                  >
                    <span>{w.expected}</span>
                    {w.status === 'wrong' && w.spoken && (
                      <span className="ml-1.5 text-[11px] font-normal text-rose-600 dark:text-rose-300">
                        (≠ {w.spoken})
                      </span>
                    )}
                    {w.status === 'missing' && (
                      <span className="ml-1 text-[10px] font-normal text-rose-600 dark:text-rose-300">
                        (បាត់)
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Detailed Khmer Feedback */}
            <div className="space-y-1.5 text-sm text-slate-800 dark:text-slate-200">
              <p>{evaluation.feedbackKm}</p>
              {loadingGemini && (
                <p className="text-xs text-indigo-600 dark:text-indigo-400 animate-pulse">
                  ✨ Gemini AI កំពុងវិភាគគន្លឹះបន្ថែម...
                </p>
              )}
              {geminiTip && (
                <div className="mt-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 p-3 text-xs sm:text-sm text-indigo-900 dark:text-indigo-200">
                  <strong>✨ ដំបូន្មានពិសេសពី Gemini AI៖</strong> {geminiTip}
                </div>
              )}
            </div>

            {/* Repeat-After-Me Coaching Box when wrong */}
            {evaluation.needsRepeat && (
              <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-amber-300 dark:border-amber-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                    <RefreshCw className="h-3.5 w-3.5" />
                    វគ្គកែតម្រូវ៖ និយាយតាម AI (Repeat After Me #{repeatCount})
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    សូមស្តាប់ AI អានយឺតៗ ហើយចុចមីក្រូហ្វូននិយាយតាមម្តងទៀតឱ្យបានពិន្ទុ ≥ 85%!
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      speakVoiceCoaching({
                        isCorrect: false,
                        focusWords: evaluation.words
                          .filter((w) => w.status === 'wrong' || w.status === 'close' || w.status === 'missing')
                          .map((w) => w.expected),
                        targetSentenceEn: currentItem.en,
                        accent: settings.accent,
                        rate: settings.rate,
                        onStart: () => setIsSpeakingAI(true),
                        onEnd: () => setIsSpeakingAI(false),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                    AI ណែនាំខ្មែរ+អង់គ្លេសម្តងទៀត
                  </button>
                  <button
                    onClick={handleToggleMic}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
                  >
                    <Mic className="h-4 w-4" />
                    និយាយតាមឥឡូវ
                  </button>
                </div>
              </div>
            )}

            {/* Next / Retry Navigation */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                onClick={() => {
                  setEvaluation(null);
                  setInterimText('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                សាកល្បងប្រយោគនេះម្តងទៀត
              </button>
              <button
                onClick={handleNext}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  evaluation.isCorrect
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                    : 'bg-slate-800 dark:bg-slate-700 text-white hover:bg-slate-900'
                }`}
              >
                សំណួរបន្ទាប់
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Footer Controls & Text Fallback */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-700">
          <button
            onClick={() => setShowTextTest((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
          >
            <Keyboard className="h-4 w-4" />
            {showTextTest ? 'លាក់ប្រអប់វាយតេស្ត' : 'វាយសាកល្បង (បើមិនប្រើមីក្រូហ្វូន)'}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              className="rounded-xl border border-slate-200 dark:border-slate-600 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              ← មុន
            </button>
            <button
              onClick={handleNext}
              className="rounded-xl border border-slate-200 dark:border-slate-600 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              បន្ទាប់ →
            </button>
          </div>
        </div>

        {showTextTest && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typedTest.trim()) {
                handleEvaluate(typedTest.trim());
              }
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={typedTest}
              onChange={(e) => setTypedTest(e.target.value)}
              placeholder="វាយប្រយោគអង់គ្លេសដើម្បីសាកល្បងប្រព័ន្ធពិនិត្យ និងកែតម្រូវរបស់ AI..."
              className="font-en flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
            >
              ពិនិត្យជាមួយ AI
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
