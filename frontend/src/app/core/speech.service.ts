import { Injectable, computed, signal } from '@angular/core';

type ListeningMode = 'audio' | 'translation';
export type SpeechVoiceKind = 'native' | 'online';

export interface SpeechOption {
  id: string;
  kind: SpeechVoiceKind;
  name: string;
  lang: string;
  label: string;
  recommended: boolean;
  voice?: SpeechSynthesisVoice;
}

const LISTENING_MODE_KEY = 'englishtrainer.listeningMode';
const VOICE_KEY = 'englishtrainer.speech.voice';
const ONLINE_PREFIX = 'online:';
const ONLINE_CHUNK_LENGTH = 180;

/**
 * Онлайн-голоса — запасной путь для WebView, где системный синтез отсутствует
 * или отдаёт только старый голос. Тот же публичный голосовой поток, разные
 * английские акценты. Для него нужен интернет, а текст уходит в Google Translate.
 */
const ONLINE_VOICES = [
  { code: 'en-US', name: 'Американский' },
  { code: 'en-GB', name: 'Британский' },
  { code: 'en-AU', name: 'Австралийский' },
  { code: 'en-IN', name: 'Индийский' },
  { code: 'en-CA', name: 'Канадский' },
  { code: 'en-NZ', name: 'Новозеландский' },
] as const;

/**
 * Озвучка через Web Speech API — полный перенос ./wwwroot/js/speech.js:
 * ранжирование системных голосов, выбор в настройках, онлайн-акценты и
 * переключение способа показа вопросов «на слух».
 */
@Injectable({ providedIn: 'root' })
export class SpeechService {
  private readonly synth: SpeechSynthesis | null =
    typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null;

  private readonly onlineAvailable =
    typeof window !== 'undefined' && typeof window.Audio === 'function';

  private readonly listeningModeSignal = signal<ListeningMode>(
    this.readPreference(LISTENING_MODE_KEY) === 'translation' ? 'translation' : 'audio',
  );
  readonly listeningMode = this.listeningModeSignal.asReadonly();

  private readonly voicesVersion = signal(0);
  private readonly savedVoiceSignal = signal(this.readPreference(VOICE_KEY));

  private activeAudio: HTMLAudioElement | null = null;
  private speechRun = 0;

  /** Все варианты озвучки: системные голоса браузера и онлайн-акценты. */
  readonly options = computed<SpeechOption[]>(() => {
    this.voicesVersion();
    return this.buildOptions();
  });

  /** Выбранный голос (или лучший доступный по умолчанию). */
  readonly selectedVoiceId = computed(() => this.resolveChosen(this.options())?.id ?? '');

  constructor() {
    if (this.synth) {
      this.loadVoices();
      this.synth.addEventListener?.('voiceschanged', () => {
        this.loadVoices();
        this.voicesVersion.update((value) => value + 1);
      });
    }
  }

  get canSpeak(): boolean {
    return Boolean(this.synth) || this.onlineAvailable;
  }

  get hasNativeEnglishVoices(): boolean {
    return this.getEnglishVoices().length > 0;
  }

  setListeningMode(mode: ListeningMode): void {
    this.listeningModeSignal.set(mode);
    this.writePreference(LISTENING_MODE_KEY, mode);
  }

  setSelectedVoice(voiceId: string): void {
    this.savedVoiceSignal.set(voiceId || '');

    if (voiceId) {
      this.writePreference(VOICE_KEY, voiceId);
    } else {
      this.removePreference(VOICE_KEY);
    }
  }

  /** Произносит текст выбранным голосом. */
  speak(text: string | null | undefined, rate = 0.9): boolean {
    if (!text) {
      return false;
    }

    const option = this.resolveChosen(this.options());

    if (option?.kind === 'online') {
      return this.speakOnline(text, rate, option);
    }

    return this.speakNative(text, rate, option?.voice ?? null);
  }

