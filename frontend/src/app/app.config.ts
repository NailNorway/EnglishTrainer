import {
  ApplicationConfig,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Старые закладки и письма хранят адрес с хешем (#/friends). Переписываем
    // его в обычный путь до первого маршрута — так же, как это делал прежний
    // интерфейс. Хеш с токеном сброса пароля (#token=…) не трогаем: его
    // разбирает сама страница установки нового пароля.
    provideAppInitializer(() => {
      const hash = window.location.hash;

      if (hash.startsWith('#/')) {
        window.history.replaceState(null, '', hash.slice(1));
      }
    }),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
  ],
};
