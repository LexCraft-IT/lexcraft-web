import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { apiClient } from '../../../../services/api';

/**
 * A stand-in for `/api/work` in a test: answers by `'METHOD /path'` (the path as the service writes it, under `/work`),
 * records every request, and answers 404 to a route it does not know (the web's own answer). A status of 400 or more is
 * rejected as axios does, so `api.ts`'s interceptor shapes it as it would in the app. Call the returned `restore` after.
 */
type FakeAnswer = { status?: number; data?: unknown };
/**
 * A route is an answer, or a function of the request when one path answers by its query or body (`GET /work/impegni` is
 * an interval or the undated ones: `config.params` says which).
 */
export type FakeWorkRoutes = Record<string, FakeAnswer | ((config: InternalAxiosRequestConfig) => FakeAnswer)>;

export function fakeWorkApi(routes: FakeWorkRoutes, hold?: Promise<void>) {
  const sent: InternalAxiosRequestConfig[] = [];
  const before = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    sent.push(config);
    // `hold`: answers wait for it (a status on its way).
    await hold;
    const key = `${(config.method ?? 'get').toUpperCase()} ${config.url}`;
    const route = routes[key];
    const { status = 200, data = {} } = (typeof route === 'function' ? route(config) : route) ?? { status: 404, data: { detail: 'Not found' } };
    const response = { status, data, statusText: '', headers: {}, config };
    if (status < 400) return response;
    throw new AxiosError('failed', undefined, config, null, response);
  };
  return {
    sent,
    /** The requests made to `/work`, as `'METHOD /work/…'`. */
    work: () => sent.filter((c) => c.url?.startsWith('/work')).map((c) => `${(c.method ?? 'get').toUpperCase()} ${c.url}`),
    restore: () => {
      apiClient.defaults.adapter = before;
    },
  };
}
