import { describe, expect, it, vi } from "vitest";
import { createProfilerStore } from "../src/core/store";
import { matchesUrl, pickHeaders, sanitizePayload, stripNestedObjects } from "../src/core/utils";

const baseEntry = { url: "/users", method: "GET", duration: 0, status: "pending" as const };

describe("createProfilerStore", () => {
  it("en yeni kaydi basa ekler ve maxEntries ile sinirlar", () => {
    const store = createProfilerStore({ maxEntries: 2 });
    store.add({ ...baseEntry, url: "/a" });
    store.add({ ...baseEntry, url: "/b" });
    store.add({ ...baseEntry, url: "/c" });

    expect(store.getEntries().map((entry) => entry.url)).toEqual(["/c", "/b"]);
  });

  it("update yeni dizi ve yeni kayit nesnesi uretir", () => {
    const store = createProfilerStore();
    const id = store.add(baseEntry);
    const before = store.getEntries();
    const entryBefore = before[0];

    store.update(id, { status: 200, duration: 42 });

    const after = store.getEntries();
    expect(after).not.toBe(before);
    expect(after[0]).not.toBe(entryBefore);
    expect(after[0]).toMatchObject({ id, status: 200, duration: 42 });
  });

  it("bilinmeyen id ve bos clear dinleyicileri tetiklemez", () => {
    const store = createProfilerStore();
    const listener = vi.fn();
    store.subscribe(listener);

    store.update("yok", { status: 200 });
    store.clear();
    expect(listener).not.toHaveBeenCalled();

    store.add(baseEntry);
    store.clear();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.getEntries()).toHaveLength(0);
  });

  it("unsubscribe sonrasi dinleyici cagrilmaz", () => {
    const store = createProfilerStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.add(baseEntry);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("utils", () => {
  it("matchesUrl string, RegExp ve fonksiyon destekler", () => {
    expect(matchesUrl("/api/notes/1", ["/notes"])).toBe(true);
    expect(matchesUrl("/api/health", [/\/health$/])).toBe(true);
    expect(matchesUrl("/api/users", [(url) => url.endsWith("users")])).toBe(true);
    expect(matchesUrl("/api/users", ["/orders", /x/])).toBe(false);
    expect(matchesUrl("/api/users", undefined)).toBe(false);
  });

  it("pickHeaders sadece izinli header'lari alir ve maskeler", () => {
    const headers: Record<string, string> = { Authorization: "Bearer abc", "Content-Type": "application/json", Cookie: "x" };
    const result = pickHeaders((name) => headers[name], { redactHeaders: ["authorization"] });
    expect(result).toEqual({ Authorization: "***", "Content-Type": "application/json" });
  });

  it("sanitizePayload FormData ve Blob'u okunabilir hale getirir", () => {
    const form = new FormData();
    form.append("name", "Ayşe");
    expect(sanitizePayload(form)).toEqual({ name: "Ayşe" });
    expect(sanitizePayload(new Blob(["abc"], { type: "text/plain" }))).toBe("[Blob text/plain 3 bytes]");
    expect(sanitizePayload({ a: 1, when: new Date(0) })).toEqual({ a: 1, when: "1970-01-01T00:00:00.000Z" });
  });

  it("stripNestedObjects tekil nested objeleri ve bos dizileri atar", () => {
    const value = { id: 1, company: { id: 2 }, tags: [], items: [{ id: 3, product: { id: 4 } }] };
    expect(stripNestedObjects(value)).toEqual({ id: 1, items: [{ id: 3 }] });
  });
});
