import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import type { Activity, RetentionInsights } from '../../core/models';
import { IconComponent } from '../../ui/icon';

const INTERVAL_LABELS: Record<string, string> = {
  'new': 'Первое знакомство',
  'same-day': 'В тот же день',
  '1-3': 'Через 1–3 дня',
  '4-7': 'Через 4–7 дней',
  '8-20': 'Через 8–20 дней',
  '21+': 'Через 21 день и позже',
};

const EXERCISE_LABELS: Record<number, string> = {
  0: 'Выбор перевода',
  1: 'Ввод по переводу',
  2: 'Аудирование слова',
  3: 'Написание',
  4: 'Слово в контексте',
  5: 'Аудирование предложения',
};

const ACTIVITY_DAYS = 365;
const activityDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

@Component({
  selector: 'app-progress',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './progress.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly activityScroll = viewChild<ElementRef<HTMLDivElement>>('activityScroll');

  protected readonly days = signal(90);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly data = signal<RetentionInsights | null>(null);
  protected readonly activity = signal<Activity | null>(null);

  protected readonly activityOptions = [30, 90, 180];

  protected readonly leadingIndexes = computed(() => {
    const days = this.activity()?.days ?? [];

    if (!days.length) {
      return [];
    }

    const firstWeekday = (new Date(`${days[0].date}T00:00:00`).getDay() + 6) % 7;
    return Array.from({ length: firstWeekday }, (_, index) => index);
  });

  protected readonly activityDays = computed(() => this.activity()?.days ?? []);

  protected readonly activeDays = computed(
    () => this.activityDays().filter((day) => Number(day.reviewedCount) > 0).length,
  );

  protected readonly totalAnswers = computed(() =>
    this.activityDays().reduce((sum, day) => sum + Number(day.reviewedCount || 0), 0),
  );

  protected readonly activityCells = computed(() =>
    this.activityDays().map((day) => {
      const count = Number(day.reviewedCount || 0);
      const date = new Date(`${day.date}T00:00:00`);
      const label = `${activityDateFormatter.format(date)}: ${
        count > 0 ? `${count} ${count === 1 ? 'ответ' : 'ответов'}` : 'ответов не было'
      }`;
      return { date: day.date, count, active: count > 0, label };
    }),
  );

  protected readonly intervalRows = computed(() =>
    (this.data()?.byInterval ?? []).map((bucket) => ({
      label: INTERVAL_LABELS[bucket.key] ?? bucket.key,
      reviewed: bucket.reviewed,
      percent: Math.round(bucket.accuracy * 100),
    })),
  );

  protected readonly exerciseRows = computed(() =>
    (this.data()?.byExercise ?? []).map((bucket) => ({
      label: EXERCISE_LABELS[bucket.exercise] ?? `Упражнение ${bucket.exercise}`,
      reviewed: bucket.reviewed,
      percent: Math.round(bucket.accuracy * 100),
    })),
  );

  protected readonly dailyRows = computed(() =>
    (this.data()?.daily ?? []).slice(-30).map((point) => ({
      date: point.date,
      label: point.date.slice(5),
      reviewed: point.reviewed,
      percent: Math.round(point.accuracy * 100),
      height: Math.max(4, Math.round(point.accuracy * 100)),
    })),
  );

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const today = new Date();
      const first = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - (ACTIVITY_DAYS - 1),
      );

      const [data, activity] = await Promise.all([
        this.api.get<RetentionInsights>(`/api/stats/retention?days=${this.days()}`),
        this.api.get<Activity>(
          `/api/stats/activity?from=${this.localDateKey(first)}&to=${this.localDateKey(today)}`,
        ),
      ]);

      this.data.set(data);
      this.activity.set(activity);

      // Календарь прокручивается к самому свежему дню — сегодняшнему.
      setTimeout(() => {
        const element = this.activityScroll()?.nativeElement;

        if (element) {
          element.scrollLeft = element.scrollWidth;
        }
      }, 0);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Не удалось загрузить статистику',
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected retry(): void {
    void this.load();
  }

  protected changeDays(value: string | number): void {
    this.days.set(Number(value));
    void this.load();
  }

  protected percent(accuracy: number): number {
    return Math.round(accuracy * 100);
  }

  protected answersWord(count: number): string {
    return count === 1 ? 'ответ' : 'ответов';
  }

  private localDateKey(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
}
