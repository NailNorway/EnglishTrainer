import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../../ui/icon';

/**
 * Временная заглушка для разделов, которые ещё не перенесены в Angular.
 * Каждый следующий шаг миграции заменяет одну такую заглушку настоящим экраном.
 */
@Component({
  selector: 'app-placeholder',
  imports: [IconComponent],
  template: `
    <div class="empty" role="status" aria-live="polite">
      <div class="empty__icon"><app-icon [name]="icon()" /></div>
      <div class="empty__title">{{ heading() }}</div>
      <p class="empty__text">
        Этот раздел ещё не перенесён в Angular-версию интерфейса.
        Он продолжает работать в прежней версии приложения и появится здесь на одном из следующих шагов.
      </p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlaceholderPage {
  readonly heading = input('Раздел');
  readonly icon = input('bulb');
}
