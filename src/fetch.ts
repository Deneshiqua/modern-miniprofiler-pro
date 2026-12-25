import { createProfileId, defaultProfilerStore } from "./core/store";
import type { CaptureOptions } from "./core/types";
import { applyTransform, isCaptureEnabled, matchesUrl, pickHeaders } from "./core/utils";

export interface FetchProfilerOptions extends CaptureOptions {
  /** Profiler'da gosterilecek govde (ornek: sifre maskelenmis hali). Gercek istegi etkilemez */
  requestDataOverride?: unknown;
  /** Response govdesi okunmasin (stream / buyuk dosya indirmeleri icin) */
  skipResponseBody?: boolean;
}

type FetchLike = typeof fetch;

const getRequestUrl = (input: RequestInfo | URL): string => {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
};

const readFetchHeaders = (input: RequestInfo | URL, init?: RequestInit) => {
  const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
  if (init?.headers) {
    new Headers(init.headers).forEach((value, key) => headers.set(key, value));
  }
  return (name: string) => headers.get(name) ?? undefined;
};

const parseBody = (text: string): unknown => {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

async function runProfiled(
  fetchImpl: FetchLike,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  options: FetchProfilerOptions,
): Promise<Response> {
  const url = getRequestUrl(input);
  if (!isCaptureEnabled(options.enabled) || matchesUrl(url, options.ignoreUrls)) {
    return fetchImpl(input, init);
  }

  const store = options.store ?? defaultProfilerStore;
  const profileId = createProfileId();
  const startTime = performance.now();
  const method = (
    init?.method ?? (typeof Request !== "undefined" && input instanceof Request ? input.method : "GET")
  ).toUpperCase();

  let requestData: unknown = options.requestDataOverride;
  if (requestData === undefined && init?.body !== undefined && init.body !== null) {
    requestData = typeof init.body === "string" ? parseBody(init.body) : init.body;
  }

  store.add({
    id: profileId,
    url,
    method,
    duration: 0,
    status: "pending",
    startTime,
    requestData: applyTransform(requestData, "request", options.transformPayload),
    requestHeaders: pickHeaders(readFetchHeaders(input, init), options),
    source: options.source ?? "api",
  });

  try {
    const response = await fetchImpl(input, init);
    let responseData: unknown;
    if (!options.skipResponseBody) {
      try {
        responseData = parseBody(await response.clone().text());
      } catch {
        responseData = "[Unreadable response body]";
      }
    }

    store.update(profileId, {
      duration: Math.round(performance.now() - startTime),
      status: response.status,
      startTime: undefined,
      responseData: applyTransform(responseData, "response", options.transformPayload),
    });
    return response;
  } catch (error) {
    store.update(profileId, {
      duration: Math.round(performance.now() - startTime),
      status: 0,
      startTime: undefined,
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/** Tek bir fetch cagrisini profiler'a kaydederek calistirir */
export function profiledFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  options: FetchProfilerOptions = {},
): Promise<Response> {
  return runProfiled(globalThis.fetch.bind(globalThis), input, init, options);
}

/** Ayni ayarlarla calisan, fetch imzasinda bir fonksiyon uretir */
export function createProfiledFetch(options: FetchProfilerOptions = {}, fetchImpl?: FetchLike): FetchLike {
  return (input, init) => runProfiled(fetchImpl ?? globalThis.fetch.bind(globalThis), input, init, options);
}

/**
 * globalThis.fetch'i sarmalar; uygulamadaki tum fetch cagrilari kaydedilir.
 * Donen fonksiyon orijinal fetch'i geri yukler.
 */
export function installFetchProfiler(options: FetchProfilerOptions = {}): () => void {
  const original = globalThis.fetch;
  const wrapped: FetchLike = (input, init) => runProfiled(original.bind(globalThis), input, init, options);
  globalThis.fetch = wrapped;
  return () => {
    if (globalThis.fetch === wrapped) globalThis.fetch = original;
  };
}

export type { CaptureOptions, ProfileEntry, ProfilerStore, UrlMatcher } from "./core/types";