  /** Прерывает произношение при уходе с карточки/страницы. */
  stop(): void {
    this.speechRun++;
    this.stopAudio();

    try {
      this.synth?.cancel();
    } catch {
      // ignore
    }
  }

  /** Разбивает текст по границам слов для онлайн-озвучки. */
  splitForSpeech(text: string | null | undefined, limit = ONLINE_CHUNK_LENGTH): string[] {
    const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();

    if (!normalized) return [];
    if (normalized.length <= limit) return [normalized];

    const chunks: string[] = [];
    let rest = normalized;

    while (rest.length > limit) {
      let cut = rest.lastIndexOf(' ', limit);
      if (cut < Math.floor(limit / 2)) cut = limit;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }

    if (rest) chunks.push(rest);
    return chunks.filter(Boolean);
  }

  private buildOptions(): SpeechOption[] {
    const native: SpeechOption[] = this.getEnglishVoices().map((voice, index) => ({
      id: voice.voiceURI,
      kind: 'native' as const,
      name: voice.name,
      lang: voice.lang,
      label: `${voice.name} — ${this.voiceLanguageName(voice.lang)}`,
      recommended: index === 0 && this.qualityScore(voice) >= 45,
      voice,
    }));

    if (!this.onlineAvailable) {
      return native;
    }

    const bestNative = native.find((voice) => voice.recommended);
    const online: SpeechOption[] = ONLINE_VOICES.map((voice) => ({
      id: `${ONLINE_PREFIX}${voice.code}`,
      kind: 'online' as const,
      name: `Онлайн · ${voice.name}`,
      lang: voice.code,
      label: `Онлайн · ${voice.name}`,
      recommended: !bestNative && voice.code === 'en-US',
    }));

    return [...native, ...online];
  }

  private resolveChosen(options: SpeechOption[]): SpeechOption | null {
    const saved = this.savedVoiceSignal();

    if (saved) {
      const remembered = options.find((option) => option.id === saved);
      if (remembered) return remembered;
    }

    const bestNative = options.find((option) => option.kind === 'native' && option.recommended);
    if (bestNative) return bestNative;

    // В Telegram WebView системный список часто пуст или содержит один старый
    // голос. Тогда по умолчанию выбираем онлайн-акцент, а не плохой звук.
    return (
      options.find((option) => option.kind === 'online' && option.lang === 'en-US') ??
      options.find((option) => option.kind === 'native') ??
      options[0] ??
      null
    );
  }

  private getEnglishVoices(): SpeechSynthesisVoice[] {
    if (!this.synth?.getVoices) {
      return [];
    }

    return this.rankVoices((this.synth.getVoices() ?? []).filter((voice) => this.isEnglish(voice)));
  }

  private loadVoices(): void {
    try {
      this.synth?.getVoices();
    } catch {
      // Список голосов ещё не готов — придёт voiceschanged.
    }
  }

