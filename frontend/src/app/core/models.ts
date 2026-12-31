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

export interface UserSettings {
  newWordsPerDay: number;
  maxCardsPerSession: number;
  dailyGoal: number;
  dailyReminderEnabled: boolean;
  reminderTime: string;
  showTranscriptionUpfront: boolean;
}

export interface Profile {
  user: User;
  settings: UserSettings;
  learnedCards: number;
  totalCards: number;
  cardsInProgress: number;
  currentStreak: number;
  longestStreak: number;
  favoriteCount: number;
  friendCount: number;
  reviewedTotal: number;
}

export interface Friend {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  learnedCards: number;
  currentStreak: number;
  reviewedToday: number;
  friendsSince: string;
}

export interface FriendRequest {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  requestedAt: string;
}

export interface FriendsOverview {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

export interface UserSearchResult {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  relation: number;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isMe: boolean;
  weeklyWords: number;
  weeklyReviews: number;
  currentStreak: number;
}

export interface Leaderboard {
  from: string;
  to: string;
  friendCount: number;
  entries: LeaderboardEntry[];
}

export interface PublicProfile {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  memberSince: string;
  learnedCards: number;
  cardsInProgress: number;
  currentStreak: number;
  longestStreak: number;
  reviewedToday: number;
  weeklyWords: number;
  weeklyReviews: number;
  reviewedTotal: number;
  friendCount: number;
  friendsSince: string | null;
}

export interface Achievement {
  code: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  progress: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface Achievements {
  items: Achievement[];
  unlockedCount: number;
  total: number;
  nextGoal: Achievement | null;
}

export interface DailyStat {
  date: string;
  reviewedCount: number;
  newWordsStarted: number;
  correctCount: number;
  accuracy: number | null;
}

export interface RetentionPoint {
  date: string;
  reviewed: number;
  correct: number;
  accuracy: number;
}

export interface RetentionBucket {
  key: string;
  reviewed: number;
  kept: number;
  accuracy: number;
}

export interface RetentionExercise {
  exercise: number;
  reviewed: number;
  kept: number;
  accuracy: number;
}

export interface RetentionInsights {
  days: number;
  fromUtc: string;
  reviewed: number;
  kept: number;
  accuracy: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  byInterval: RetentionBucket[];
  byExercise: RetentionExercise[];
  daily: RetentionPoint[];
}

export interface Activity {
  from: string;
  to: string;
  days: DailyStat[];
  retention: RetentionPoint[];
}

export interface WordSearchResult {
  id: number;
  lemma: string;
  partOfSpeech: string;
  primaryTranslation: string;
}

export interface WordImportRow {
  line: number;
  lemma: string;
  translation: string;
  partOfSpeech: string;
  exampleEn: string | null;
  exampleRu: string | null;
}

export interface WordImportIssue {
  line: number;
  message: string;
}

export interface WordImportResult {
  added: number;
  newWordsCreated: number;
  existingWordsReused: number;
  skipped: Array<{ line: number | null; message: string }>;
}

export interface DeckBackup {
  formatVersion: number;
  exportedAtUtc?: string;
  decks: Array<{
    title: string;
    description?: string | null;
    words: Array<{
      lemma: string;
      partOfSpeech: string;
      translation: string;
      exampleEn?: string | null;
      exampleRu?: string | null;
    }>;
  }>;
}

export interface DeckImportResult {
  decksImported: number;
  wordsImported: number;
  newWordsCreated: number;
  existingWordsReused: number;
}

export interface TelegramLinkCode {
  code: string;
  deepLink?: string | null;
}
