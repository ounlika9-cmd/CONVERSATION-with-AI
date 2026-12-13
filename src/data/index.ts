import { DifficultyLevel, Lesson, SpeakingTestItem } from '../types';
import { lessonsB1 } from './lessonsB1';
import { lessonsB2 } from './lessonsB2';
import { lessonsC1 } from './lessonsC1';

export const ALL_LESSONS: Lesson[] = [...lessonsB1, ...lessonsB2, ...lessonsC1];

export const ALL_TEST_SENTENCES: SpeakingTestItem[] = ALL_LESSONS.flatMap(
  (lesson) => lesson.testSentences
);

export const LEVEL_META: Record<
  DifficultyLevel,
  {
    code: DifficultyLevel;
    labelKm: string;
    labelEn: string;
    subtitleKm: string;
    badgeClass: string;
    ringClass: string;
    gradientClass: string;
  }
> = {
  B1: {
    code: 'B1',
    labelKm: 'កម្រិតមធ្យម',
    labelEn: 'Intermediate',
    subtitleKm: 'សន្ទនាការងារ ជីវិតប្រចាំថ្ងៃ និងការធ្វើដំណើរ',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    ringClass: 'ring-emerald-500/30',
    gradientClass: 'from-emerald-500 to-teal-600',
  },
  B2: {
    code: 'B2',
    labelKm: 'កម្រិតមធ្យមខ្ពស់',
    labelEn: 'Upper-Intermediate',
    subtitleKm: 'ការចរចា បង្ហាញគម្រោង បច្ចេកវិទ្យា និងសុខភាព',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    ringClass: 'ring-indigo-500/30',
    gradientClass: 'from-indigo-500 to-violet-600',
  },
  C1: {
    code: 'C1',
    labelKm: 'កម្រិតពិបាក',
    labelEn: 'Advanced',
    subtitleKm: 'ភាពជាអ្នកដឹកនាំ ការជជែកដេញដោល និងភាសាការទូត',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-300',
    ringClass: 'ring-amber-500/30',
    gradientClass: 'from-amber-500 to-rose-600',
  },
};

export interface FreeChatScenario {
  id: string;
  level: DifficultyLevel;
  titleKm: string;
  titleEn: string;
  aiName: string;
  aiRoleKm: string;
  starterEn: string;
  starterKm: string;
  suggestedReplies: { en: string; km: string }[];
  systemContext: string;
}

export const FREE_CHAT_SCENARIOS: FreeChatScenario[] = [
  {
    id: 'fc-daily-cafe',
    level: 'B1',
    titleKm: 'ជជែកលេងជាមួយមិត្តភក្តិអន្តរជាតិ',
    titleEn: 'Casual Coffee Chat with a Friend',
    aiName: 'Emma',
    aiRoleKm: 'មិត្តភក្តិជជែកហ្វឹកហាត់ភាសាអង់គ្លេស',
    starterEn: 'Hey there! It is so nice to catch up with you today. How has your week been going so far?',
    starterKm: 'សួស្តី! រីករាយណាស់ដែលបានជជែកជាមួយអ្នកថ្ងៃនេះ។ តើសប្តាហ៍នេះរបស់អ្នកយ៉ាងម៉េចដែរ?',
    suggestedReplies: [
      {
        en: 'It has been pretty busy, but I am enjoying learning new skills.',
        km: 'សប្តាហ៍នេះរៀងរវល់បន្តិច ប៉ុន្តែខ្ញុំរីករាយនឹងការរៀនជំនាញថ្មីៗ។',
      },
      {
        en: 'Pretty good! I am trying to practice my English speaking every day.',
        km: 'ល្អគួរសម! ខ្ញុំកំពុងព្យាយាមហ្វឹកហាត់និយាយភាសាអង់គ្លេសជារៀងរាល់ថ្ងៃ។',
      },
    ],
    systemContext: 'Friendly English conversation partner at B1 intermediate level.',
  },
  {
    id: 'fc-business-meeting',
    level: 'B2',
    titleKm: 'ប្រជុំអាជីវកម្ម និងដោះស្រាយបញ្ហាការងារ',
    titleEn: 'Business Strategy & Problem Solving',
    aiName: 'Daniel',
    aiRoleKm: 'អ្នកគ្រប់គ្រងគម្រោងអន្តរជាតិ',
    starterEn: 'Good to see you! Our client wants to launch two weeks earlier than planned. What do you think is the smartest way to handle this?',
    starterKm: 'រីករាយដែលបានជួបអ្នក! អតិថិជនរបស់យើងចង់ដាក់ដំណើរការលឿនជាងផែនការ ២ សប្តាហ៍។ តើអ្នកគិតថាវិធីណាឆ្លាតវៃបំផុតដើម្បីដោះស្រាយរឿងនេះ?',
    suggestedReplies: [
      {
        en: 'We should prioritize the essential features first and deliver the rest in phase two.',
        km: 'យើងគួរផ្តល់អាទិភាពដល់មុខងារសំខាន់ៗមុន ហើយប្រគល់ផ្នែកនៅសល់ក្នុងដំណាក់កាលទីពីរ។',
      },
      {
        en: 'Let us review the budget and see if we can allocate extra resources to meet the deadline.',
        km: 'តោះពិនិត្យថវិកាឡើងវិញ ហើយមើលថាតើយើងអាចបន្ថែមធនធានដើម្បីទាន់ពេលកំណត់បានទេ។',
      },
    ],
    systemContext: 'Professional B2 upper-intermediate business English partner.',
  },
  {
    id: 'fc-executive-debate',
    level: 'C1',
    titleKm: 'ជជែកដេញដោលកម្រិតខ្ពស់អំពី AI និងអនាគត',
    titleEn: 'Advanced Debate: AI & Future of Work',
    aiName: 'Dr. Julian',
    aiRoleKm: 'សាស្ត្រាចារ្យ និងអ្នកវិភាគយុទ្ធសាស្ត្រ',
    starterEn: 'As AI rapidly transforms every industry, some argue traditional university degrees are becoming obsolete. Where do you stand on this debate?',
    starterKm: 'ខណៈពេលដែល AI កំពុងផ្លាស់ប្តូរគ្រប់វិស័យយ៉ាងឆាប់រហ័ស អ្នកខ្លះលើកឡើងថាសញ្ញាបត្រសាកលវិទ្យាល័យប្រពៃណីកំពុងលែងមានប្រសិទ្ធភាព។ តើអ្នកមានជំហរយ៉ាងណាចំពោះរឿងនេះ?',
    suggestedReplies: [
      {
        en: 'While degrees still provide foundational thinking, lifelong adaptability matters far more in the long run.',
        km: 'ខណៈដែលសញ្ញាបត្រនៅតែផ្តល់មូលដ្ឋានគ្រឹះនៃការគិត ការសម្របខ្លួនពេញមួយជីវិតសំខាន់ជាងឆ្ងាយក្នុងរយៈពេលវែង។',
      },
      {
        en: 'I believe universities must evolve to emphasize critical thinking and practical collaboration rather than memorization.',
        km: 'ខ្ញុំជឿថាសាកលវិទ្យាល័យត្រូវវិវត្តដើម្បីសង្កត់ធ្ងន់លើការគិតវិភាគ និងការសហការជាក់ស្តែង ជាជាងការទន្ទេញចាំមាត់។',
      },
    ],
    systemContext: 'Advanced C1 intellectual English debate partner using nuanced vocabulary.',
  },
];
