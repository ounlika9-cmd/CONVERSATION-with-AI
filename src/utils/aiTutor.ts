import { FreeChatScenario } from '../data';
import { FreeChatMessage, SpeechEvaluationResult, VoiceSettings } from '../types';

export interface AiChatResponse {
  replyEn: string;
  replyKm: string;
  correction: {
    original: string;
    improvedEn: string;
    explanationKm: string;
    isNatural: boolean;
  };
}

// Local grammar & naturalness detector for instant free mode (no API key needed)
function analyzeLocalGrammar(input: string): {
  isNatural: boolean;
  improvedEn: string;
  explanationKm: string;
} {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();

  const rules: {
    regex: RegExp;
    fix: (s: string) => string;
    explainKm: string;
  }[] = [
    {
      regex: /\bi am agree\b/i,
      fix: (s) => s.replace(/\bi am agree\b/gi, 'I agree'),
      explainKm: 'ពាក្យ "agree" ជាកិរិយាសព្ទ មិនត្រូវប្រើ "am" ពីមុខទេ។ គួរនិយាយថា "I agree"។',
    },
    {
      regex: /\bmore better\b/i,
      fix: (s) => s.replace(/\bmore better\b/gi, 'much better'),
      explainKm: 'មិនប្រើ "more better" ទេ ព្រោះ better ជាទម្រង់ប្រៀបធៀបស្រាប់។ គួរប្រើ "much better"។',
    },
    {
      regex: /\bdiscuss about\b/i,
      fix: (s) => s.replace(/\bdiscuss about\b/gi, 'discuss'),
      explainKm: 'ពាក្យ "discuss" មិនប្រើ "about" តាមក្រោយទេ (ឧ. discuss the plan)។',
    },
    {
      regex: /\bi very like\b/i,
      fix: (s) => s.replace(/\bi very like\b/gi, 'I really like'),
      explainKm: 'មិននិយាយថា "I very like" ទេ គួរប្រើ "I really like" ទើបធម្មជាតិ។',
    },
    {
      regex: /\bdepend of\b/i,
      fix: (s) => s.replace(/\bdepend of\b/gi, 'depend on'),
      explainKm: 'ពាក្យ "depend" ត្រូវប្រើជាមួយ "on" (depend on) មិនមែន "of" ទេ។',
    },
    {
      regex: /\bsuggest to\b/i,
      fix: (s) => s.replace(/\bsuggest to\b/gi, 'suggest that we'),
      explainKm: 'ក្រោយពាក្យ "suggest" គួរប្រើ V-ing ឬ "suggest that we + V1" ជំនួស "suggest to"។',
    },
    {
      regex: /\bhe don't\b|\bshe don't\b|\bit don't\b/i,
      fix: (s) =>
        s
          .replace(/\bhe don't\b/gi, "he doesn't")
          .replace(/\bshe don't\b/gi, "she doesn't")
          .replace(/\bit don't\b/gi, "it doesn't"),
      explainKm: 'ប្រធានឯកវចនៈ (he/she/it) ត្រូវប្រើ "doesn’t" មិនមែន "don’t" ទេ។',
    },
    {
      regex: /\bi am interesting in\b/i,
      fix: (s) => s.replace(/\bi am interesting in\b/gi, 'I am interested in'),
      explainKm: 'ពេលនិយាយពីអារម្មណ៍ខ្លួនឯង ត្រូវប្រើ "interested in" មិនមែន "interesting in" ទេ។',
    },
  ];

  let improved = trimmed;
  const explanations: string[] = [];

  for (const rule of rules) {
    if (rule.regex.test(improved)) {
      improved = rule.fix(improved);
      explanations.push(rule.explainKm);
    }
  }

  if (explanations.length > 0) {
    return {
      isNatural: false,
      improvedEn: improved,
      explanationKm: explanations.join(' '),
    };
  }

  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 2 && !/^(yes|no|sure|thanks|thank you|hello|hi|okay|great)\b/i.test(lower)) {
    return {
      isNatural: false,
      improvedEn: `I think ${trimmed.toLowerCase()} is a very good point.`,
      explanationKm: 'ប្រយោគខ្លីពេក — សាកល្បងនិយាយជាប្រយោគពេញលេញ ដើម្បីហ្វឹកហាត់ភាពរលូនក្នុងការសន្ទនា។',
    };
  }

  return {
    isNatural: true,
    improvedEn: trimmed.charAt(0).toUpperCase() + trimmed.slice(1),
    explanationKm: 'ល្អណាស់! ប្រយោគរបស់អ្នកស្តាប់ទៅច្បាស់ និងធម្មជាតិ។',
  };
}

function generateLocalContextualReply(
  userText: string,
  scenario: FreeChatScenario,
  turnCount: number
): { replyEn: string; replyKm: string } {
  const lower = userText.toLowerCase();

  if (/\b(budget|cost|price|money|resource|salary)\b/.test(lower)) {
    return {
      replyEn:
        'That is a very practical point about budget. If we prioritize the highest-impact items first, how soon could we show measurable results?',
      replyKm:
        'នោះជាចំណុចដ៏ជាក់ស្តែងអំពីថវិកា។ ប្រសិនបើយើងផ្តល់អាទិភាពលើចំណុចដែលមានប្រសិទ្ធភាពខ្ពស់បំផុតមុន តើយើងអាចបង្ហាញលទ្ធផលជាក់ស្តែងបានឆាប់ប៉ុណ្ណា?',
    };
  }

  if (/\b(ai|technology|tech|future|automation|degree|university|learn|skill)\b/.test(lower)) {
    return {
      replyEn:
        'I really like that perspective! Continuous learning and adaptability seem essential. What specific skill do you think will be most valuable five years from now?',
      replyKm:
        'ខ្ញុំពិតជាចូលចិត្តទស្សនៈនោះណាស់! ការរៀនសូត្រឥតឈប់ឈរ និងការសម្របខ្លួនពិតជាចាំបាច់។ តើអ្នកគិតថាជំនាញជាក់លាក់ណាមួយនឹងមានតម្លៃបំផុតក្នុងរយៈពេល ៥ ឆ្នាំខាងមុខ?',
    };
  }

  if (/\b(deadline|schedule|delay|phase|launch|project|team|client)\b/.test(lower)) {
    return {
      replyEn:
        'A structured approach definitely reduces risk. Should we communicate this phased timeline to the client today so everyone stays aligned?',
      replyKm:
        'វិធីសាស្ត្រដែលមានរចនាសម្ព័ន្ធច្បាស់លាស់ពិតជាជួយកាត់បន្ថយហានិភ័យ។ តើយើងគួរជូនដំណឹងអំពីកាលវិភាគដំណាក់កាលនេះទៅអតិថិជនថ្ងៃនេះ ដើម្បីឱ្យគ្រប់គ្នាយល់ស្របគ្នាដែរទេ?',
    };
  }

  if (/\b(english|practice|speak|study|busy|good|great|fine|work)\b/.test(lower)) {
    return {
      replyEn:
        'That is wonderful to hear! Practicing out loud every single day makes a huge difference. What topic do you find most challenging to discuss in English?',
      replyKm:
        'ពិតជាល្អណាស់ដែលបានឮបែបនេះ! ការហ្វឹកហាត់និយាយឱ្យឮសំឡេងជារៀងរាល់ថ្ងៃធ្វើឱ្យមានភាពខុសគ្នាខ្លាំង។ តើប្រធានបទណាដែលអ្នកគិតថាពិបាកពិភាក្សាជាងគេជាភាសាអង់គ្លេស?',
    };
  }

  const fallbacksByLevel: Record<string, { replyEn: string; replyKm: string }[]> = {
    B1: [
      {
        replyEn:
          'That makes total sense! Could you give me a quick example from your own experience?',
        replyKm:
          'រឿងនោះសមហេតុផលណាស់! តើអ្នកអាចលើកឧទាហរណ៍ខ្លីមួយពីបទពិសោធន៍ផ្ទាល់ខ្លួនរបស់អ្នកបានទេ?',
      },
      {
        replyEn:
          'Interesting! And what do you usually do when you face a situation like that?',
        replyKm:
          'គួរឱ្យចាប់អារម្មណ៍ណាស់! ហើយតើអ្នកតែងតែធ្វើអ្វីខ្លះនៅពេលជួបស្ថានភាពបែបនោះ?',
      },
    ],
    B2: [
      {
        replyEn:
          'That is a well-reasoned point. However, what potential challenges should we prepare for if we follow that strategy?',
        replyKm:
          'នោះជាចំណុចដែលមានហេតុផលរឹងមាំ។ ទោះជាយ៉ាងណា តើបញ្ហាប្រឈមអ្វីខ្លះដែលយើងគួរត្រៀមទុកប្រសិនបើយើងអនុវត្តយុទ្ធសាស្ត្រនោះ?',
      },
      {
        replyEn:
          'I appreciate how clearly you framed that. How would you convince a skeptical stakeholder to support your proposal?',
        replyKm:
          'ខ្ញុំកោតសរសើរវិធីដែលអ្នកបង្ហាញគំនិតបានយ៉ាងច្បាស់។ តើអ្នកនឹងបញ្ចុះបញ្ចូលភាគីពាក់ព័ន្ធដែលនៅសង្ស័យឱ្យគាំទ្រសំណើរបស់អ្នកយ៉ាងដូចម្តេច?',
      },
    ],
    C1: [
      {
        replyEn:
          'A compelling argument indeed. Still, playing devil’s advocate, could there be unintended consequences we are overlooking in the long term?',
        replyKm:
          'ជាទឡ្ហីករណ៍ដ៏គួរឱ្យជឿជាក់មែន។ ប៉ុន្តែបើសាកល្បងគិតពីជ្រុងផ្ទុយវិញ តើអាចមានផលវិបាកមិនបានគ្រោងទុកណាខ្លះដែលយើងកំពុងមើលរំលងក្នុងរយៈពេលវែងទេ?',
      },
      {
        replyEn:
          'Nuanced and insightful. How would you strike a sustainable balance between rapid innovation and ethical accountability?',
        replyKm:
          'មានភាពល្អិតល្អន់ និងស៊ីជម្រៅណាស់។ តើអ្នកនឹងរក្សាតុល្យភាពប្រកបដោយចីរភាពយ៉ាងដូចម្តេចរវាងនវានុវត្តន៍ដ៏លឿន និងការទទួលខុសត្រូវផ្នែកក្រមសីលធម៌?',
      },
    ],
  };

  const pool = fallbacksByLevel[scenario.level] || fallbacksByLevel.B1;
  return pool[turnCount % pool.length];
}

export async function generateAiChatTurn(
  userMessageEn: string,
  history: FreeChatMessage[],
  scenario: FreeChatScenario,
  settings: VoiceSettings
): Promise<AiChatResponse> {
  const apiKey = settings.geminiApiKey.trim();

  if (apiKey) {
    try {
      const recentHistory = history
        .slice(-6)
        .map((m) => `${m.sender === 'ai' ? scenario.aiName : 'Learner'}: ${m.en}`)
        .join('\n');

      const prompt = `You are ${scenario.aiName}, an English conversation coach (${scenario.systemContext}).
Target CEFR Level: ${scenario.level}.
Conversation so far:
${recentHistory}
Learner just said: "${userMessageEn}"

Respond ONLY with valid JSON (no markdown code fences) in this exact format:
{
  "replyEn": "Natural conversational response in English matching CEFR ${scenario.level} (2-3 sentences max, ending with an engaging follow-up question).",
  "replyKm": "Accurate, natural Khmer translation of replyEn.",
  "correction": {
    "isNatural": true or false,
    "improvedEn": "A more natural or grammatically corrected version of what the learner said.",
    "explanationKm": "Concise, encouraging feedback in Khmer explaining why it is good OR what to improve."
  }
}`;

      const model = settings.geminiModel || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.7,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText.replace(/^```json\s*|\s*```$/g, '').trim());
          if (parsed.replyEn && parsed.replyKm && parsed.correction) {
            return {
              replyEn: parsed.replyEn,
              replyKm: parsed.replyKm,
              correction: {
                original: userMessageEn,
                isNatural: Boolean(parsed.correction.isNatural),
                improvedEn: parsed.correction.improvedEn || userMessageEn,
                explanationKm: parsed.correction.explanationKm || 'ល្អណាស់!',
              },
            };
          }
        }
      }
    } catch {
      // Fall back gracefully to local smart engine
    }
  }

  // Instant free local engine
  const grammar = analyzeLocalGrammar(userMessageEn);
  const reply = generateLocalContextualReply(userMessageEn, scenario, history.length);

  return {
    replyEn: reply.replyEn,
    replyKm: reply.replyKm,
    correction: {
      original: userMessageEn,
      isNatural: grammar.isNatural,
      improvedEn: grammar.improvedEn,
      explanationKm: grammar.explanationKm,
    },
  };
}

export async function fetchGeminiPronunciationCoach(
  evaluation: SpeechEvaluationResult,
  contextKm: string,
  settings: VoiceSettings
): Promise<string | null> {
  const apiKey = settings.geminiApiKey.trim();
  if (!apiKey) return null;

  try {
    const model = settings.geminiModel || 'gemini-2.5-flash';
    const prompt = `You are a supportive English speaking coach teaching a Khmer speaker.
Target English sentence: "${evaluation.target}"
What the learner actually spoke (ASR transcript): "${evaluation.transcript}"
Accuracy score: ${evaluation.score}%
Context: ${contextKm}

Give a concise 2-sentence coaching tip in natural Khmer (with specific English words quoted):
- If score >= 85: praise what they did well and give 1 quick tip to sound even more native (intonation or linking).
- If score < 85: clearly explain the specific mistake and how to pronounce the tricky words cleanly when repeating after AI.
Return plain text only.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.5 },
        }),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
}
