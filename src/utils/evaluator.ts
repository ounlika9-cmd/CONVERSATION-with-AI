import { SpeechEvaluationResult, WordEvaluation } from '../types';

const CONTRACTIONS: Record<string, string> = {
  "i'm": 'i am',
  "you're": 'you are',
  "we're": 'we are',
  "they're": 'they are',
  "he's": 'he is',
  "she's": 'she is',
  "it's": 'it is',
  "that's": 'that is',
  "there's": 'there is',
  "isn't": 'is not',
  "aren't": 'are not',
  "wasn't": 'was not',
  "weren't": 'were not',
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "won't": 'will not',
  "wouldn't": 'would not',
  "can't": 'cannot',
  "couldn't": 'could not',
  "shouldn't": 'should not',
  "haven't": 'have not',
  "hasn't": 'has not',
  "i've": 'i have',
  "we've": 'we have',
  "i'll": 'i will',
  "we'll": 'we will',
  "i'd": 'i would',
  "let's": 'let us',
};

const NUMBER_WORDS: Record<string, string> = {
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven',
  '8': 'eight',
  '9': 'nine',
  '10': 'ten',
  '20': 'twenty',
  '40': 'forty',
};

const HOMOPHONE_GROUPS: string[][] = [
  ['to', 'too', 'two'],
  ['there', 'their', "they're"],
  ['for', 'four'],
  ['hear', 'here'],
  ['hour', 'our'],
  ['right', 'write'],
  ['peace', 'piece'],
  ['role', 'roll'],
  ['course', 'coarse'],
  ['know', 'no'],
  ['see', 'sea'],
  ['meet', 'meat'],
  ['week', 'weak'],
  ['by', 'buy'],
  ['fair', 'fare'],
  ['ai', 'a.i'],
];

function normalizeTextToTokens(raw: string): string[] {
  let cleaned = raw
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/-/g, ' ')
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const initialTokens = cleaned.split(' ');
  const expanded: string[] = [];

  for (const tok of initialTokens) {
    if (CONTRACTIONS[tok]) {
      expanded.push(...CONTRACTIONS[tok].split(' '));
    } else if (NUMBER_WORDS[tok]) {
      expanded.push(NUMBER_WORDS[tok]);
    } else if (tok === 'cannot') {
      expanded.push('can', 'not');
    } else {
      const stripped = tok.replace(/^'+|'+$/g, '');
      if (stripped) expanded.push(stripped);
    }
  }
  return expanded;
}

function areHomophones(a: string, b: string): boolean {
  if (a === b) return true;
  return HOMOPHONE_GROUPS.some((group) => group.includes(a) && group.includes(b));
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function phoneticKey(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/c(?=[ei])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/[aeiou]+/g, 'a')
    .replace(/(.)\1+/g, '$1');
}

function wordSimilarity(expected: string, spoken: string): number {
  if (expected === spoken || areHomophones(expected, spoken)) return 1.0;
  const maxLen = Math.max(expected.length, spoken.length);
  if (maxLen === 0) return 1.0;

  const levSim = 1 - levenshtein(expected, spoken) / maxLen;
  const phonA = phoneticKey(expected);
  const phonB = phoneticKey(spoken);
  const phonSim =
    phonA && phonB
      ? 1 - levenshtein(phonA, phonB) / Math.max(phonA.length, phonB.length)
      : 0;

  return Math.max(levSim, phonSim * 0.92);
}

/**
 * Aligns expected words vs spoken words using Needleman-Wunsch DP
 */
