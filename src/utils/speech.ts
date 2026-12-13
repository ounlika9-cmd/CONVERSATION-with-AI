// Web Speech API (TTS + STT), Bilingual Khmer/English Voice Coach & Web Audio SFX

export interface SpeakOptions {
  accent?: 'en-US' | 'en-GB';
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let currentAudio: HTMLAudioElement | null = null;
let playbackSessionId = 0;
const khmerAudioCache = new Map<string, string>();

export function initVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve([]);
      return;
    }
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      cachedVoices = voices;
      resolve(voices);
      return;
    }
    window.speechSynthesis.onvoiceschanged = () => {
      cachedVoices = window.speechSynthesis.getVoices();
      resolve(cachedVoices);
    };
    setTimeout(() => {
      cachedVoices = window.speechSynthesis.getVoices();
      resolve(cachedVoices);
    }, 600);
  });
}

function pickBestEnglishVoice(accent: 'en-US' | 'en-GB'): SpeechSynthesisVoice | null {
  const voices =
    cachedVoices.length > 0
      ? cachedVoices
      : typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices()
        : [];

  if (!voices.length) return null;

  const preferredNames =
    accent === 'en-GB'
      ? ['Google UK English Female', 'Google UK English Male', 'Microsoft Sonia', 'Microsoft Libby', 'Daniel', 'Martha']
      : ['Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Guy', 'Samantha', 'Alex'];

  for (const name of preferredNames) {
    const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (match) return match;
  }

  const exactLang = voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase());
  if (exactLang) return exactLang;

  const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return anyEn || null;
}

function pickBestKhmerVoice(): SpeechSynthesisVoice | null {
  const voices =
    cachedVoices.length > 0
      ? cachedVoices
      : typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices()
        : [];

  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('km')) ||
    voices.find((v) => v.name.toLowerCase().includes('khmer')) ||
    null
  );
}

export function stopSpeaking(): void {
  playbackSessionId += 1;
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function pauseMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function playEnglishUtterance(
  text: string,
  accent: 'en-US' | 'en-GB',
  rate: number,
  sessionId: number
): Promise<void> {
  return new Promise((resolve) => {
    if (
      sessionId !== playbackSessionId ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      resolve();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent;
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voice = pickBestEnglishVoice(accent);
    if (voice) utterance.voice = voice;

    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };

    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  });
}

async function fetchKhmerAudioUrl(text: string): Promise<string | null> {
  const cached = khmerAudioCache.get(text);
  if (cached) return cached;

  try {
    const res = await fetch(`/api/tts?lang=km&q=${encodeURIComponent(text)}`);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size < 100) return null;
    const objectUrl = URL.createObjectURL(blob);
    khmerAudioCache.set(text, objectUrl);
    return objectUrl;
  } catch {
    return null;
  }
}

async function playKhmerUtterance(text: string, sessionId: number): Promise<void> {
  if (sessionId !== playbackSessionId || typeof window === 'undefined') return;

  // Primary: real Khmer MP3 audio from /api/tts (works on all browsers even without OS Khmer TTS)
  const audioUrl = await fetchKhmerAudioUrl(text);
  if (sessionId !== playbackSessionId) return;

  if (audioUrl) {
    await new Promise<void>((resolve) => {
      const audio = new Audio(audioUrl);
      currentAudio = audio;
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          if (currentAudio === audio) currentAudio = null;
          resolve();
        }
      };
      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    });
    return;
  }

  // Fallback: native OS Khmer SpeechSynthesis voice if installed
  const kmVoice = pickBestKhmerVoice();
  if (kmVoice && 'speechSynthesis' in window) {
    await new Promise<void>((resolve) => {
      if (sessionId !== playbackSessionId) {
        resolve();
        return;
      }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'km-KH';
      u.voice = kmVoice;
      u.rate = 1.0;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    });
  }
}

export function speakText(text: string, options: SpeakOptions = {}): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onError?.('កម្មវិធីរុករករបស់អ្នកមិនគាំទ្រសំឡេងនិយាយ (Speech Synthesis) ទេ។');
    return;
  }

  stopSpeaking();
  const sessionId = playbackSessionId;
  const utterance = new SpeechSynthesisUtterance(text);
  const accent = options.accent || 'en-US';
  utterance.lang = accent;
  utterance.rate = options.rate ?? 1.0;
  utterance.pitch = 1.0;

  const voice = pickBestEnglishVoice(accent);
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onstart = () => {
    if (sessionId === playbackSessionId) options.onStart?.();
  };
  utterance.onend = () => {
    if (sessionId === playbackSessionId) options.onEnd?.();
  };
  utterance.onerror = (e) => {
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      options.onError?.(e.error);
    }
    if (sessionId === playbackSessionId) options.onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
}

