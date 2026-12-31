import { Injectable, computed, signal } from '@angular/core';

const STORAGE_KEY = 'englishtrainer.theme';
type ThemeMode = 'auto' | 'light' | 'dark';
type ResolvedTheme = 'light' | 'dark';

const MODES: readonly ThemeMode[] = ['auto', 'light', 'dark'];

/**
 * Тема оформления — перенос ./wwwroot/js/theme.js.
 * Выбранный режим хранится в localStorage, а на <html> выставляется уже
 * разрешённое значение `light` или `dark`.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly modeSignal = signal<ThemeMode>(this.readStoredMode());
  private readonly forcedSignal = signal<ResolvedTheme | null>(null);
  private readonly systemDarkSignal = signal(false);

  readonly mode = this.modeSignal.asReadonly();
  readonly resolved = computed<ResolvedTheme>(() => {
    const forced = this.forcedSignal();

    if (forced !== null) {
      return forced;
    }

    const mode = this.modeSignal();

    if (mode === 'auto') {
      return this.systemDarkSignal() ? 'dark' : 'light';
    }

    return mode;
  });

  constructor() {
    try {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      this.systemDarkSignal.set(media.matches);

      // Смена системной темы должна применяться на лету.
      media.addEventListener('change', (event) => {
        this.systemDarkSignal.set(event.matches);
        this.apply();
      });
    } catch {
      // matchMedia недоступен — остаётся ручной выбор темы.
    }

    this.apply();
  }

  setMode(next: string): void {
    const mode: ThemeMode = MODES.includes(next as ThemeMode) ? (next as ThemeMode) : 'auto';
    this.modeSignal.set(mode);

    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Приватный режим браузера — тема работает, просто не запоминается.
    }

    this.apply();
  }

  /** Переключает между светлой и тёмной, отталкиваясь от того, что видно сейчас. */
  toggle(): ThemeMode {
    this.setMode(this.resolved() === 'dark' ? 'light' : 'dark');
    return this.modeSignal();
  }

  /** Навязывает тему извне (Telegram). `null` возвращает управление пользователю. */
  setForced(value: ResolvedTheme | null): void {
    this.forcedSignal.set(value === 'dark' || value === 'light' ? value : null);
    this.apply();
  }

  private apply(): void {
    const root = document.documentElement;
    root.dataset['theme'] = this.resolved();
    root.dataset['themeMode'] = this.modeSignal();
  }

  private readStoredMode(): ThemeMode {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return MODES.includes(stored as ThemeMode) ? (stored as ThemeMode) : 'auto';
    } catch {
      return 'auto';
    }
  }
}
