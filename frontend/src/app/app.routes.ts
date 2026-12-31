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
        loadComponent: () =>
          import('./pages/placeholder/placeholder').then((m) => m.PlaceholderPage),
        title: 'Друзья — EnglishTrainer',
        data: { heading: 'Друзья', icon: 'users' },
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./pages/placeholder/placeholder').then((m) => m.PlaceholderPage),
        title: 'Настройки — EnglishTrainer',
        data: { heading: 'Настройки', icon: 'settings' },
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./pages/placeholder/placeholder').then((m) => m.PlaceholderPage),
        title: 'Профиль — EnglishTrainer',
        data: { heading: 'Профиль', icon: 'user' },
      },
      {
        path: 'progress',
        loadComponent: () =>
          import('./pages/placeholder/placeholder').then((m) => m.PlaceholderPage),
        title: 'Удержание — EnglishTrainer',
        data: { heading: 'Удержание', icon: 'chart' },
      },
      {
        path: 'updates',
        loadComponent: () =>
          import('./pages/placeholder/placeholder').then((m) => m.PlaceholderPage),
        title: 'Что нового — EnglishTrainer',
        data: { heading: 'Что нового', icon: 'refresh' },
      },
      {
        path: 'user/:username',
        loadComponent: () =>
          import('./pages/placeholder/placeholder').then((m) => m.PlaceholderPage),
        title: 'Профиль игрока — EnglishTrainer',
        data: { heading: 'Профиль игрока', icon: 'user' },
      },
      { path: '', pathMatch: 'full', redirectTo: 'study' },
    ],
  },
  { path: '**', redirectTo: '' },
];
