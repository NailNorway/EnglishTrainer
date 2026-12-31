import {
  formatDuration,
  humanInterval,
  initials,
  phaseBadge,
  plural,
  reviewedTodayLabel,
} from './format';

describe('форматирование', () => {
  it('склоняет числительные', () => {
    expect(plural(1, ['слово', 'слова', 'слов'])).toBe('1 слово');
    expect(plural(2, ['слово', 'слова', 'слов'])).toBe('2 слова');
    expect(plural(5, ['слово', 'слова', 'слов'])).toBe('5 слов');
    expect(plural(11, ['слово', 'слова', 'слов'])).toBe('11 слов');
    expect(plural(21, ['слово', 'слова', 'слов'])).toBe('21 слово');
  });

  it('показывает интервал повторения по-человечески', () => {
    expect(humanInterval(5 / 1440)).toBe('через 5 мин');
    expect(humanInterval(0.5)).toBe('через 12 ч');
    expect(humanInterval(2)).toBe('через 2 дн.');
    expect(humanInterval(60)).toBe('через 2 мес.');
  });

  it('считает инициалы и бейдж этапа', () => {
    expect(initials({ displayName: 'Иван Петров' })).toBe('ИП');
    expect(initials({ username: 'ivan' })).toBe('IV');
    expect(phaseBadge(0, false)).toEqual({ label: 'новое', cls: 'badge--new' });
    expect(phaseBadge(2, false)).toEqual({ label: 'повторение', cls: 'badge--review' });
    expect(phaseBadge(null, true)).toEqual({ label: 'выучено', cls: 'badge--learned' });
  });

  it('форматирует прогресс за сегодня и длительность', () => {
    expect(reviewedTodayLabel({ reviewedToday: 2, dailyGoal: 10 })).toBe('2 из 10');
    expect(reviewedTodayLabel({ reviewedToday: 20, dailyGoal: 10 })).toBe('20 · цель 10');
    expect(reviewedTodayLabel({ reviewedToday: 5, dailyGoal: 0 })).toBe('5');
    expect(formatDuration(30)).toBe('30 с');
    expect(formatDuration(65)).toBe('1 мин 5 с');
    expect(formatDuration(120)).toBe('2 мин');
  });
});
