/** Вспомогательные функции форматирования — перенос ./wwwroot/js/ui.js. */

/** Русское согласование числительных: 1 слово, 2 слова, 5 слов. */
export function plural(count: number, forms: readonly [string, string, string]): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;

  if (abs > 10 && abs < 20) return `${count} ${forms[2]}`;
  if (last === 1) return `${count} ${forms[0]}`;
  if (last >= 2 && last <= 4) return `${count} ${forms[1]}`;
  return `${count} ${forms[2]}`;
}

/** Человеческий вид интервала повторения. */
export function humanInterval(days: number | null | undefined): string {
  if (days === null || days === undefined) return '';

  const minutes = Math.round(days * 24 * 60);

  if (days < 1 / 24) return `через ${Math.max(1, minutes)} мин`;
  if (days < 1) return `через ${Math.max(1, Math.round(days * 24))} ч`;
  if (days < 30) return `через ${Math.max(1, Math.round(days))} дн.`;
  return `через ${Math.max(1, Math.round(days / 30))} мес.`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function levelName(level: number | null | undefined): string {
  return ['—', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'][level ?? 0] ?? '';
}

export function kindLabel(kind: number): string {
  switch (kind) {
    case 1:
      return 'новое слово';
    case 2:
      return 'избранное';
    default:
      return 'повторение';
  }
}

export function exerciseLabel(exercise: number): string {
  switch (exercise) {
    case 0:
      return 'Выберите перевод';
    case 2:
      return 'Напишите, что слышите';
    case 3:
      return 'Напишите слово по-английски';
    case 4:
      return 'Какое слово подходит по смыслу?';
    case 5:
      return 'Прослушайте предложение и впишите слово';
    default:
      return 'Напишите по-английски';
  }
}

export function initials(user: {
  displayName?: string | null;
  username?: string | null;
  email?: string | null;
} | null | undefined): string {
  const source = (user?.displayName || user?.username || user?.email || '?').trim();
  const words = source.split(/[\s._-]+/).filter(Boolean);

  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}

export interface PhaseBadge {
  label: string;
  cls: string;
}

export function phaseBadge(phase: number | null | undefined, isLearned: boolean): PhaseBadge {
  if (isLearned) {
    return { label: 'выучено', cls: 'badge--learned' };
  }

  switch (phase) {
    case 1:
    case 3:
      return { label: 'учу', cls: 'badge--learning' };
    case 2:
      return { label: 'повторение', cls: 'badge--review' };
    default:
      return { label: 'новое', cls: 'badge--new' };
  }
}

/** «2 из 10» до цели, «20 · цель 10» после — чтобы перевыполнение не читалось как ошибка. */
export function reviewedTodayLabel(summary: { reviewedToday: number; dailyGoal: number }): string {
  if (!summary.dailyGoal || summary.dailyGoal <= 0) {
    return String(summary.reviewedToday);
  }

  return summary.reviewedToday >= summary.dailyGoal
    ? `${summary.reviewedToday} · цель ${summary.dailyGoal}`
    : `${summary.reviewedToday} из ${summary.dailyGoal}`;
}

/** «сегодня в 18:40», «завтра в 09:15» или полная дата. */
export function formatNextDue(isoUtc: string | null | undefined): string {
  if (!isoUtc) {
    return 'скоро';
  }

  const due = new Date(isoUtc);

  if (Number.isNaN(due.getTime())) {
    return 'скоро';
  }

  const now = new Date();
  const time = due.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (due.toDateString() === now.toDateString()) {
    return `сегодня в ${time}`;
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);

  if (due.toDateString() === tomorrow.toDateString()) {
    return `завтра в ${time}`;
  }

  return `${due.toLocaleDateString('ru-RU')} в ${time}`;
}

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (!minutes) {
    return `${seconds} с`;
  }

  return seconds ? `${minutes} мин ${seconds} с` : `${minutes} мин`;
}