export function evaluateSpokenSentence(
  transcript: string,
  target: string,
  focusTipKm?: string
): SpeechEvaluationResult {
  const expectedTokens = normalizeTextToTokens(target);
  const spokenTokens = normalizeTextToTokens(transcript);

  if (spokenTokens.length === 0) {
    return {
      transcript,
      target,
      score: 0,
      isCorrect: false,
      verdictTitleKm: 'មិនទាន់ឮសំឡេងនិយាយទេ',
      verdictTitleEn: 'No speech detected',
      feedbackKm: 'AI មិនទាន់ចាប់បានពាក្យនិយាយរបស់អ្នកទេ។ សូមស្តាប់គំរូ ហើយនិយាយតាមម្តងទៀតឱ្យច្បាស់។',
      feedbackEn: 'I did not hear you clearly. Please listen and repeat after me.',
      correctionTipKm: focusTipKm || 'សូមនិយាយជិតមីក្រូហ្វូនក្នុងល្បឿនល្មម និងច្បាស់ពាក្យនីមួយៗ។',
      words: expectedTokens.map((w) => ({
        expected: w,
        status: 'missing',
        similarity: 0,
      })),
      extraWords: [],
      needsRepeat: true,
      repeatPromptEn: 'Please listen carefully and repeat after me.',
      repeatPromptKm: 'សូមស្តាប់ AI អានឱ្យច្បាស់ រួចនិយាយតាមម្តងទៀត!',
    };
  }

  const m = expectedTokens.length;
  const n = spokenTokens.length;
  const GAP = -0.35;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  const trace: ('diag' | 'up' | 'left')[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill('diag')
  );

  for (let i = 1; i <= m; i++) {
    dp[i][0] = i * GAP;
    trace[i][0] = 'up';
  }
  for (let j = 1; j <= n; j++) {
    dp[0][j] = j * GAP;
    trace[0][j] = 'left';
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const sim = wordSimilarity(expectedTokens[i - 1], spokenTokens[j - 1]);
      const matchScore = sim >= 0.85 ? 1.0 : sim >= 0.55 ? sim * 0.7 : -0.45;
      const diag = dp[i - 1][j - 1] + matchScore;
      const up = dp[i - 1][j] + GAP;
      const left = dp[i][j - 1] + GAP;

      if (diag >= up && diag >= left) {
        dp[i][j] = diag;
        trace[i][j] = 'diag';
      } else if (up >= left) {
        dp[i][j] = up;
        trace[i][j] = 'up';
      } else {
        dp[i][j] = left;
        trace[i][j] = 'left';
      }
    }
  }

  // Backtrack alignment
  const words: WordEvaluation[] = [];
  const extraWords: string[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && trace[i][j] === 'diag') {
      const exp = expectedTokens[i - 1];
      const spk = spokenTokens[j - 1];
      const sim = wordSimilarity(exp, spk);
      const status =
        sim >= 0.86 ? 'correct' : sim >= 0.58 ? 'close' : 'wrong';
      words.unshift({ expected: exp, spoken: spk, status, similarity: sim });
      i--;
      j--;
    } else if (i > 0 && (j === 0 || trace[i][j] === 'up')) {
      words.unshift({ expected: expectedTokens[i - 1], status: 'missing', similarity: 0 });
      i--;
    } else {
      extraWords.unshift(spokenTokens[j - 1]);
      j--;
    }
  }

  // Compute score (0 - 100)
  let earned = 0;
  for (const w of words) {
    if (w.status === 'correct') earned += 1;
    else if (w.status === 'close') earned += 0.65;
  }

  // Slight penalty for excessive extra filler words
  const extraPenalty = Math.max(0, extraWords.length - 2) * 0.04;
  const rawScore = m > 0 ? Math.max(0, earned / m - extraPenalty) : 0;
  const score = Math.round(rawScore * 100);
  const isCorrect = score >= 85;

  const wrongWords = words.filter((w) => w.status === 'wrong' || w.status === 'close');
  const missingWords = words.filter((w) => w.status === 'missing');

  let verdictTitleKm = '';
  let verdictTitleEn = '';
  let feedbackKm = '';
  let feedbackEn = '';
  let correctionTipKm = '';
  let repeatPromptEn = '';
  let repeatPromptKm = '';

  if (score >= 95) {
    verdictTitleKm = 'ល្អឥតខ្ចោះ! ត្រឹមត្រូវណាស់!';
    verdictTitleEn = 'Excellent! Spot-on pronunciation!';
    feedbackKm = 'អស្ចារ្យណាស់! អ្នកនិយាយបានត្រឹមត្រូវ ច្បាស់លាស់ និងធម្មជាតិដូចជនជាតិដើម។';
    feedbackEn = 'Excellent job! Your pronunciation was super clear and accurate.';
    correctionTipKm = 'អ្នកបានស្ទាត់ជំនាញប្រយោគនេះហើយ។ អាចបន្តទៅប្រយោគបន្ទាប់បាន!';
    repeatPromptEn = 'Great job!';
    repeatPromptKm = 'អ្នកធ្វើបានល្អណាស់!';
  } else if (score >= 85) {
    verdictTitleKm = 'ល្អណាស់! អ្នកនិយាយបានត្រឹមត្រូវ';
    verdictTitleEn = 'Great job! Very clear!';
    const minor = [...wrongWords, ...missingWords].slice(0, 2).map((w) => `"${w.expected}"`);
    feedbackKm =
      minor.length > 0
        ? `ល្អណាស់! អ្នកនិយាយបានត្រឹមត្រូវ ${score}%។ គ្រាន់តែកត់សម្គាល់ពាក្យ ${minor.join(', ')} បន្តិចទៀតនឹងកាន់តែល្អឥតខ្ចោះ។`
        : `ល្អណាស់! អ្នកនិយាយបានត្រឹមត្រូវ និងច្បាស់លាស់ (${score}%)។`;
    feedbackEn = 'Very good! You passed this sentence clearly.';
    correctionTipKm = focusTipKm || 'បន្តហ្វឹកហាត់ដើម្បីរក្សាលំហូរនិយាយឱ្យកាន់តែរលូន។';
    repeatPromptEn = 'Well done!';
    repeatPromptKm = 'ល្អណាស់! អាចបន្តទៅសំណួរបន្ទាប់បាន។';
  } else {
    verdictTitleKm =
      score >= 60 ? 'ជិតត្រូវហើយ — សូមកែតម្រូវ និងនិយាយតាម AI' : 'នៅខុសច្រើនបន្តិច — សូមស្តាប់ និងនិយាយតាម AI';
    verdictTitleEn =
      score >= 60 ? 'Almost there! Let’s fix a few words.' : 'Needs practice. Listen and repeat after me.';

    const partsKm: string[] = [];
    if (wrongWords.length > 0) {
      const sample = wrongWords
        .slice(0, 3)
        .map((w) => `"${w.expected}" (អ្នកនិយាយថា "${w.spoken}")`)
        .join(', ');
      partsKm.push(`ពាក្យដែលត្រូវកែសំឡេង៖ ${sample}`);
    }
    if (missingWords.length > 0) {
      const sample = missingWords
        .slice(0, 4)
        .map((w) => `"${w.expected}"`)
        .join(', ');
      partsKm.push(`ពាក្យដែលបាត់មិនទាន់បាននិយាយ៖ ${sample}`);
    }

    feedbackKm =
      partsKm.length > 0
        ? `ការនិយាយរបស់អ្នកទទួលបាន ${score}%។ ${partsKm.join('។ ')}។`
        : `ការនិយាយរបស់អ្នកទទួលបាន ${score}%។ សូមស្តាប់ AI អានយឺតៗ ហើយនិយាយតាមម្តងទៀត។`;

    const focusWordsEn = [...wrongWords, ...missingWords]
      .slice(0, 2)
      .map((w) => w.expected)
      .join(' and ');

    feedbackEn = focusWordsEn
      ? `Almost there! Pay attention to the words ${focusWordsEn}. Listen carefully and repeat after me.`
      : 'Not quite right yet. Listen carefully and repeat after me.';

    correctionTipKm =
      focusTipKm ||
      'សូមចុចស្តាប់ល្បឿនយឺត (0.8x) រួចអានតាមពាក្យពណ៌ក្រហម និងពណ៌លឿងឱ្យច្បាស់សំឡេងចុងពាក្យ។';

    repeatPromptEn = focusWordsEn
      ? `Let's practice together. Focus on ${focusWordsEn}. Repeat after me:`
      : 'Listen carefully and repeat after me:';
    repeatPromptKm = 'AI កំពុងណែនាំកែតម្រូវ — សូមស្តាប់ហើយចុចមីក្រូហ្វូននិយាយតាមឱ្យត្រូវ!';
  }

  return {
    transcript,
    target,
    score,
    isCorrect,
    verdictTitleKm,
    verdictTitleEn,
    feedbackKm,
    feedbackEn,
    correctionTipKm,
    words,
    extraWords,
    needsRepeat: !isCorrect,
    repeatPromptEn,
    repeatPromptKm,
  };
}

