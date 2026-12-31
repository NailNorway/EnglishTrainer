import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { initials } from '../core/format';

/** Кружок пользователя: загруженное фото или инициалы. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="avatar" [class.avatar--sm]="small()" [class.avatar--lg]="large()">
      @if (avatarUrl()) {
        <img [src]="avatarUrl()" alt="" loading="lazy">
      } @else {
        {{ initialsText() }}
      }
    </div>
  `,
})
export class AvatarComponent {
  readonly avatarUrl = input<string | null | undefined>(null);
  readonly displayName = input<string | null | undefined>(null);
  readonly username = input<string | null | undefined>(null);
  readonly email = input<string | null | undefined>(null);
  readonly small = input(false);
  readonly large = input(false);

  protected readonly initialsText = computed(() =>
    initials({
      displayName: this.displayName(),
      username: this.username(),
      email: this.email(),
    }),
  );
}
