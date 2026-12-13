import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { FREE_CHAT_SCENARIOS, FreeChatScenario, LEVEL_META } from '../data';
import { FreeChatMessage, VoiceSettings } from '../types';
import { generateAiChatTurn } from '../utils/aiTutor';
import {
  ListeningController,
  playSoundEffect,
  speakText,
  startListening,
  stopSpeaking,
} from '../utils/speech';
import { AudioWave } from './AudioWave';

interface AiFreeChatViewProps {
  settings: VoiceSettings;
  onRecordSpokenTurn: () => void;
  onOpenSettings: () => void;
}

export const AiFreeChatView: React.FC<AiFreeChatViewProps> = ({
  settings,
  onRecordSpokenTurn,
  onOpenSettings,
}) => {
  const [scenario, setScenario] = useState<FreeChatScenario>(FREE_CHAT_SCENARIOS[0]);
  const [messages, setMessages] = useState<FreeChatMessage[]>([
    {
      id: 'init-0',
      sender: 'ai',
      en: FREE_CHAT_SCENARIOS[0].starterEn,
      km: FREE_CHAT_SCENARIOS[0].starterKm,
      timestamp: Date.now(),
    },
  ]);

  const [showKhmer, setShowKhmer] = useState(settings.showKhmerDefault);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [typedMessage, setTypedMessage] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [micError, setMicError] = useState('');
  const [repeatTarget, setRepeatTarget] = useState<string | null>(null);

  const listenerRef = useRef<ListeningController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
      listenerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const handleSelectScenario = (next: FreeChatScenario) => {
    stopSpeaking();
    listenerRef.current?.abort();
    setScenario(next);
    setRepeatTarget(null);
    setMicError('');
    setInterimText('');
    const starter: FreeChatMessage = {
      id: `init-${Date.now()}`,
      sender: 'ai',
      en: next.starterEn,
      km: next.starterKm,
      timestamp: Date.now(),
    };
    setMessages([starter]);
    if (settings.autoSpeakAI) {
      handleSpeak(next.starterEn, starter.id, settings.rate);
    }
  };

  const handleSpeak = (text: string, id: string, rate = settings.rate) => {
    setSpeakingId(id);
    speakText(text, {
      accent: settings.accent,
      rate,
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const handleSendUserTurn = async (text: string) => {
    const clean = text.trim();
    if (!clean || isThinking) return;

    setTypedMessage('');
    setInterimText('');
    setMicError('');
    onRecordSpokenTurn();

    const userMsgId = `u-${Date.now()}`;
    const provisionalUserMsg: FreeChatMessage = {
      id: userMsgId,
      sender: 'user',
      en: clean,
      km: '',
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, provisionalUserMsg];
    setMessages(nextHistory);
    setIsThinking(true);

    const aiResponse = await generateAiChatTurn(clean, messages, scenario, settings);

    const aiMsgId = `ai-${Date.now()}`;
    const updatedUserMsg: FreeChatMessage = {
      ...provisionalUserMsg,
      correction: aiResponse.correction,
    };

    const aiMsg: FreeChatMessage = {
      id: aiMsgId,
      sender: 'ai',
      en: aiResponse.replyEn,
      km: aiResponse.replyKm,
      timestamp: Date.now(),
    };

    setMessages((prev) =>
      prev.map((m) => (m.id === userMsgId ? updatedUserMsg : m)).concat(aiMsg)
    );
    setIsThinking(false);

    if (!aiResponse.correction.isNatural) {
      setRepeatTarget(aiResponse.correction.improvedEn);
      playSoundEffect('retry', settings.soundEffects);
    } else {
      setRepeatTarget(null);
      playSoundEffect('success', settings.soundEffects);
    }

    if (settings.autoSpeakAI) {
      handleSpeak(aiResponse.replyEn, aiMsgId, settings.rate);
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
        setInterimText('');
        handleSendUserTurn(finalTxt);
      },
      onError: (msg) => setMicError(msg),
      onEnd: () => setIsListening(false),
    });
  };

  const hasGemini = Boolean(settings.geminiApiKey.trim());

  return (
    <div className="space-y-5 pb-10">
      {/* Header & Scenario Switcher */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-900/40 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                {hasGemini ? 'Gemini AI Mode (សន្ទនាសេរីពេញលេញ)' : 'Built-in Smart AI Mode (ប្រើឥតគិតថ្លៃ)'}
              </span>
              {!hasGemini && (
                <button
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" />
                  ភ្ជាប់ Gemini API Key
                </button>
              )}
            </div>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              ជជែកសន្ទនាផ្ទាល់ជាមួយ AI Voice Partner
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              និយាយឆ្លើយឆ្លងជាភាសាអង់គ្លេសដោយសេរី — AI ឆ្លើយជាសំឡេង បកប្រែជាខ្មែរ និងជួយកែវេយ្យាករណ៍ភ្លាមៗ!
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowKhmer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              {showKhmer ? <Eye className="h-4 w-4 text-indigo-500" /> : <EyeOff className="h-4 w-4" />}
              {showKhmer ? 'លាក់ខ្មែរ' : 'បង្ហាញខ្មែរ'}
            </button>
            <button
              onClick={() => handleSelectScenario(scenario)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              title="ចាប់ផ្តើមសន្ទនាថ្មី"
            >
              <RotateCcw className="h-4 w-4" />
              ចាប់ផ្តើមថ្មី
            </button>
          </div>
        </div>

        {/* Scenario Cards */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-2 border-t border-slate-100 dark:border-slate-700">
          {FREE_CHAT_SCENARIOS.map((sc) => {
            const active = sc.id === scenario.id;
            const meta = LEVEL_META[sc.level];
            return (
              <button
                key={sc.id}
                onClick={() => handleSelectScenario(sc)}
                className={`rounded-2xl p-3.5 text-left border transition cursor-pointer ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/50 shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}>
                    {meta.labelKm} ({sc.level})
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    🤖 {sc.aiName}
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  {sc.titleKm}
                </div>
                <div className="font-en text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {sc.titleEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Stream */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-4 sm:p-6 space-y-4 min-h-[340px] max-h-[520px] overflow-y-auto">
        {messages.map((msg) => {
          const isAI = msg.sender === 'ai';
          return (
            <div key={msg.id} className={`flex flex-col ${isAI ? 'items-start' : 'items-end'} gap-2`}>
              <div
                className={`max-w-[92%] sm:max-w-[82%] rounded-2xl p-4 shadow-sm ${
                  isAI
                    ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-tl-sm'
                    : 'bg-indigo-600 text-white rounded-tr-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <span
                    className={`text-xs font-bold ${
                      isAI ? 'text-indigo-600 dark:text-indigo-400' : 'text-indigo-100'
                    }`}
                  >
                    {isAI ? `🤖 ${scenario.aiName} (${scenario.level})` : '🎙️ អ្នក (You)'}
                  </span>
                  {isAI && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSpeak(msg.en, msg.id, settings.rate)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 dark:bg-slate-700 px-2 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 transition cursor-pointer"
                      >
                        {speakingId === msg.id ? (
                          <AudioWave active size="sm" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        ស្តាប់
                      </button>
                      <button
                        onClick={() => handleSpeak(msg.en, `${msg.id}-slow`, 0.74)}
                        className="rounded-lg bg-slate-100 dark:bg-slate-700 px-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition cursor-pointer"
                      >
                        0.7x
                      </button>
                    </div>
                  )}
                </div>

                <p
                  className={`font-en text-sm sm:text-base font-medium leading-relaxed ${
                    isAI ? 'text-slate-900 dark:text-white' : 'text-white'
                  }`}
                >
                  {msg.en}
                </p>

                {isAI && showKhmer && msg.km && (
                  <p className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    🇰🇭 {msg.km}
                  </p>
                )}
              </div>

              {/* AI Coach Grammar & Pronunciation Feedback beneath user's bubble */}
              {!isAI && msg.correction && (
                <div
                  className={`max-w-[92%] sm:max-w-[82%] rounded-2xl border p-3.5 text-xs space-y-1.5 ${
                    msg.correction.isNatural
                      ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                      : 'border-amber-200 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {msg.correction.isNatural ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>AI ពិនិត្យ៖ ល្អណាស់! ធម្មជាតិ និងត្រឹមត្រូវ</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <span>AI កែតម្រូវឱ្យកាន់តែធម្មជាតិ៖</span>
                      </>
                    )}
                  </div>
                  <p>{msg.correction.explanationKm}</p>
                  {!msg.correction.isNatural && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 dark:bg-slate-900/70 px-3 py-2 border border-amber-200/80 dark:border-amber-800/70 mt-1">
                      <span className="font-en font-semibold text-slate-900 dark:text-white">
                        “{msg.correction.improvedEn}”
                      </span>
                      <button
                        onClick={() => handleSpeak(msg.correction!.improvedEn, `corr-${msg.id}`, 0.85)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-600 transition cursor-pointer"
                      >
                        <Volume2 className="h-3 w-3" />
                        ស្តាប់ និងនិយាយតាម
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {isThinking && (
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 pl-2">
            <AudioWave active size="sm" />
            <span>{scenario.aiName} កំពុងគិត និងបកប្រែចម្លើយ...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Repeat suggestion banner when AI suggested a correction */}
      {repeatTarget && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-950 dark:text-amber-200">
            <strong>💡 ហ្វឹកហាត់និយាយតាមប្រយោគកែតម្រូវ៖</strong>{' '}
            <span className="font-en font-semibold">“{repeatTarget}”</span>
          </div>
          <button
            onClick={() => handleSpeak(repeatTarget, 'repeat-banner', 0.82)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 transition cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" />
            ស្តាប់គំរូយឺតៗ
          </button>
        </div>
      )}

      {/* Suggested Replies Helper */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          💬 គំរូប្រយោគជំនួយ (ចុចដើម្បីប្រើ ឬអាននិយាយតាមមីក្រូហ្វូន)៖
        </div>
        <div className="flex flex-wrap gap-2">
          {scenario.suggestedReplies.map((s, idx) => (
            <button
              key={idx}
              onClick={() => handleSendUserTurn(s.en)}
              disabled={isThinking}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-left hover:border-indigo-400 dark:hover:border-indigo-500 transition cursor-pointer max-w-md"
            >
              <div className="font-en text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                {s.en}
              </div>
              {showKhmer && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {s.km}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Voice & Text Input Dock */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-md space-y-3">
        {micError && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-900/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{micError}</span>
          </div>
        )}

        {isListening && (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 py-2 px-4 text-xs font-semibold text-rose-600 dark:text-rose-300">
            <AudioWave active colorClass="bg-rose-500" size="sm" />
            <span>
              {interimText ? (
                <span className="font-en text-slate-900 dark:text-white">“{interimText}”</span>
              ) : (
                'កំពុងស្តាប់... និយាយជាភាសាអង់គ្លេសឥឡូវនេះ!'
              )}
            </span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendUserTurn(typedMessage);
          }}
          className="flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={handleToggleMic}
            className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-md transition active:scale-95 cursor-pointer ${
              isListening
                ? 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/30'
                : 'bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-indigo-500/25'
            }`}
            title={isListening ? 'បញ្ឈប់មីក្រូហ្វូន' : 'និយាយដោយប្រើមីក្រូហ្វូន'}
          >
            {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <input
            type="text"
            value={typedMessage}
            onChange={(e) => setTypedMessage(e.target.value)}
            placeholder="ចុចមីក្រូហ្វូនដើម្បីនិយាយ ឬវាយភាសាអង់គ្លេសនៅទីនេះ..."
            className="font-en flex-1 rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!typedMessage.trim() || isThinking}
            className="inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 transition cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">ផ្ញើ</span>
          </button>
        </form>
      </div>
    </div>
  );
};
