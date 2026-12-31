import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from './api.service';

/** Закрытые разделы: без токена — на форму входа. */
export const authGuard: CanActivateFn = () => {
  const api = inject(ApiService);
  const router = inject(Router);

  return api.getToken() ? true : router.parseUrl('/login');
};

/** Вход и главная для гостя: с токеном сразу в тренировку. */
export const guestGuard: CanActivateFn = () => {
  const api = inject(ApiService);
  const router = inject(Router);

  return api.getToken() ? router.parseUrl('/study') : true;
};
