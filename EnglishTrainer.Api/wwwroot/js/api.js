/*
 * Клиент API.
 *
 * Единственное место, где выполняется fetch: пути, заголовки, разбор ошибок
 * и работа с токеном собраны здесь, поэтому страницы занимаются только разметкой.
 */

const TOKEN_KEY = 'englishtrainer.token';
const REQUEST_TIMEOUT_MS = 20_000;

/** Ошибка запроса с сохранённым кодом ответа: по нему страницы решают, что делать. */
export class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function setToken(value) {
    if (value) {
        localStorage.setItem(TOKEN_KEY, value);
    } else {
        localStorage.removeItem(TOKEN_KEY);
    }
}

/** Обработчик истечения сеанса. Назначает оболочка приложения. */
let unauthorizedHandler = () => { };

export function onUnauthorized(handler) {
    unauthorizedHandler = handler;
}

export async function api(path, { method = 'GET', body, anonymous = false, quiet = false } = {}) {
    const headers = {};

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    if (!anonymous) {
        const token = getToken();

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(path, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: controller.signal
        });

        return await unwrap(response, method, path, anonymous, quiet);
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        throw transportError(error);
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Запрос с телом в виде формы — так загружаются файлы.
 *
 * Отдельная функция, а не режим `api()`: у составной формы нельзя выставлять
 * Content-Type вручную — браузер обязан сам добавить в него границу частей,
 * и подставленный «application/json» сломал бы разбор на сервере.
 */
export async function apiUpload(path, formData, method = 'POST') {
    const headers = {};
    const token = getToken();

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(path, {
            method,
            headers,
            body: formData,
            signal: controller.signal
        });

        return await unwrap(response, method, path, false, false);
    } catch (error) {
        if (error instanceof ApiError) {
            throw error;
        }

        throw transportError(error);
    } finally {
        clearTimeout(timer);
    }
}

/** Общий разбор ответа: коды, текст ошибки и признак истёкшего сеанса. */
async function unwrap(response, method, path, anonymous, quiet) {
    // 401 означает, что токен истёк или отозван: показать форму входа честнее,
    // чем бесконечно повторять запросы, которые всё равно не пройдут.
    if (response.status === 401 && !anonymous) {
        unauthorizedHandler();
        throw new ApiError('Сеанс истёк, войдите заново.', 401);
    }

    if (response.status === 204) {
        return null;
    }

    const text = await response.text();
    const payload = text ? safeParse(text) : null;

    if (!response.ok) {
        // Сервер отдаёт ProblemDetails: у ожидаемых ошибок есть понятный текст.
        let message = (payload && (payload.detail || payload.title)) || '';

        if (response.status >= 500) {
            // Технический текст исключения или HTML прокси не помогает человеку.
            message = 'Сервер временно недоступен. Попробуйте ещё раз через минуту.';
        } else if (!message) {
            message = response.status === 429
                ? 'Слишком много попыток. Попробуйте чуть позже.'
                : `Не удалось выполнить действие (ошибка ${response.status}).`;
        }

        if (!quiet) {
            console.warn(`API ${method} ${path} → ${response.status}: ${message}`);
        }

        throw new ApiError(message, response.status);
    }

    return payload;
}

/** Сетевая ошибка и таймаут: показываем человеку причину и что делать дальше. */
function transportError(error) {
    if (error?.name === 'AbortError') {
        return new ApiError(
            'Сервер отвечает слишком долго. Проверьте соединение и попробуйте ещё раз.',
            0);
    }

    return new ApiError(
        'Нет соединения с сервером. Проверьте интернет и попробуйте ещё раз.',
        0);
}

function safeParse(text) {
    try {
        return JSON.parse(text);
    } catch {
        // Не-JSON ответ (например, страница ошибки прокси) не должен ломать
        // разбор: лучше показать общий текст, чем исключение парсера.
        return null;
    }
}