  private rankVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
    return [...voices].sort(
      (first, second) =>
        this.qualityScore(second) - this.qualityScore(first) ||
        String(first.name ?? '').localeCompare(String(second.name ?? ''), 'en'),
    );
  }

  private qualityScore(voice: SpeechSynthesisVoice): number {
    const name = `${voice.name ?? ''} ${voice.voiceURI ?? ''}`.toLowerCase();
    const lang = String(voice.lang ?? '').replace('_', '-').toLowerCase();

    let score = 0;

    if (/natural|neural/.test(name)) score += 100;
    if (/google/.test(name)) score += 80;

    if (/\b(samantha|alex|daniel|karen|moira|tessa|allison|ava|serena|zoe|stephanie|kate|tom|aria|guy|jenny|ryan|sonia|libby)\b/.test(name)) {
      score += 45;
    }

    if (lang === 'en-us') score += 15;
    else if (lang === 'en-gb') score += 12;
    else if (lang.startsWith('en')) score += 6;

    if (voice.localService) score += 5;

    if (/microsoft (david|zira|mark|hazel|george|susan)/.test(name)) score -= 15;
    if (/espeak|festival|compact|novelty|bad news|good news|bahh|bells|boing|bubbles|cellos|wobble|organ|jester|superstar|zarvox|trinoids|whisper|grandma|grandpa|rocko|sandy|shelley|flo|eddy|reed/.test(name)) {
      score -= 120;
    }

    return score;
  }

  private isEnglish(voice: SpeechSynthesisVoice): boolean {
    return /^en([-_]|$)/i.test(voice.lang ?? '');
  }

  private voiceLanguageName(lang: string): string {
    const normalized = String(lang ?? '').replace('_', '-').toLowerCase();

    if (normalized === 'en-us') return 'американский';
    if (normalized === 'en-gb') return 'британский';
    if (normalized === 'en-au') return 'австралийский';
    if (normalized === 'en-ca') return 'канадский';
    if (normalized === 'en-ie') return 'ирландский';
    if (normalized === 'en-in') return 'индийский';
    if (normalized === 'en-nz') return 'новозеландский';

    return normalized || 'английский';
  }

  private speakNative(text: string, rate: number, voice: SpeechSynthesisVoice | null): boolean {
    if (!this.synth) {
      return false;
    }

    this.stopAudio();

    try {
      this.synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voice?.lang?.replace('_', '-') ?? 'en-US';
      utterance.rate = rate;

      if (voice) {
        utterance.voice = voice;
      }

      this.synth.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }

  private speakOnline(text: string, rate: number, option: SpeechOption): boolean {
    if (!this.onlineAvailable) {
      return this.speakNative(text, rate, null);
    }

    const chunks = this.splitForSpeech(text);

    if (chunks.length === 0) {
      return false;
    }

    this.stopAudio();
    try {
      this.synth?.cancel();
    } catch {
      // ignore
    }

    const run = this.speechRun;
    let index = 0;

    const playNext = (): void => {
      if (run !== this.speechRun) return;

      const audio = new Audio(this.onlineSpeechUrl(chunks[index], option.lang));
      const currentIndex = index++;
      this.activeAudio = audio;

      audio.addEventListener(
        'ended',
        () => {
          if (run !== this.speechRun) return;

          if (index < chunks.length) {
            playNext();
          } else {
            this.activeAudio = null;
          }
        },
        { once: true },
      );

      audio.addEventListener(
        'error',
        () => {
          if (run === this.speechRun && this.activeAudio === audio) {
            this.activeAudio = null;
            this.speakNative(text, rate, null);
          }
        },
        { once: true },
      );

      audio.playbackRate = Math.min(1.2, Math.max(0.5, rate));
      const playback = audio.play?.();

      if (playback?.catch) {
        playback.catch(() => {
          // Autoplay-политика или сеть: не оставляем человека без звука.
          if (run === this.speechRun && this.activeAudio === audio && currentIndex === 0) {
            this.activeAudio = null;
            this.speakNative(text, rate, null);
          }
        });
      }
    };

    playNext();
    return true;
  }

  private onlineSpeechUrl(text: string, lang: string): string {
    const query = new URLSearchParams({
      ie: 'UTF-8',
      client: 'tw-ob',
      q: text,
      tl: lang,
      total: '1',
      idx: '0',
      textlen: String(text.length),
    });

    return `https://translate.google.com/translate_tts?${query}`;
  }

  private stopAudio(): void {
    if (this.activeAudio) {
      this.activeAudio.pause?.();
      this.activeAudio = null;
    }
  }

  private readPreference(key: string): string {
    try {
      return window.localStorage?.getItem(key) ?? '';
    } catch {
      return '';
    }
  }

  private writePreference(key: string, value: string): void {
    try {
      window.localStorage?.setItem(key, value);
    } catch {
      // Выбор не сохранится между визитами, но продолжит действовать сейчас.
    }
  }

  private removePreference(key: string): void {
    try {
      window.localStorage?.removeItem(key);
    } catch {
      // ignore
    }
  }
}
