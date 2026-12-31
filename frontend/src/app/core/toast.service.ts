import { Injectable, signal } from '@angular/core';

export type ToastKind = '' | 'ok' | 'error';

/** Уведомление внизу экрана — перенос функции toast() из ui.js. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly messageSignal = signal('');
  private readonly kindSignal = signal<ToastKind>('');
  private readonly visibleSignal = signal(false);

  readonly message = this.messageSignal.asReadonly();
  readonly kind = this.kindSignal.asReadonly();
  readonly visible = this.visibleSignal.asReadonly();

  private timer: ReturnType<typeof setTimeout> | null = null;

  show(message: string, kind: ToastKind = ''): void {
    this.messageSignal.set(message);
    this.kindSignal.set(kind);
    this.visibleSignal.set(true);

    if (this.timer) {
      clearTimeout(this.timer);
    }

    // Ошибку нужно успеть прочитать; обычное подтверждение скрывается быстрее.
    this.timer = setTimeout(() => this.visibleSignal.set(false), kind === 'error' ? 6000 : 4200);
  }

  hide(): void {
    this.visibleSignal.set(false);
  }
}
