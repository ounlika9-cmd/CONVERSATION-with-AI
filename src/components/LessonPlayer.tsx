import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Keyboard,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import { LEVEL_META } from '../data';
import { DialogueTurn, Lesson, SpeechEvaluationResult, VoiceSettings } from '../types';
import { evaluateSpokenSentence } from '../utils/evaluator';
import {
  isSpeechRecognitionSupported,
  ListeningController,
  playSoundEffect,
  speakCorrectionSequence,
  speakText,
  startListening,
  stopSpeaking,
} from '../utils/speech';
import { AudioWave } from './AudioWave';

interface LessonPlayerProps {
  lesson: Lesson;
  savedStep?: number;
  settings: VoiceSettings;
  onBack: () => void;
  onStepChange: (lessonId: string, step: number) => void;
  onCompleteLesson: (lessonId: string, earnedXp: number) => void;
  onRecordSpokenTurn: () => void;
  onGoToLessonTest: (lesson: Lesson) => void;
}

function getNextUserStep(dialogue: DialogueTurn[], fromIndex: number): number {
  for (let i = Math.max(0, fromIndex); i < dialogue.length; i++) {
    if (dialogue[i].speaker === 'user') return i;
  }
  return dialogue.length;
}

function resolveInitialState(dialogue: DialogueTurn[], savedStep?: number): {
  step: number;
  finished: boolean;
} {
  if (savedStep !== undefined && savedStep >= dialogue.length) {
    return { step: Math.max(0, dialogue.length - 1), finished: true };
  }
  const firstUser = getNextUserStep(dialogue, 0);
  if (savedStep === undefined || savedStep <= firstUser) {
    return { step: Math.min(firstUser, dialogue.length - 1), finished: false };
  }
  const snapped = getNextUserStep(dialogue, savedStep);
  if (snapped >= dialogue.length) {
    return { step: Math.max(0, dialogue.length - 1), finished: true };
  }
  return { step: snapped, finished: false };
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  savedStep,
  settings,
  onBack,
  onStepChange,
  onCompleteLesson,
  onRecordSpokenTurn,
  onGoToLessonTest,
}) => {
  const initialState = resolveInitialState(lesson.dialogue, savedStep);
  const firstUserStep = getNextUserStep(lesson.dialogue, 0);

  const [subTab, setSubTab] = useState<'vocab' | 'dialogue'>('dialogue');
  const [showKhmer, setShowKhmer] = useState(settings.showKhmerDefault);
  const [currentStep, setCurrentStep] = useState<number>(initialState.step);
  const [lessonFinished, setLessonFinished] = useState<boolean>(initialState.finished);
  const [resumedBanner, setResumedBanner] = useState<boolean>(
    !initialState.finished && initialState.step > firstUserStep
  );

  const [isSpeakingAI, setIsSpeakingAI] = useState(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [micError, setMicError] = useState('');
  const [evaluation, setEvaluation] = useState<SpeechEvaluationResult | null>(null);
  const [showTextInput, setShowTextInput] = useState(false);
  const [typedInput, setTypedInput] = useState('');

  const listenerRef = useRef<ListeningController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const levelMeta = LEVEL_META[lesson.level];
  const visibleTurns = lessonFinished
    ? lesson.dialogue
    : lesson.dialogue.slice(0, currentStep + 1);
  const activeTurn = lesson.dialogue[currentStep];
  const precedingAiTurn =
    currentStep > 0 && lesson.dialogue[currentStep - 1]?.speaker === 'ai'
      ? lesson.dialogue[currentStep - 1]
      : null;
  const micSupported = isSpeechRecognitionSupported();

  // Sync if user switches to a different lesson while mounted
  useEffect(() => {
    const next = resolveInitialState(lesson.dialogue, savedStep);
    setCurrentStep(next.step);
    setLessonFinished(next.finished);
    setResumedBanner(!next.finished && next.step > getNextUserStep(lesson.dialogue, 0));
    setEvaluation(null);
    setInterimText('');
    setTypedInput('');
    setMicError('');
  }, [lesson.id]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      listenerRef.current?.abort();
    };
  }, []);

  // Auto-speak the AI prompt turn whenever we arrive at a new dialogue pair
  useEffect(() => {
    if (subTab !== 'dialogue' || lessonFinished || !activeTurn) return;
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });

    const aiTurnToSpeak =
      activeTurn.speaker === 'ai' ? activeTurn : precedingAiTurn;

    if (aiTurnToSpeak && settings.autoSpeakAI) {
      const timer = setTimeout(() => {
        handleSpeak(aiTurnToSpeak.en, aiTurnToSpeak.id, settings.rate);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [currentStep, subTab, lessonFinished, lesson.id]);

  const handleSpeak = (text: string, id: string, rate = settings.rate) => {
    setSpeakingTurnId(id);
    speakText(text, {
      accent: settings.accent,
      rate,
      onStart: () => setIsSpeakingAI(true),
      onEnd: () => {
        setIsSpeakingAI(false);
        setSpeakingTurnId(null);
      },
      onError: () => {
        setIsSpeakingAI(false);
        setSpeakingTurnId(null);
      },
    });
  };

  const advanceStep = () => {
    stopSpeaking();
    listenerRef.current?.abort();
    setIsListening(false);
    setEvaluation(null);
    setInterimText('');
    setTypedInput('');
    setMicError('');
    setResumedBanner(false);

    const nextUserIdx = getNextUserStep(lesson.dialogue, currentStep + 1);
    if (nextUserIdx < lesson.dialogue.length) {
      setCurrentStep(nextUserIdx);
      onStepChange(lesson.id, nextUserIdx);
    } else {
      setLessonFinished(true);
      onStepChange(lesson.id, lesson.dialogue.length);
      playSoundEffect('complete', settings.soundEffects);
      onCompleteLesson(lesson.id, 60);
    }
  };

  const handleEvaluateUserSpeech = (spoken: string) => {
    if (!activeTurn || activeTurn.speaker !== 'user') return;
    onRecordSpokenTurn();
    setResumedBanner(false);

    const result = evaluateSpokenSentence(spoken, activeTurn.en, activeTurn.pronunciationTipKm);
    setEvaluation(result);

    if (result.isCorrect) {
      playSoundEffect('success', settings.soundEffects);
      if (settings.autoSpeakAI) {
        speakText('Excellent! Very clear!', {
          accent: settings.accent,
          rate: settings.rate,
        });
      }
    } else {
      playSoundEffect('retry', settings.soundEffects);
      if (settings.autoSpeakAI) {
        setSpeakingTurnId('repeat-coach');
        speakCorrectionSequence(result.repeatPromptEn, activeTurn.en, {
          accent: settings.accent,
          rate: settings.rate,
          onStart: () => setIsSpeakingAI(true),
          onEnd: () => {
            setIsSpeakingAI(false);
            setSpeakingTurnId(null);
          },
        });
      }
    }
  };

  const toggleMic = () => {
    if (isListening) {
      listenerRef.current?.stop();
      setIsListening(false);
      return;
    }

    stopSpeaking();
    setMicError('');
    setInterimText('');
    playSoundEffect('start', settings.soundEffects);

    listenerRef.current = startListening({
      accent: settings.accent,
      onStart: () => setIsListening(true),
      onInterim: (txt) => setInterimText(txt),
      onFinal: (finalTxt) => {
        setInterimText(finalTxt);
        handleEvaluateUserSpeech(finalTxt);
      },
      onError: (msgKm) => setMicError(msgKm),
      onEnd: () => setIsListening(false),
    });
  };

  const handleRestartDialogue = () => {
    stopSpeaking();
    listenerRef.current?.abort();
    const startStep = Math.min(firstUserStep, lesson.dialogue.length - 1);
    setCurrentStep(startStep);
    setLessonFinished(false);
    setResumedBanner(false);
    setEvaluation(null);
    setInterimText('');
    setTypedInput('');
    setMicError('');
    onStepChange(lesson.id, startStep);
  };

  const totalPairs = lesson.dialogue.filter((t) => t.speaker === 'user').length;
  const currentPairNumber = lessonFinished
    ? totalPairs
    : lesson.dialogue.slice(0, currentStep + 1).filter((t) => t.speaker === 'user').length;

  return (
    <div className="space-y-5 pb-10">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              stopSpeaking();
              onBack();
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
            title="ត្រឡប់ក្រោយ"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${levelMeta.badgeClass}`}>
                {lesson.levelLabelKm}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                ដៃគូសន្ទនា AI: {lesson.aiPersonaName} ({lesson.aiPersonaRoleKm})
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {lesson.titleKm}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(currentStep > firstUserStep || lessonFinished) && (
            <button
              onClick={handleRestartDialogue}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="ចាប់ផ្តើមសន្ទនាពីជុំទី ១ ឡើងវិញ"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              ចាប់ផ្តើមពីដំបូង
            </button>
          )}
          <button
            onClick={() => setShowKhmer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            {showKhmer ? <Eye className="h-4 w-4 text-indigo-500" /> : <EyeOff className="h-4 w-4" />}
            {showKhmer ? 'លាក់បកប្រែខ្មែរ' : 'បង្ហាញបកប្រែខ្មែរ'}
          </button>
          <button
            onClick={() => onGoToLessonTest(lesson)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition cursor-pointer"
          >
            <Mic className="h-4 w-4" />
            ទៅតេស្តនិយាយ
          </button>
        </div>
      </div>

      {/* Sub-navigation: Vocabulary vs Roleplay Dialogue */}
      <div className="flex gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1.5">
        <button
          onClick={() => setSubTab('dialogue')}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition cursor-pointer ${
            subTab === 'dialogue'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          វគ្គសន្ទនាផ្ទាល់ជាមួយ AI ({lesson.dialogue.length} ជុំ)
        </button>
        <button
          onClick={() => setSubTab('vocab')}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition cursor-pointer ${
            subTab === 'vocab'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          ពាក្យគន្លឹះ និងការបញ្ចេញសំឡេង ({lesson.vocabulary.length})
        </button>
      </div>

      {/* Vocabulary Sub-tab */}
      {subTab === 'vocab' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {lesson.vocabulary.map((item, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-500/50 transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-en text-lg font-bold text-slate-900 dark:text-white">
                    {item.en}
                  </h3>
                  <p className="font-en text-xs text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {item.ipa}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleSpeak(item.en, `vocab-${idx}`, settings.rate)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 transition cursor-pointer"
                    title="ស្តាប់សំឡេង"
                  >
                    {speakingTurnId === `vocab-${idx}` ? (
                      <AudioWave active size="sm" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    onClick={() => handleSpeak(item.en, `vocab-slow-${idx}`, 0.72)}
                    className="rounded-xl border border-slate-200 dark:border-slate-600 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                    title="ស្តាប់យឺតៗ"
                  >
                    0.7x
                  </button>
                </div>
              </div>
              <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                {item.km}
              </p>
              {item.tipKm && (
                <p className="mt-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                  💡 គន្លឹះបញ្ចេញសំឡេង៖ {item.tipKm}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Interactive Voice Dialogue Sub-tab */}
      {subTab === 'dialogue' && (
        <div className="space-y-4">
          {/* Resume Indicator Banner */}
          {resumedBanner && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 px-4 py-2.5 text-xs text-indigo-800 dark:text-indigo-200">
              <span>
                📌 កំពុងបន្តមេរៀនពីកន្លែងដែលអ្នកបានរៀនចុងក្រោយ (វគ្គទី {currentPairNumber} / {totalPairs})
              </span>
              <button
                onClick={handleRestartDialogue}
                className="font-semibold underline hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
              >
                ចាប់ផ្តើមពីដំបូងវិញ
              </button>
            </div>
          )}

          {/* Progress Bar */}
          <div className="flex items-center gap-3 px-1">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                style={{
                  width: `${
                    lessonFinished
                      ? 100
                      : Math.round(((currentStep + 1) / lesson.dialogue.length) * 100)
                  }%`,
                }}
              />
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              ជុំទី {lessonFinished ? lesson.dialogue.length : currentStep + 1} / {lesson.dialogue.length}
            </span>
          </div>

          {/* Chat Conversation History */}
          <div className="space-y-4 rounded-3xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-4 sm:p-6">
            {visibleTurns.map((turn, idx) => {
              const isAI = turn.speaker === 'ai';
              const isCurrent = idx === currentStep && !lessonFinished;
              return (
                <div
                  key={turn.id}
                  className={`flex ${isAI ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-2xl p-4 shadow-sm transition-all ${
                      isAI
                        ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-tl-sm'
                        : isCurrent
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 border-2 border-indigo-400 dark:border-indigo-500 rounded-tr-sm'
                          : 'bg-indigo-600 text-white rounded-tr-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <span
                        className={`text-xs font-bold ${
                          isAI
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : isCurrent
                              ? 'text-indigo-700 dark:text-indigo-300'
                              : 'text-indigo-100'
                        }`}
                      >
                        {isAI ? `🤖 ${lesson.aiPersonaName} (AI)` : `🎙️ វេនរបស់អ្នក (${lesson.userRoleKm})`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleSpeak(turn.en, turn.id, settings.rate)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition cursor-pointer ${
                            !isAI && !isCurrent
                              ? 'bg-white/15 text-white hover:bg-white/25'
                              : 'bg-indigo-50 dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100'
                          }`}
                          title="ស្តាប់សំឡេង"
                        >
                          {speakingTurnId === turn.id ? (
                            <AudioWave active size="sm" colorClass={!isAI && !isCurrent ? 'bg-white' : 'bg-indigo-500'} />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                          <span>ស្តាប់</span>
                        </button>
                        <button
                          onClick={() => handleSpeak(turn.en, `${turn.id}-slow`, 0.74)}
                          className={`rounded-lg px-2 py-1 text-xs font-semibold transition cursor-pointer ${
                            !isAI && !isCurrent
                              ? 'bg-white/15 text-white hover:bg-white/25'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                          }`}
                          title="ស្តាប់ល្បឿនយឺត"
                        >
                          0.7x
                        </button>
                      </div>
                    </div>

                    <p
                      className={`font-en text-base sm:text-[17px] font-semibold leading-relaxed ${
                        !isAI && !isCurrent
                          ? 'text-white'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {turn.en}
                    </p>

                    {turn.ipa && (isCurrent || isAI) && (
                      <p
                        className={`font-en text-xs mt-1 ${
                          !isAI && !isCurrent
                            ? 'text-indigo-200'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {turn.ipa}
                      </p>
                    )}

                    {showKhmer && (
                      <p
                        className={`mt-2 pt-2 border-t text-sm leading-relaxed ${
                          !isAI && !isCurrent
                            ? 'border-white/15 text-indigo-100'
                            : 'border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        🇰🇭 {turn.km}
                      </p>
                    )}

                    {isCurrent && turn.pronunciationTipKm && (
                      <div className="mt-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                        💡 គន្លឹះនិយាយ៖ {turn.pronunciationTipKm}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Direct Voice Speaking Console (No intermediate "វេនខ្ញុំឆ្លើយ" click needed!) */}
          {!lessonFinished && activeTurn && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-md space-y-4">
              {/* Quick Voice Helper Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700/80">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {isSpeakingAI ? (
                    <>
                      <AudioWave active size="sm" />
                      <span className="text-indigo-600 dark:text-indigo-400">
                        {lesson.aiPersonaName} កំពុងនិយាយ... ស្តាប់រួចចុចមីក្រូហ្វូនឆ្លើយភ្លាម!
                      </span>
                    </>
                  ) : evaluation?.needsRepeat ? (
                    <span className="text-amber-700 dark:text-amber-300">
                      🔄 សូមស្តាប់ AI កែតម្រូវ ហើយចុចមីក្រូហ្វូននិយាយតាមម្តងទៀត!
                    </span>
                  ) : (
                    <span>🎙️ វេនរបស់អ្នកឆ្លើយ — ចុចមីក្រូហ្វូននិយាយជាសំឡេងតែម្តង</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {precedingAiTurn && (
                    <button
                      onClick={() => handleSpeak(precedingAiTurn.en, precedingAiTurn.id, settings.rate)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-indigo-500" />
                      ស្តាប់ {lesson.aiPersonaName} ម្តងទៀត
                    </button>
                  )}
                  <button
                    onClick={() => handleSpeak(activeTurn.en, `${activeTurn.id}-model`, 0.85)}
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    ស្តាប់គំរូឆ្លើយ
                  </button>
                </div>
              </div>

              {/* Big Microphone Button */}
              <div className="flex flex-col items-center text-center gap-3 py-1">
                <div className="relative flex items-center justify-center">
                  {isListening && (
                    <>
                      <span className="absolute h-24 w-24 rounded-full bg-rose-500/30 animate-mic-ring" />
                      <span className="absolute h-20 w-20 rounded-full bg-rose-500/20 animate-ping" />
                    </>
                  )}
                  <button
                    onClick={toggleMic}
                    className={`relative z-10 flex h-18 w-18 items-center justify-center rounded-full text-white shadow-lg transition-transform active:scale-95 cursor-pointer ${
                      isListening
                        ? 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/35'
                        : evaluation?.needsRepeat
                          ? 'bg-gradient-to-br from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-amber-500/35'
                          : 'bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-indigo-500/30'
                    }`}
                    aria-label={isListening ? 'បញ្ឈប់ការស្តាប់' : 'ចុចនិយាយឆ្លើយតប'}
                  >
                    {isListening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
                  </button>
                </div>

                <div className="min-h-[24px] text-sm">
                  {isListening ? (
                    <span className="inline-flex items-center gap-2 font-medium text-rose-600 dark:text-rose-400">
                      <AudioWave active colorClass="bg-rose-500" size="sm" />
                      {interimText ? (
                        <span className="font-en text-slate-800 dark:text-slate-200">
                          "{interimText}"
                        </span>
                      ) : (
                        'AI កំពុងស្តាប់សំឡេងរបស់អ្នក... និយាយឥឡូវនេះ!'
                      )}
                    </span>
                  ) : interimText && !evaluation ? (
                    <span className="font-en text-slate-600 dark:text-slate-300">
                      "{interimText}"
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {micSupported
                        ? 'ចុចមីក្រូហ្វូនហើយអានប្រយោគពណ៌ស្វាយខាងលើ — AI នឹងពិនិត្យថាត្រូវ ឬខុសភ្លាមៗ'
                        : 'កម្មវិធីរុករកមិនគាំទ្រមីក្រូហ្វូនទេ — សូមប្រើ Chrome/Edge ឬវាយសាកល្បង'}
                    </span>
                  )}
                </div>

                {micError && (
                  <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-900/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{micError}</span>
                  </div>
                )}
              </div>

              {/* AI Evaluation Result Box */}
              {evaluation && (
                <div
                  className={`rounded-2xl border p-4 space-y-3 ${
                    evaluation.isCorrect
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40'
                      : 'border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {evaluation.isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                      )}
                      <span
                        className={`font-bold text-sm ${
                          evaluation.isCorrect
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        {evaluation.verdictTitleKm}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-bold font-en ${
                        evaluation.isCorrect
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      ភាពត្រឹមត្រូវ {evaluation.score}%
                    </span>
                  </div>

                  {/* Word-by-word visual check */}
                  <div className="flex flex-wrap gap-1.5">
                    {evaluation.words.map((w, i) => (
                      <span
                        key={i}
                        className={`rounded-lg px-2 py-0.5 text-xs font-en font-semibold ${
                          w.status === 'correct'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                            : w.status === 'close'
                              ? 'bg-amber-200 text-amber-900 dark:bg-amber-800/70 dark:text-amber-100'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200 line-through decoration-rose-400'
                        }`}
                        title={
                          w.spoken && w.status !== 'correct'
                            ? `អ្នកនិយាយ៖ ${w.spoken}`
                            : undefined
                        }
                      >
                        {w.expected}
                      </span>
                    ))}
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    {evaluation.feedbackKm}
                  </p>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {evaluation.needsRepeat && (
                      <button
                        onClick={() =>
                          speakCorrectionSequence(evaluation.repeatPromptEn, activeTurn.en, {
                            accent: settings.accent,
                            rate: settings.rate,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        ស្តាប់ AI កែតម្រូវយឺតៗ
                      </button>
                    )}
                    <button
                      onClick={advanceStep}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                        evaluation.isCorrect
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                          : 'border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {evaluation.isCorrect ? 'បន្តជុំបន្ទាប់' : 'រំលងទៅជុំបន្ទាប់'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Optional text fallback for devices without mic */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/70">
                <button
                  onClick={() => setShowTextInput((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  {showTextInput ? 'លាក់ប្រអប់វាយសាកល្បង' : 'វាយសាកល្បង (បើគ្មានមីក្រូហ្វូន)'}
                </button>
                {!evaluation && (
                  <button
                    onClick={advanceStep}
                    className="text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    រំលងជុំនេះ →
                  </button>
                )}
              </div>

              {showTextInput && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (typedInput.trim()) {
                      handleEvaluateUserSpeech(typedInput.trim());
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={typedInput}
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder="វាយប្រយោគភាសាអង់គ្លេសសាកល្បងនៅទីនេះ..."
                    className="font-en flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
                  >
                    ពិនិត្យ
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Lesson Completed Celebration Card */}
          {lessonFinished && (
            <div className="rounded-3xl border border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/60 dark:to-teal-950/60 p-6 sm:p-8 text-center space-y-4 shadow-md">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                <Trophy className="h-8 w-8" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-emerald-900 dark:text-emerald-200">
                អបអរសាទរ! អ្នកបានបញ្ចប់មេរៀនសន្ទនានេះហើយ (+60 XP)
              </h3>
              <p className="text-sm text-emerald-800 dark:text-emerald-300 max-w-md mx-auto">
                ឥឡូវនេះសាកល្បងធ្វើតេស្តនិយាយជាមួយ AI ដើម្បីវាស់ភាពច្បាស់លាស់នៃការបញ្ចេញសំឡេងរបស់អ្នក!
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  onClick={() => onGoToLessonTest(lesson)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-700 transition cursor-pointer"
                >
                  <Mic className="h-4 w-4" />
                  ចាប់ផ្តើមតេស្តនិយាយមេរៀននេះ
                </button>
                <button
                  onClick={handleRestartDialogue}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 transition cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  ហ្វឹកហាត់ម្តងទៀត
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
