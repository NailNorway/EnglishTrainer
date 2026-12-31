import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import type { Profile } from '../../core/models';
import { IconComponent } from '../../ui/icon';

@Component({
  selector: 'app-settings',
  imports: [FormsModule, IconComponent],
  templateUrl: './settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly speech = inject(SpeechService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  protected readonly savingTimeZone = signal(false);
  protected readonly profile = signal<Profile | null>(null);

  protected readonly newWordsPerDay = signal(10);
  protected readonly maxCardsPerSession = signal(30);
  protected readonly dailyGoal = signal(10);
  protected readonly reminderTime = signal('09:00');
  protected readonly reminderEnabled = signal(true);
  protected readonly transcriptionUpfront = signal(false);

  protected readonly timeZone = signal('UTC');
  protected readonly timeZones = signal<string[]>([]);

  protected readonly speechGroups = computed(() => {
    const options = this.speech.options();
    return {
      native: options.filter((voice) => voice.kind === 'native'),
      online: options.filter((voice) => voice.kind === 'online'),
    };
  });

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const profile = await this.api.get<Profile>('/api/me');
      this.profile.set(profile);
      this.auth.setUser(profile.user);
      this.fill(profile);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Не удалось загрузить настройки',
      );
    } finally {
      this.loading.set(false);
    }
  }

  private fill(profile: Profile): void {
    const settings = profile.settings;
    this.newWordsPerDay.set(settings.newWordsPerDay);
    this.maxCardsPerSession.set(settings.maxCardsPerSession);
    this.dailyGoal.set(settings.dailyGoal);
    this.reminderTime.set(String(settings.reminderTime).slice(0, 5));
    this.reminderEnabled.set(settings.dailyReminderEnabled);
    this.transcriptionUpfront.set(settings.showTranscriptionUpfront);

    const current = profile.user.timeZoneId;
    let zones: string[];

    try {
      zones = typeof Intl.supportedValuesOf === 'function'
        ? Intl.supportedValuesOf('timeZone')
        : ['UTC', 'Europe/Moscow', 'Europe/Berlin', 'Europe/London', 'Asia/Almaty', 'Asia/Tbilisi', 'America/New_York'];
    } catch {
      zones = ['UTC', 'Europe/Moscow', 'Europe/Berlin', 'Europe/London', 'Asia/Almaty', 'Asia/Tbilisi', 'America/New_York'];
    }

    this.timeZones.set(zones.includes(current) ? zones : [current, ...zones]);
    this.timeZone.set(current);
  }

  protected retry(): void {
    void this.load();
  }

  protected setNumber(
    field: 'newWords' | 'maxCards' | 'dailyGoal',
    value: unknown,
  ): void {
    const number = Number(value) || 0;

    if (field === 'newWords') this.newWordsPerDay.set(number);
    else if (field === 'maxCards') this.maxCardsPerSession.set(number);
    else this.dailyGoal.set(number);
  }

  protected async save(): Promise<void> {
    if (this.saving()) {
      return;
    }

    const time = this.reminderTime();
    const body = {
      newWordsPerDay: Number(this.newWordsPerDay()),
      maxCardsPerSession: Number(this.maxCardsPerSession()),
      dailyGoal: Number(this.dailyGoal()),
      dailyReminderEnabled: this.reminderEnabled(),
      showTranscriptionUpfront: this.transcriptionUpfront(),
      // input type=time отдаёт часы и минуты, сервер ждёт TimeOnly — добавляем секунды.
      reminderTime: time.length === 5 ? `${time}:00` : time,
    };

    this.saving.set(true);

    try {
      await this.api.put('/api/me/settings', body);
      this.toast.show('Настройки сохранены', 'ok');
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось сохранить настройки',
        'error',
      );
    } finally {
      this.saving.set(false);
    }
  }

  protected reset(): void {
    void this.load();
  }

  protected setListeningMode(value: string): void {
    const mode = value === 'translation' ? 'translation' : 'audio';
    this.speech.setListeningMode(mode);
    this.toast.show(
      mode === 'translation'
        ? 'Вопросы на слух будут показываться переводом'
        : 'Вопросы на слух снова озвучиваются',
      'ok',
    );
  }

  protected setVoice(voiceId: string): void {
    this.speech.setSelectedVoice(voiceId);
    this.toast.show('Голос озвучки сохранён', 'ok');
  }

  protected testVoice(): void {
    this.speech.speak('Hello! This is how your English voice sounds.');
  }

  protected detectTimeZone(): void {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zones = this.timeZones();

    if (detected && !zones.includes(detected)) {
      this.timeZones.set([...zones, detected].sort());
    }

    this.timeZone.set(detected);
  }

  protected async saveTimeZone(): Promise<void> {
    if (this.savingTimeZone()) {
      return;
    }

    const timeZoneId = this.timeZone();
    this.savingTimeZone.set(true);

    try {
      await this.api.put('/api/me/timezone', { timeZoneId });
      this.toast.show(`Часовой пояс: ${timeZoneId}`, 'ok');
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось сменить часовой пояс',
        'error',
      );
    } finally {
      this.savingTimeZone.set(false);
    }
  }
}
