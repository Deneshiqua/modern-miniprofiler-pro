import type { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { createProfileId, defaultProfilerStore } from "./core/store";
import type { CaptureOptions } from "./core/types";
import { applyTransform, isCaptureEnabled, matchesUrl, pickHeaders } from "./core/utils";

export interface AxiosProfilerOptions extends CaptureOptions {
  /** Zaman asimi hatasinda gosterilecek mesaj. Varsayilan: axios hata mesaji */
  timeoutMessage?: (timeoutMs: number | undefined) => string;
}

const PROFILE_META = Symbol.for("modern-miniprofiler-pro.meta");

interface ProfileMeta {
  startTime: number;
  profileId: string;
}

type ConfigWithMeta = InternalAxiosRequestConfig & { [PROFILE_META]?: ProfileMeta };

const readAxiosHeader = (headers: InternalAxiosRequestConfig["headers"], name: string): unknown => {
  if (!headers) return undefined;
  if (typeof (headers as { get?: unknown }).get === "function") {
    return (headers as unknown as { get: (key: string) => unknown }).get(name);
  }
  return (headers as Record<string, unknown>)[name];
};

/**
 * Axios instance'ina MiniProfiler interceptor'larini ekler.
 * Donen fonksiyon cagrildiginda interceptor'lar kaldirilir.
 */
export function attachMiniProfiler(instance: AxiosInstance, options: AxiosProfilerOptions = {}): () => void {
  const store = options.store ?? defaultProfilerStore;
  const source = options.source ?? "api";

  // Axios request interceptor'lari ters sirada calisir; profiler'dan sonra calisan
  // interceptor'larin ekledigi header'lar (Authorization vb.) cevap aninda yeniden okunur
  const readFinalHeaders = (config: InternalAxiosRequestConfig | undefined) => {
    if (!config) return {};
    const requestHeaders = pickHeaders((name) => readAxiosHeader(config.headers, name), options);
    return requestHeaders ? { requestHeaders } : {};
  };

  const requestId = instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    if (!isCaptureEnabled(options.enabled)) return config;

    const url = config.url ?? "";
    const baseUrl = config.baseURL ?? instance.defaults.baseURL;
    if (matchesUrl(url, options.ignoreUrls) || matchesUrl(`${baseUrl ?? ""}${url}`, options.ignoreUrls)) {
      return config;
    }

    const profileId = createProfileId();
    const startTime = performance.now();
    (config as ConfigWithMeta)[PROFILE_META] = { startTime, profileId };

    store.add({
      id: profileId,
      url,
      baseUrl,
      method: (config.method ?? "GET").toUpperCase(),
      duration: 0,
      status: "pending",
      startTime,
      requestData: applyTransform(config.data, "request", options.transformPayload),
      requestParams: applyTransform(config.params, "params", options.transformPayload),
      requestHeaders: pickHeaders((name) => readAxiosHeader(config.headers, name), options),
      source,
    });

    return config;
  });

  const responseId = instance.interceptors.response.use(
    (response: AxiosResponse) => {
      const meta = (response.config as ConfigWithMeta)?.[PROFILE_META];
      if (meta) {
        store.update(meta.profileId, {
          duration: Math.round(performance.now() - meta.startTime),
          status: response.status,
          startTime: undefined,
          ...readFinalHeaders(response.config),
          responseData: applyTransform(response.data, "response", options.transformPayload),
        });
      }
      return response;
    },
    (error: AxiosError) => {
      const meta = (error?.config as ConfigWithMeta | undefined)?.[PROFILE_META];
      if (meta) {
        const isTimeout = error.code === "ECONNABORTED" && error.message?.includes("timeout");
        store.update(meta.profileId, {
          duration: Math.round(performance.now() - meta.startTime),
          status: error.response?.status ?? 0,
          startTime: undefined,
          ...readFinalHeaders(error.config),
          responseData: applyTransform(error.response?.data, "response", options.transformPayload),
          errorMessage:
            isTimeout && options.timeoutMessage ? options.timeoutMessage(error.config?.timeout) : error.message,
        });
      }
      return Promise.reject(error);
    },
  );

  return () => {
    instance.interceptors.request.eject(requestId);
    instance.interceptors.response.eject(responseId);
  };
}

export type { CaptureOptions, ProfileEntry, ProfilerStore, UrlMatcher } from "./core/types";
