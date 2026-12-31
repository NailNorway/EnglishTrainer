import { Injectable, signal } from '@angular/core';

/** Индикатор загрузки поверх страницы. */
@Injectable({ providedIn: 'root' })
export class LoaderService {
  private readonly visibleSignal = signal(false);
  readonly visible = this.visibleSignal.asReadonly();

  set(on: boolean): void {
    this.visibleSignal.set(on);
  }
}
