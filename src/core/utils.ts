import type { CaptureOptions, UrlMatcher } from "./types";

export const DEFAULT_CAPTURE_HEADERS = ["Authorization", "Content-Type", "Accept"];

export const REDACTED_VALUE = "***";

export function matchesUrl(url: string, matchers: UrlMatcher[] | undefined): boolean {
  if (!matchers || matchers.length === 0) return false;
  return matchers.some((matcher) => {
    if (typeof matcher === "string") return matcher !== "" && url.includes(matcher);
    if (matcher instanceof RegExp) {
      matcher.lastIndex = 0;
      return matcher.test(url);
    }
    try {
      return matcher(url);
    } catch {
      return false;
    }
  });
}

export function isCaptureEnabled(enabled: CaptureOptions["enabled"]): boolean {
  if (enabled === undefined) return true;
  return typeof enabled === "function" ? enabled() : enabled;
}

/**
 * Store'a yazilacak veriyi JSON uyumlu hale getirir.
 * FormData / Blob / File gibi serilestirilemeyen degerler okunabilir etikete cevrilir.
 */
export function sanitizePayload(payload: unknown): unknown {
  if (payload === undefined || payload === null) return payload;
  if (typeof payload === "string" || typeof payload === "number" || typeof payload === "boolean") {
    return payload;
  }
  if (typeof FormData !== "undefined" && payload instanceof FormData) {
    const result: Record<string, unknown> = {};
    payload.forEach((value, key) => {
      result[key] = typeof value === "string" ? value : `[File ${(value as File).name ?? ""}]`;
    });
    return result;
  }
  if (typeof URLSearchParams !== "undefined" && payload instanceof URLSearchParams) {
    return Object.fromEntries(payload.entries());
  }
  if (typeof Blob !== "undefined" && payload instanceof Blob) {
    return `[Blob ${payload.type || "binary"} ${payload.size} bytes]`;
  }
  if (payload instanceof ArrayBuffer || ArrayBuffer.isView(payload)) {
    return `[Binary ${(payload as ArrayBuffer).byteLength} bytes]`;
  }
  try {
    return JSON.parse(JSON.stringify(payload));
  } catch {
    return String(payload);
  }
}

export function applyTransform(
  payload: unknown,
  kind: "request" | "params" | "response",
  transform: CaptureOptions["transformPayload"],
): unknown {
  const sanitized = sanitizePayload(payload);
  if (!transform) return sanitized;
  try {
    return transform(sanitized, kind);
  } catch {
    return sanitized;
  }
}

/** Header listesinden sadece izin verilenleri alir, istenenleri maskeler */
export function pickHeaders(
  readHeader: (name: string) => unknown,
  options: Pick<CaptureOptions, "captureHeaders" | "redactHeaders">,
): Record<string, string> | undefined {
  const names = options.captureHeaders ?? DEFAULT_CAPTURE_HEADERS;
  const redact = new Set((options.redactHeaders ?? []).map((name) => name.toLowerCase()));
  const result: Record<string, string> = {};

  names.forEach((name) => {
    const value = readHeader(name) ?? readHeader(name.toLowerCase());
    if (value === undefined || value === null || value === "") return;
    result[name] = redact.has(name.toLowerCase()) ? REDACTED_VALUE : String(value);
  });

  return Object.keys(result).length > 0 ? result : undefined;
}

/** Bir nesnenin tekil nested objelerini ve bos dizilerini ayiklar (ORM navigation alanlari icin) */
export function stripNestedObjects(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => stripNestedObjects(item));
  if (!isPlainObject(value)) return value;

  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (isPlainObject(child)) continue;
    if (Array.isArray(child)) {
      if (child.length === 0) continue;
      result[key] = child.map((item) => stripNestedObjects(item));
      continue;
    }
    result[key] = child;
  }
  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
