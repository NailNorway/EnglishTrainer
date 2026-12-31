import { Injectable, signal } from '@angular/core';

type ListeningMode = 'audio' | 'translation';

const LISTENING_MODE_KEY = 'englishtrainer.listeningMode';

/**
 * Озвучка через системный синтез речи (Web Speech API).
 * Это упрощённый перенос speech.js: онлайн-голоса и выбор голоса добавим
 * отдельным шагом; сейчас используются английские голоса браузера.
 */
@Injectable({ providedIn: 'root' })
export class SpeechService {
  readonly canSpeak =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  private readonly listeningModeSignal = signal<ListeningMode>(this.readStoredMode());
  readonly listeningMode = this.listeningModeSignal.asReadonly();

  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (!this.canSpeak) {
      return;
    }

    this.loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => this.loadVoices());
  }

  getListeningMode(): ListeningMode {
    return this.listeningModeSignal();
  }

  setListeningMode(mode: ListeningMode): void {
    this.listeningModeSignal.set(mode);

    try {
      localStorage.setItem(LISTENING_MODE_KEY, mode);
    } catch {
      // Приватный режим — выбор не запомнится.
    }
  }

  speak(text: string | null | undefined, rate = 0.9): void {
    if (!this.canSpeak || !text) {
      return;
    }

    try {
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = rate;

      const voice =
        this.voices.find((item) => item.lang === 'en-US') ??
        this.voices.find((item) => item.lang.toLowerCase().startsWith('en'));

      if (voice) {
        utterance.voice = voice;
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // Синтез речи не должен ломать тренировку.
    }
  }

  stop(): void {
    if (!this.canSpeak) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  private loadVoices(): void {
    try {
      this.voices = window.speechSynthesis.getVoices();
    } catch {
      this.voices = [];
    }
  }

  private readStoredMode(): ListeningMode {
    try {
      return localStorage.getItem(LISTENING_MODE_KEY) === 'translation' ? 'translation' : 'audio';
    } catch {
      return 'audio';
    }
  }
}
