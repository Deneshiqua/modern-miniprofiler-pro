import { afterEach, describe, expect, it, vi } from "vitest";
import { createProfilerStore } from "../src/core/store";
import { createProfiledFetch, installFetchProfiler } from "../src/fetch";

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

describe("fetch entegrasyonu", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("createProfiledFetch istek ve cevabi kaydeder, response'u tuketmez", async () => {
    const store = createProfilerStore();
    const impl = vi.fn(async () => jsonResponse({ ok: true }, 201));
    const profiled = createProfiledFetch({ store, source: "graphql" }, impl as unknown as typeof fetch);

    const response = await profiled("https://api.example.com/graphql", {
      method: "post",
      headers: { "Content-Type": "application/json", Authorization: "Bearer x" },
      body: JSON.stringify({ query: "{ a }" }),
    });

    expect(await response.json()).toEqual({ ok: true });
    expect(store.getEntries()[0]).toMatchObject({
      url: "https://api.example.com/graphql",
      method: "POST",
      status: 201,
      source: "graphql",
      requestData: { query: "{ a }" },
      responseData: { ok: true },
      requestHeaders: { Authorization: "Bearer x", "Content-Type": "application/json" },
    });
  });

  it("ag hatasinda status 0 ve hata mesaji yazar", async () => {
    const store = createProfilerStore();
    const profiled = createProfiledFetch({ store }, (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch);

    await expect(profiled("/x")).rejects.toThrow("Failed to fetch");
    expect(store.getEntries()[0]).toMatchObject({ status: 0, errorMessage: "Failed to fetch" });
  });

  it("installFetchProfiler global fetch'i sarar ve geri yukler", async () => {
    const store = createProfilerStore();
    const impl = vi.fn(async () => jsonResponse({ ok: 1 }));
    globalThis.fetch = impl as unknown as typeof fetch;

    const uninstall = installFetchProfiler({ store, ignoreUrls: [".hot-update."] });
    await fetch("/api/users");
    await fetch("/main.hot-update.json");
    expect(store.getEntries().map((entry) => entry.url)).toEqual(["/api/users"]);

    uninstall();
    expect(globalThis.fetch).toBe(impl);
  });
});
