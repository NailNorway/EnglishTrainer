import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';

/**
 * Адреса приложения. Публичные SEO-страницы каталога и грамматики пока
 * остаются серверными (Razor) и на этот роутер не завязаны.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/home/home').then((m) => m.HomePage),
    title: 'EnglishTrainer — тренажёр словарного запаса',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/auth/auth').then((m) => m.AuthPage),
    title: 'Вход — EnglishTrainer',
  },
  {
    path: 'forgot',
    loadComponent: () => import('./pages/forgot/forgot').then((m) => m.ForgotPage),
    title: 'Восстановление пароля — EnglishTrainer',
  },
  {
    path: 'reset',
    loadComponent: () => import('./pages/reset/reset').then((m) => m.ResetPage),
    title: 'Новый пароль — EnglishTrainer',
  },
  {
    path: 'updates',
    loadComponent: () => import('./pages/updates/updates').then((m) => m.UpdatesPage),
    title: 'Что нового — EnglishTrainer',
  },
  {
    path: 'telegram',
    loadComponent: () =>
      import('./pages/telegram-link/telegram-link').then((m) => m.TelegramLinkPage),
    title: 'Привязка Telegram — EnglishTrainer',
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      {
        path: 'study/session',
        loadComponent: () => import('./pages/session/session').then((m) => m.SessionPage),
        title: 'Тренировка — EnglishTrainer',
      },
      {
        path: 'study/deck/:slug',
        loadComponent: () =>
          import('./pages/deck-words/deck-words').then((m) => m.DeckWordsPage),
        title: 'Слова колоды — EnglishTrainer',
      },
      {
        path: 'study',
        loadComponent: () => import('./pages/study/study').then((m) => m.StudyPage),
        title: 'Тренировка — EnglishTrainer',
      },
      {
        path: 'words',
        loadComponent: () => import('./pages/words/words').then((m) => m.WordsPage),
        title: 'Слова — EnglishTrainer',
      },
      {
        path: 'words/:scope',
        loadComponent: () => import('./pages/words/words').then((m) => m.WordsPage),
        title: 'Слова — EnglishTrainer',
      },
      {
        path: 'favorites',
        loadComponent: () => import('./pages/favorites/favorites').then((m) => m.FavoritesPage),
        title: 'Избранное — EnglishTrainer',
      },
      {
        path: 'friends',
        loadComponent: () => import('./pages/friends/friends').then((m) => m.FriendsPage),
        title: 'Друзья — EnglishTrainer',
      },
      {
        path: 'settings',
        loadComponent: () => import('./pages/settings/settings').then((m) => m.SettingsPage),
        title: 'Настройки — EnglishTrainer',
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile').then((m) => m.ProfilePage),
        title: 'Профиль — EnglishTrainer',
      },
      {
        path: 'progress',
        loadComponent: () => import('./pages/progress/progress').then((m) => m.ProgressPage),
        title: 'Удержание — EnglishTrainer',
      },
      {
        path: 'user/:username',
        loadComponent: () => import('./pages/user/user').then((m) => m.UserPage),
        title: 'Профиль игрока — EnglishTrainer',
      },
      { path: '', pathMatch: 'full', redirectTo: 'study' },
    ],
  },
  { path: '**', redirectTo: '' },
];