export interface LiveDisplayWord {
  display: string;
  cleanWord: string;
  status: 'pending' | 'correct' | 'close' | 'wrong' | 'missing';
  spoken?: string;
}

/**
 * Maps live or final spoken text directly onto the original display words of the target sentence
 * so words can be highlighted and corrected inline as the user reads aloud.
 */
export function evaluateLiveDisplayWords(
  targetRaw: string,
  spokenText: string,
  isFinal: boolean
): LiveDisplayWord[] {
  const displayParts = targetRaw.trim().split(/\s+/).filter(Boolean);
  if (!spokenText.trim()) {
    return displayParts.map((display) => ({
      display,
      cleanWord: display.replace(/[^a-zA-Z0-9'-]/g, ''),
      status: 'pending',
    }));
  }

  const evalRes = evaluateSpokenSentence(spokenText, targetRaw);
  const tokenEvals = evalRes.words;

  // Map each display word to the token range it expands into
  const mapped: LiveDisplayWord[] = [];
  let cursor = 0;

  for (const display of displayParts) {
    const subTokens = normalizeTextToTokens(display);
    const count = Math.max(1, subTokens.length);
    const slice = tokenEvals.slice(cursor, cursor + count);
    cursor += subTokens.length;

    let status: LiveDisplayWord['status'] = 'missing';
    let spoken: string | undefined;

    if (slice.length > 0) {
      if (slice.every((t) => t.status === 'correct')) {
        status = 'correct';
      } else if (slice.some((t) => t.status === 'wrong')) {
        status = 'wrong';
        spoken = slice.find((t) => t.status === 'wrong')?.spoken;
      } else if (slice.some((t) => t.status === 'close')) {
        status = 'close';
        spoken = slice.find((t) => t.status === 'close')?.spoken;
      } else if (slice.some((t) => t.status === 'correct')) {
        status = 'close';
      } else {
        status = 'missing';
      }
    }

    mapped.push({
      display,
      cleanWord: display.replace(/[^a-zA-Z0-9'-]/g, ''),
      status,
      spoken,
    });
  }

  // While user is still speaking (not final yet), keep unread trailing words 'pending'
  if (!isFinal) {
    let lastMatchedIdx = -1;
    for (let i = 0; i < mapped.length; i++) {
      if (mapped[i].status !== 'missing') {
        lastMatchedIdx = i;
      }
    }
    for (let i = lastMatchedIdx + 1; i < mapped.length; i++) {
      mapped[i].status = 'pending';
    }
  }

  return mapped;
}
