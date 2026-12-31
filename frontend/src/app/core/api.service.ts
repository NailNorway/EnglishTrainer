import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export const TOKEN_KEY = 'englishtrainer.token';
const REQUEST_TIMEOUT_MS = 20_000;

/** Ошибка запроса с сохранённым кодом ответа: по нему страницы решают, что делать. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  anonymous?: boolean;
  quiet?: boolean;
}

/**
 * Клиент API — перенос ./wwwroot/js/api.js.
 * Единственное место, где выполняется fetch: пути, заголовки, разбор ошибок
 * и работа с токеном собраны здесь, поэтому страницы занимаются только разметкой.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly unauthorizedSubject = new Subject<void>();
  readonly unauthorized$ = this.unauthorizedSubject.asObservable();

  getToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setToken(value: string | null): void {
    try {
      if (value) {
        localStorage.setItem(TOKEN_KEY, value);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      // Приватный режим браузера запрещает запись — сеанс просто не запомнится.
    }
  }

  get<T>(path: string, options: Omit<ApiRequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(
    path: string,
    body?: unknown,
    options: Omit<ApiRequestOptions, 'method' | 'body'> = {},
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  put<T>(
    path: string,
    body?: unknown,
    options: Omit<ApiRequestOptions, 'method' | 'body'> = {},
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  delete<T>(path: string, options: Omit<ApiRequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }

  /** Загрузка файла (аватар): Content-Type не задаётся — его выставит браузер. */
  async upload<T>(path: string, formData: FormData, method = 'POST'): Promise<T> {
    const headers: Record<string, string> = {};
    const token = this.getToken();

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(path, {
        method,
        headers,
        body: formData,
        signal: controller.signal,
      });

      return await this.unwrap<T>(response, method, path, false, false);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw this.transportError(error);
    } finally {
      clearTimeout(timer);
    }
  }

  async request<T>(
    path: string,
    { method = 'GET', body, anonymous = false, quiet = false }: ApiRequestOptions = {},
  ): Promise<T> {
    const headers: Record<string, string> = {};

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    if (!anonymous) {
      const token = this.getToken();

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });

      return await this.unwrap<T>(response, method, path, anonymous, quiet);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw this.transportError(error);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Общий разбор ответа: коды, текст ошибки и признак истёкшего сеанса. */
  private async unwrap<T>(
    response: Response,
    method: string,
    path: string,
    anonymous: boolean,
    quiet: boolean,
  ): Promise<T> {
    if (response.status === 401 && !anonymous) {
      this.unauthorizedSubject.next();
      throw new ApiError('Сеанс истёк, войдите заново.', 401);
    }

    if (response.status === 204) {
      return null as T;
    }

    const text = await response.text();
    const payload = text ? this.safeParse(text) : null;

    if (!response.ok) {
      let message = (payload?.['detail'] as string | undefined) || (payload?.['title'] as string | undefined) || '';

      if (response.status >= 500) {
        message = 'Сервер временно недоступен. Попробуйте ещё раз через минуту.';
      } else if (!message) {
        message =
          response.status === 429
            ? 'Слишком много попыток. Попробуйте чуть позже.'
            : `Не удалось выполнить действие (ошибка ${response.status}).`;
      }

      if (!quiet) {
        console.warn(`API ${method} ${path} → ${response.status}: ${message}`);
      }

      throw new ApiError(message, response.status);
    }

    return payload as T;
  }

  /** Сетевая ошибка и таймаут: показываем человеку причину и что делать дальше. */
  private transportError(error: unknown): ApiError {
    if (error instanceof Error && error.name === 'AbortError') {
      return new ApiError(
        'Сервер отвечает слишком долго. Проверьте соединение и попробуйте ещё раз.',
        0,
      );
    }

    return new ApiError(
      'Нет соединения с сервером. Проверьте интернет и попробуйте ещё раз.',
      0,
    );
  }

  private safeParse(text: string): Record<string, unknown> | null {
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      // Не-JSON ответ (например, страница ошибки прокси) не должен ломать разбор.
      return null;
    }
  }
}
