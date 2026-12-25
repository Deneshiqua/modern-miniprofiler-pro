export type ProfileStatus = number | "pending";

export interface ProfileEntry {
  id: string;
  url: string;
  /** Goreli url'lerin cozulecegi taban adres (axios baseURL gibi) */
  baseUrl?: string;
  method: string;
  duration: number;
  status: ProfileStatus;
  timestamp: number;
  /** performance.now() ile alinan baslangic; pending sure hesabi icin */
  startTime?: number;
  requestData?: unknown;
  requestParams?: unknown;
  requestHeaders?: Record<string, string>;
  responseData?: unknown;
  errorMessage?: string;
  /** Istegin kaynagi. "api" disindaki degerler listede rozet olarak gosterilir */
  source?: string;
}

export type ProfileEntryInput = Omit<ProfileEntry, "id" | "timestamp"> & {
  id?: string;
  timestamp?: number;
};

export type ProfilerListener = () => void;

export interface ProfilerStore {
  /** Degismez (immutable) anlik liste; en yeni kayit basta */
  getEntries(): readonly ProfileEntry[];
  subscribe(listener: ProfilerListener): () => void;
  add(entry: ProfileEntryInput): string;
  update(id: string, patch: Partial<Omit<ProfileEntry, "id">>): void;
  clear(): void;
  readonly maxEntries: number;
}

/** string: url icinde gecerse, RegExp: eslesirse, fonksiyon: true donerse */
export type UrlMatcher = string | RegExp | ((url: string) => boolean);

export interface CaptureOptions {
  /** Kayitlarin yazilacagi store. Varsayilan: defaultProfilerStore */
  store?: ProfilerStore;
  /** false ise hicbir istek kaydedilmez */
  enabled?: boolean | (() => boolean);
  /** Bu url'lere giden istekler hic kaydedilmez */
  ignoreUrls?: UrlMatcher[];
  /** Kaydedilecek header adlari (buyuk/kucuk harf duyarsiz). Varsayilan: DEFAULT_CAPTURE_HEADERS */
  captureHeaders?: string[];
  /** Degeri maskelenecek header adlari. Varsayilan: bos (UI Authorization'i zaten gizli gosterir) */
  redactHeaders?: string[];
  /** Kayitlara yazilacak kaynak etiketi. Varsayilan: "api" */
  source?: string;
  /** Request/response govdesini store'a yazmadan once donusturur */
  transformPayload?: (payload: unknown, kind: "request" | "params" | "response") => unknown;
}
