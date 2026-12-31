import { Injectable, inject } from '@angular/core';
import { ThemeService } from './theme.service';

interface TelegramBackButton {
  onClick(handler: () => void): void;
  offClick(handler: () => void): void;
  show(): void;
  hide(): void;
}

/** Минимальный набор методов Telegram.WebApp, которые использует приложение. */
interface TelegramWebApp {
  initData?: string;
  colorScheme?: string;
  ready?: () => void;
  expand?: () => void;
  disableVerticalSwipes?: () => void;
  onEvent?: (event: string, handler: () => void) => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  viewportStableHeight?: number;
  viewportHeight?: number;
  safeAreaInset?: { top?: number; bottom?: number };
  contentSafeAreaInset?: { top?: number; bottom?: number };
  BackButton?: TelegramBackButton;
  close?: () => void;
  openLink?: (url: string) => void;
}

/**
 * Интеграция с Telegram Mini App — перенос ./wwwroot/js/telegram.js.
 * Цвета берутся из палитры сайта (не из --tg-theme-*), от Telegram — только
 * светлая/тёмная схема и безопасные зоны.
 */
@Injectable({ providedIn: 'root' })
export class TelegramService {
  private readonly theme = inject(ThemeService);
  private readonly webApp: TelegramWebApp | null =
    (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp ?? null;

  readonly isActive = Boolean(this.webApp?.initData);

  private backHandler: (() => void) | null = null;

  init(): boolean {
    const app = this.webApp;

    if (!app) {
      return false;
    }

    app.ready?.();
    app.expand?.();

    if (!this.isActive) {
      return false;
    }

    document.body.classList.add('is-telegram');
    app.disableVerticalSwipes?.();

    this.applyTheme();
    app.onEvent?.('themeChanged', () => this.applyTheme());

    this.applyViewport();
    app.onEvent?.('viewportChanged', () => this.applyViewport());
    window.addEventListener('resize', () => this.applyViewport());

    return true;
  }

  initData(): string {
    return this.webApp?.initData ?? '';
  }

  openExternal(url: string): void {
    if (this.webApp?.openLink) {
      this.webApp.openLink(url);
      return;
    }

    window.open(url, '_blank', 'noopener');
  }

  close(): void {
    this.webApp?.close?.();
  }

  showBackButton(handler: () => void): void {
    const back = this.webApp?.BackButton;

    if (!back) {
      return;
    }

    this.hideBackButton();
    this.backHandler = handler;
    back.onClick(handler);
    back.show();
  }

  hideBackButton(): void {
    const back = this.webApp?.BackButton;

    if (!back || this.backHandler === null) {
      return;
    }

    back.offClick(this.backHandler);
    back.hide();
    this.backHandler = null;
  }

  private applyTheme(): void {
    const app = this.webApp;

    if (!app) {
      return;
    }

    this.theme.setForced(app.colorScheme === 'dark' ? 'dark' : 'light');

    // Шапка и фон самого окна Telegram — под палитру сайта (тёмно-зелёную или
    // бумажную), чтобы вокруг зелёного мини-аппа не оставалась синяя рамка.
    const chrome = this.theme.resolved() === 'dark' ? '#111815' : '#f5f2ea';

    try {
      app.setHeaderColor?.(chrome);
      app.setBackgroundColor?.(chrome);
    } catch {
      // Старый клиент Telegram: оставляем его собственные цвета шапки.
    }
  }

  private applyViewport(): void {
    const app = this.webApp;

    if (!app) {
      return;
    }

    const root = document.documentElement;
    const height = app.viewportStableHeight || app.viewportHeight;

    if (height) {
      root.style.setProperty('--app-height', `${height}px`);
    }

    const safe = app.safeAreaInset;

    if (safe) {
      root.style.setProperty('--tg-inset-top', `${safe.top ?? 0}px`);
      root.style.setProperty('--tg-inset-bottom', `${safe.bottom ?? 0}px`);
    }

    const content = app.contentSafeAreaInset;

    if (content) {
      root.style.setProperty('--tg-content-inset-top', `${content.top ?? 0}px`);
      root.style.setProperty('--tg-content-inset-bottom', `${content.bottom ?? 0}px`);
    }
  }
}
