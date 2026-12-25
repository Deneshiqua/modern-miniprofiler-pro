import type { ProfileEntry } from "./types";

const getWindowOrigin = () =>
  typeof window !== "undefined" && window.location ? window.location.origin : "http://localhost";

const isAbsoluteUrl = (url: string) => /^([a-z][a-z\d+\-.]*:)?\/\//i.test(url);

/**
 * Goreli url'i, params'i query olarak ekleyerek mutlak adrese cevirir.
 * baseUrl verilirse axios gibi birlestirilir: "https://x.com/v1" + "/orders" => "https://x.com/v1/orders"
 */
export function resolveRequestUrl(url: string, params?: unknown, baseUrl?: string): string {
  const origin = getWindowOrigin();
  const combined =
    baseUrl && !isAbsoluteUrl(url)
      ? url
        ? `${baseUrl.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`
        : baseUrl
      : url;

  let absolute: URL;
  try {
    absolute = new URL(combined, `${origin}/`);
  } catch {
    try {
      absolute = new URL(url, origin);
    } catch {
      return url;
    }
  }

  if (params && typeof params === "object" && !Array.isArray(params)) {
    Object.entries(params as Record<string, unknown>).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (Array.isArray(value)) {
        value.forEach((item) => absolute.searchParams.append(key, String(item)));
      } else if (typeof value === "object") {
        absolute.searchParams.set(key, JSON.stringify(value));
      } else {
        absolute.searchParams.set(key, String(value));
      }
    });
  }

  return absolute.href;
}

export function resolveEntryUrl(entry: ProfileEntry, fallbackBaseUrl?: string): string {
  return resolveRequestUrl(entry.url, entry.requestParams, entry.baseUrl ?? fallbackBaseUrl);
}

export function splitEntryUrl(entry: ProfileEntry, fallbackBaseUrl?: string) {
  const absoluteUrl = resolveEntryUrl(entry, fallbackBaseUrl);
  try {
    const parsed = new URL(absoluteUrl);
    return {
      baseUrl: parsed.origin,
      path: `${parsed.pathname}${parsed.search}${parsed.hash}`,
      absoluteUrl,
    };
  } catch {
    return { baseUrl: getWindowOrigin(), path: entry.url, absoluteUrl };
  }
}

const buildPostmanUrlObject = (rawUrl: string) => {
  const parsed = new URL(rawUrl);
  const query = Array.from(parsed.searchParams.entries()).map(([key, value]) => ({ key, value }));

  return {
    raw: rawUrl,
    protocol: parsed.protocol.replace(":", ""),
    host: parsed.hostname.split("."),
    ...(parsed.port ? { port: parsed.port } : {}),
    path: parsed.pathname.split("/").filter(Boolean),
    ...(query.length > 0 ? { query } : {}),
  };
};

/** ProfileEntry'den Postman Collection v2.1 JSON uretir */
export function buildPostmanCollection(entry: ProfileEntry, fallbackBaseUrl?: string): string {
  const method = (entry.method || "GET").toUpperCase();
  const absoluteUrl = resolveEntryUrl(entry, fallbackBaseUrl);
  const hasBody = entry.requestData !== undefined && entry.requestData !== null;
  const supportsBody = !["GET", "HEAD"].includes(method);
  const requestHeaders = entry.requestHeaders || {};
  const authorization = requestHeaders.Authorization || requestHeaders.authorization;

  let rawBody = "";
  if (hasBody) {
    rawBody =
      typeof entry.requestData === "string" ? entry.requestData : JSON.stringify(entry.requestData, null, 2);
  }

  const headers: Array<{ key: string; value: string }> = [];
  Object.entries(requestHeaders).forEach(([key, value]) => {
    // Authorization postman'de ayri auth alaninda tutulur
    if (key.toLowerCase() === "authorization") return;
    headers.push({ key, value });
  });

  if (!headers.some((header) => header.key.toLowerCase() === "accept")) {
    headers.push({ key: "Accept", value: "application/json" });
  }
  if (hasBody && supportsBody && !headers.some((header) => header.key.toLowerCase() === "content-type")) {
    headers.unshift({ key: "Content-Type", value: "application/json" });
  }

  let pathLabel = entry.url;
  try {
    pathLabel = new URL(absoluteUrl).pathname || entry.url;
  } catch {
    // gecersiz url, ham url kullanilir
  }

  const bearerToken = authorization?.replace(/^Bearer\s+/i, "").trim();
  let url: unknown = absoluteUrl;
  try {
    url = buildPostmanUrlObject(absoluteUrl);
  } catch {
    // gecersiz url, ham metin olarak birakilir
  }

  const request: Record<string, unknown> = { method, header: headers, url };

  if (bearerToken) {
    request.auth = {
      type: "bearer",
      bearer: [{ key: "token", value: bearerToken, type: "string" }],
    };
  }

  if (hasBody && supportsBody) {
    request.body = {
      mode: "raw",
      raw: rawBody,
      options: { raw: { language: "json" } },
    };
  }

  const collection = {
    info: {
      _postman_id: entry.id,
      name: "MiniProfiler",
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: [{ name: `${method} ${pathLabel}`, request, response: [] }],
  };

  return JSON.stringify(collection, null, 2);
}

/** ProfileEntry'den cURL komutu uretir */
export function buildCurlCommand(entry: ProfileEntry, fallbackBaseUrl?: string): string {
  const method = (entry.method || "GET").toUpperCase();
  const absoluteUrl = resolveEntryUrl(entry, fallbackBaseUrl);
  const hasBody = entry.requestData !== undefined && entry.requestData !== null;
  const supportsBody = !["GET", "HEAD"].includes(method);
  const requestHeaders = entry.requestHeaders || {};

  const escapeShell = (value: string) => value.replace(/'/g, "'\\''");
  const lines: string[] = [`curl --location --request ${method} '${escapeShell(absoluteUrl)}'`];

  const headerEntries = Object.entries(requestHeaders);
  if (headerEntries.length === 0) {
    lines.push(`  --header 'Accept: application/json'`);
  } else {
    headerEntries.forEach(([key, value]) => {
      lines.push(`  --header '${escapeShell(`${key}: ${value}`)}'`);
    });
    if (!headerEntries.some(([key]) => key.toLowerCase() === "accept")) {
      lines.push(`  --header 'Accept: application/json'`);
    }
  }

  if (hasBody && supportsBody) {
    if (!headerEntries.some(([key]) => key.toLowerCase() === "content-type")) {
      lines.push(`  --header 'Content-Type: application/json'`);
    }
    const rawBody = typeof entry.requestData === "string" ? entry.requestData : JSON.stringify(entry.requestData);
    lines.push(`  --data-raw '${escapeShell(rawBody)}'`);
  }

  return lines.map((line, index) => (index === lines.length - 1 ? line : `${line} \\`)).join("\n");
}
