import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Иконка из SVG-спрайта, описанного один раз в app.html. */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg class="icon" [class.icon--sm]="small()" aria-hidden="true">
    <use [attr.href]="'#i-' + name()"></use>
  </svg>`,
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly small = input(false);
}
