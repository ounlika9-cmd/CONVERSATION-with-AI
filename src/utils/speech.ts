// Web Speech API (TTS + STT) & Web Audio Sound Effects

export interface SpeakOptions {
  accent?: 'en-US' | 'en-GB';
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
}

let cachedVoices: SpeechSynthesisVoice[] = [];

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
  const voices = cachedVoices.length > 0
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
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text: string, options: SpeakOptions = {}): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onError?.('កម្មវិធីរុករករបស់អ្នកមិនគាំទ្រសំឡេងនិយាយ (Speech Synthesis) ទេ។');
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const accent = options.accent || 'en-US';
  utterance.lang = accent;
  utterance.rate = options.rate ?? 1.0;
  utterance.pitch = 1.0;

  const voice = pickBestEnglishVoice(accent);
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = (e) => {
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      options.onError?.(e.error);
    }
    options.onEnd?.();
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
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  const accent = options.accent || 'en-US';
  const voice = pickBestEnglishVoice(accent);

  const u1 = new SpeechSynthesisUtterance(introEn);
  u1.lang = accent;
  u1.rate = Math.min(options.rate ?? 1.0, 1.0);
  if (voice) u1.voice = voice;

  const u2 = new SpeechSynthesisUtterance(targetSentenceEn);
  u2.lang = accent;
  u2.rate = Math.max(0.78, (options.rate ?? 1.0) * 0.85);
  if (voice) u2.voice = voice;

  u1.onstart = () => options.onStart?.();
  u1.onend = () => {
    setTimeout(() => {
      window.speechSynthesis.speak(u2);
    }, 280);
  };
  u2.onend = () => options.onEnd?.();
  u2.onerror = () => options.onEnd?.();

  window.speechSynthesis.speak(u1);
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
 * Speaks natural AI voice coaching (using Khmer voice when installed in browser,
 * paired with crisp English pronunciation, or warm English fallback) and triggers onEnd cleanly.
 */
export function speakVoiceCoaching(opts: VoiceCoachingOptions): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const accent = opts.accent || 'en-US';
  const enVoice = pickBestEnglishVoice(accent);
  const kmVoice = pickBestKhmerVoice();
  const baseRate = opts.rate ?? 0.95;

  const queue: SpeechSynthesisUtterance[] = [];

  if (opts.isCorrect) {
    if (kmVoice) {
      const uKm = new SpeechSynthesisUtterance('ល្អណាស់! អ្នកនិយាយបានត្រឹមត្រូវ និងច្បាស់ល្អ!');
      uKm.lang = 'km-KH';
      uKm.voice = kmVoice;
      uKm.rate = 1.0;
      queue.push(uKm);
    } else {
      const uEn = new SpeechSynthesisUtterance('Awesome job! You said that clearly!');
      uEn.lang = accent;
      if (enVoice) uEn.voice = enVoice;
      uEn.rate = baseRate;
      queue.push(uEn);
    }
  } else {
    const focusSample = opts.focusWords.slice(0, 2);

    if (kmVoice) {
      const uKm1 = new SpeechSynthesisUtterance(
        focusSample.length > 0
          ? 'មិនអីទេ! ស្តាប់ពាក្យដែលត្រូវកែ ហើយស្តាប់គំរូម្តងទៀត៖'
          : 'ជិតត្រូវហើយ! ស្តាប់គំរូម្តងទៀត៖'
      );
      uKm1.lang = 'km-KH';
      uKm1.voice = kmVoice;
      uKm1.rate = 1.0;
      queue.push(uKm1);

      if (focusSample.length > 0) {
        const uFocus = new SpeechSynthesisUtterance(focusSample.join(', '));
        uFocus.lang = accent;
        if (enVoice) uFocus.voice = enVoice;
        uFocus.rate = 0.78;
        queue.push(uFocus);
      }

      const uTarget = new SpeechSynthesisUtterance(opts.targetSentenceEn);
      uTarget.lang = accent;
      if (enVoice) uTarget.voice = enVoice;
      uTarget.rate = Math.max(0.78, baseRate * 0.85);
      queue.push(uTarget);

      const uKmRetry = new SpeechSynthesisUtterance('តោះសាកល្បងនិយាយម្តងទៀតទៅមើល!');
      uKmRetry.lang = 'km-KH';
      uKmRetry.voice = kmVoice;
      uKmRetry.rate = 1.0;
      queue.push(uKmRetry);
    } else {
      const introText =
        focusSample.length > 0
          ? `Nice try! Watch the word ${focusSample.join(' and ')}. Listen carefully:`
          : 'Almost there! Listen carefully:';
      const uIntro = new SpeechSynthesisUtterance(introText);
      uIntro.lang = accent;
      if (enVoice) uIntro.voice = enVoice;
      uIntro.rate = Math.min(baseRate, 0.98);
      queue.push(uIntro);

      const uTarget = new SpeechSynthesisUtterance(opts.targetSentenceEn);
      uTarget.lang = accent;
      if (enVoice) uTarget.voice = enVoice;
      uTarget.rate = Math.max(0.78, baseRate * 0.85);
      queue.push(uTarget);

      const uRetry = new SpeechSynthesisUtterance("Let's try saying it one more time!");
      uRetry.lang = accent;
      if (enVoice) uRetry.voice = enVoice;
      uRetry.rate = Math.min(baseRate, 0.98);
      queue.push(uRetry);
    }
  }

  if (queue.length === 0) {
    opts.onEnd?.();
    return;
  }

  let finished = false;
  const finishOnce = () => {
    if (!finished) {
      finished = true;
      opts.onEnd?.();
    }
  };

  let idx = 0;
  const playNext = () => {
    if (idx >= queue.length) {
      finishOnce();
      return;
    }
    const u = queue[idx];
    if (idx === 0) {
      u.onstart = () => opts.onStart?.();
    }
    u.onend = () => {
      idx += 1;
      if (idx < queue.length) {
        setTimeout(playNext, 180);
      } else {
        finishOnce();
      }
    };
    u.onerror = (e) => {
      if (e.error === 'interrupted' || e.error === 'canceled') {
        finishOnce();
      } else {
        idx += 1;
        playNext();
      }
    };
    window.speechSynthesis.speak(u);
  };

  playNext();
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
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