/**
 * Speak feedback first, then automatically read the target sentence slowly for "Repeat After Me"
 */
export function speakCorrectionSequence(
  introEn: string,
  targetSentenceEn: string,
  options: SpeakOptions = {}
): void {
  stopSpeaking();
  const sessionId = playbackSessionId;
  const accent = options.accent || 'en-US';
  const baseRate = options.rate ?? 0.95;

  (async () => {
    options.onStart?.();
    await playEnglishUtterance(introEn, accent, Math.min(baseRate, 1.0), sessionId);
    if (sessionId !== playbackSessionId) return;
    await pauseMs(220);
    await playEnglishUtterance(targetSentenceEn, accent, Math.max(0.78, baseRate * 0.85), sessionId);
    if (sessionId === playbackSessionId) options.onEnd?.();
  })();
}

export interface VoiceCoachingOptions {
  isCorrect: boolean;
  focusWords: string[];
  targetSentenceEn: string;
  accent?: 'en-US' | 'en-GB';
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * Speaks bilingual Khmer + English AI voice coaching:
 * - Always gives warm Khmer guidance (via /api/tts MP3 or OS Khmer voice)
 * - Paired with clear English pronunciation & English encouragement
 */
export function speakVoiceCoaching(opts: VoiceCoachingOptions): void {
  stopSpeaking();
  const sessionId = playbackSessionId;
  const accent = opts.accent || 'en-US';
  const baseRate = opts.rate ?? 0.95;

  (async () => {
    opts.onStart?.();

    if (opts.isCorrect) {
      await playKhmerUtterance('ល្អណាស់! អ្នកនិយាយបានត្រឹមត្រូវ និងច្បាស់ល្អ!', sessionId);
      if (sessionId !== playbackSessionId) return;
      await pauseMs(160);
      await playEnglishUtterance('Great job! Very clear and natural!', accent, baseRate, sessionId);
    } else {
      const focusSample = opts.focusWords.slice(0, 2);

      // 1. Khmer gentle correction intro
      const kmIntro =
        focusSample.length > 0
          ? 'មិនអីទេ! សូមប្រយ័ត្នការបញ្ចេញសំឡេងពាក្យនេះ៖'
          : 'ជិតត្រូវហើយ! សូមស្តាប់គំរូម្តងទៀត៖';
      await playKhmerUtterance(kmIntro, sessionId);
      if (sessionId !== playbackSessionId) return;
      await pauseMs(140);

      // 2. English tricky words slowly (if any)
      if (focusSample.length > 0) {
        await playEnglishUtterance(focusSample.join(', '), accent, 0.78, sessionId);
        if (sessionId !== playbackSessionId) return;
        await pauseMs(200);
      }

      // 3. English clear model sentence slowly
      await playEnglishUtterance('Listen carefully:', accent, Math.min(baseRate, 0.96), sessionId);
      if (sessionId !== playbackSessionId) return;
      await pauseMs(120);
      await playEnglishUtterance(
        opts.targetSentenceEn,
        accent,
        Math.max(0.78, baseRate * 0.85),
        sessionId
      );
      if (sessionId !== playbackSessionId) return;
      await pauseMs(220);

      // 4. Bilingual retry invitation (Khmer + English)
      await playKhmerUtterance('តោះសាកល្បងនិយាយម្តងទៀតទៅមើល!', sessionId);
      if (sessionId !== playbackSessionId) return;
      await pauseMs(140);
      await playEnglishUtterance(
        "Let's try saying it one more time!",
        accent,
        Math.min(baseRate, 0.98),
        sessionId
      );
    }

    if (sessionId === playbackSessionId) {
      opts.onEnd?.();
    }
  })();
}

/**
 * Plays a short bilingual sample in Settings so user can test both Khmer & English voices
 */
export function speakBilingualSample(accent: 'en-US' | 'en-GB', rate: number): void {
  stopSpeaking();
  const sessionId = playbackSessionId;
  (async () => {
    await playKhmerUtterance('សួស្តី! ខ្ញុំជាគ្រូបង្វឹកសន្ទនា AI របស់អ្នក។ តោះហ្វឹកហាត់និយាយជាមួយគ្នា!', sessionId);
    if (sessionId !== playbackSessionId) return;
    await pauseMs(180);
    await playEnglishUtterance(
      "Hello! I am your AI English speaking coach. Let's practice together!",
      accent,
      rate,
      sessionId
    );
  })();
}

// Speech-to-Text (SpeechRecognition)
interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface ListeningCallbacks {
  accent?: 'en-US' | 'en-GB';
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onFinal?: (transcript: string) => void;
  onError?: (messageKm: string) => void;
  onEnd?: () => void;
}

export interface ListeningController {
  stop: () => void;
  abort: () => void;
}

export function startListening(callbacks: ListeningCallbacks): ListeningController | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError?.(
      'កម្មវិធីរុករកនេះមិនគាំទ្រការចាប់សំឡេងដោយផ្ទាល់ទេ។ សូមប្រើ Google Chrome ឬ Microsoft Edge ឬប្រើប្រអប់វាយសាកល្បងខាងក្រោម។'
    );
    return null;
  }

  stopSpeaking();

  const recognition = new Ctor();
  recognition.lang = callbacks.accent || 'en-US';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';
  let lastInterim = '';
  let deliveredFinal = false;

  recognition.onstart = () => {
    callbacks.onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript || '';
      if (result.isFinal) {
        finalTranscript += (finalTranscript ? ' ' : '') + text.trim();
      } else {
        interim += text;
      }
    }
    if (interim.trim()) {
      lastInterim = interim.trim();
      callbacks.onInterim?.((finalTranscript + ' ' + lastInterim).trim());
    } else if (finalTranscript.trim()) {
      callbacks.onInterim?.(finalTranscript.trim());
    }
  };

  recognition.onerror = (event) => {
    const map: Record<string, string> = {
      'not-allowed': 'សូមអនុញ្ញាតសិទ្ធិប្រើមីក្រូហ្វូន (Allow Microphone) នៅក្នុងកម្មវិធីរុករករបស់អ្នក។',
      'no-speech': 'មិនឮសំឡេងនិយាយទេ។ សូមចុចមីក្រូហ្វូនហើយសាកល្បងនិយាយឱ្យច្បាស់ម្តងទៀត។',
      'audio-capture': 'រកមិនឃើញមីក្រូហ្វូននៅលើឧបករណ៍នេះទេ។ សូមពិនិត្យមីក្រូហ្វូនរបស់អ្នក។',
      network: 'មានបញ្ហាអ៊ីនធឺណិតក្នុងការចាប់សំឡេង។ សូមពិនិត្យការភ្ជាប់អ៊ីនធឺណិត។',
      aborted: '',
    };
    const msg = map[event.error] ?? `មានបញ្ហាចាប់សំឡេង (${event.error})។ សូមសាកល្បងម្តងទៀត។`;
    if (msg) callbacks.onError?.(msg);
  };

  recognition.onend = () => {
    const combined = (finalTranscript || lastInterim).trim();
    if (combined && !deliveredFinal) {
      deliveredFinal = true;
      callbacks.onFinal?.(combined);
    }
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    callbacks.onError?.('មិនអាចចាប់ផ្តើមមីក្រូហ្វូនបានទេ។ សូមសាកល្បងម្តងទៀត។');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    },
  };
}

// Lightweight Web Audio feedback chimes
export function playSoundEffect(type: 'start' | 'success' | 'retry' | 'complete', enabled = true): void {
  if (!enabled || typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, start: number, dur: number, gainPeak = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (type === 'start') {
      playNote(523.25, now, 0.11, 0.06);
    } else if (type === 'success') {
      playNote(523.25, now, 0.14, 0.08);
      playNote(659.25, now + 0.1, 0.16, 0.08);
      playNote(783.99, now + 0.2, 0.28, 0.09);
    } else if (type === 'retry') {
      playNote(392.0, now, 0.14, 0.07);
      playNote(329.63, now + 0.13, 0.22, 0.07);
    } else if (type === 'complete') {
      playNote(523.25, now, 0.12, 0.08);
      playNote(659.25, now + 0.1, 0.12, 0.08);
      playNote(783.99, now + 0.2, 0.14, 0.08);
      playNote(1046.5, now + 0.32, 0.35, 0.1);
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // AudioContext blocked or unsupported
  }
}
