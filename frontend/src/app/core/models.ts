export interface User {
  publicId: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  timeZoneId: string;
  createdAt: string;
  telegramLinked: boolean;
}

export interface AuthResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: User;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string | null;
  timeZoneId: string | null;
  username?: string;
}

export interface VersionInfo {
  version: string;
  full?: string;
}

export interface Deck {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  totalWords: number;
  startedWords: number;
  learnedWords: number;
  isOwned: boolean;
}

export interface StatsSummary {
  totalCards: number;
  learnedCards: number;
  cardsInProgress: number;
  dueNow: number;
  currentStreak: number;
  longestStreak: number;
  reviewedToday: number;
  accuracyLast30Days: number;
  dailyGoal: number;
}

export interface WordExample {
  textEn: string;
  textRu: string | null;
  audioUrl: string | null;
  attribution: string | null;
}

export interface WordTranslation {
  text: string;
  sense: string | null;
  isPrimary: boolean;
}

export interface Word {
  id: number;
  lemma: string;
  partOfSpeech: string;
  ipaUk: string | null;
  ipaUs: string | null;
  audioUrl: string | null;
  level: number;
  translations: WordTranslation[];
}

export interface WordDetail extends Word {
  frequencyRank: number | null;
  examples: WordExample[];
}

export interface WordProgress {
  word: Word;
  phase: number;
  isLearned: boolean;
  intervalDays: number;
  dueAtUtc: string;
  lastReviewedAt: string | null;
}

export interface StudyCard {
  itemId: number;
  position: number;
  wordId: number;
  exercise: number;
  kind: number;
  prompt: string;
  promptLanguage: string;
  partOfSpeech: string;
  ipaUk: string | null;
  ipaUs: string | null;
  audioUrl: string | null;
  options: string[];
  answerLength: number | null;
  spokenText: string | null;
}

export interface StudySession {
  sessionId: number;
  status: number;
  currentCard: StudyCard | null;
  position: number;
  totalItems: number;
  remaining: number;
  dueCount: number;
  newCount: number;
  localDate: string;
  nextDueAtUtc: string | null;
}

export interface AnswerResult {
  isCorrect: boolean;
  correctAnswer: string;
  ipaUk: string | null;
  ipaUs: string | null;
  examples: WordExample[];
  rating: number;
  scheduledDays: number;
  dueAtUtc: string;
  requeued: boolean;
  nextCard: StudyCard | null;
  matchedWithTypo?: boolean;
}

export interface FavoriteWord {
  wordId: number;
  lemma: string;
  partOfSpeech: string;
  ipaUk: string | null;
  ipaUs: string | null;
  primaryTranslation: string;
  level: number;
  phase: number | null;
  intervalDays: number | null;
  dueAt: string | null;
  isLearned: boolean;
  addedAt: string;
}
