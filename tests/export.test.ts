import { describe, expect, it } from "vitest";
import { buildCurlCommand, buildPostmanCollection, splitEntryUrl } from "../src/core/export";
import type { ProfileEntry } from "../src/core/types";

const entry: ProfileEntry = {
  id: "1",
  url: "/orders",
  baseUrl: "https://api.example.com/v1",
  method: "POST",
  duration: 12,
  status: 201,
  timestamp: 0,
  requestParams: { draft: true, tags: ["a", "b"] },
  requestData: { note: "it's ok" },
  requestHeaders: { Authorization: "Bearer token123", Accept: "application/json" },
};

describe("export yardimcilari", () => {
  it("url'i baseUrl ve params ile cozer", () => {
    expect(splitEntryUrl(entry)).toEqual({
      baseUrl: "https://api.example.com",
      path: "/v1/orders?draft=true&tags=a&tags=b",
      absoluteUrl: "https://api.example.com/v1/orders?draft=true&tags=a&tags=b",
    });
  });

  it("cURL komutu uretir ve tek tirnaklari kacirir", () => {
    const curl = buildCurlCommand(entry);
    expect(curl).toContain("curl --location --request POST 'https://api.example.com/v1/orders?draft=true&tags=a&tags=b'");
    expect(curl).toContain("--header 'Authorization: Bearer token123'");
    expect(curl).toContain("--header 'Content-Type: application/json'");
    expect(curl).toContain(`--data-raw '{"note":"it'\\''s ok"}'`);
  });

  it("Postman Collection v2.1 uretir", () => {
    const collection = JSON.parse(buildPostmanCollection(entry));
    const request = collection.item[0].request;
    expect(collection.info.schema).toContain("v2.1.0");
    expect(collection.item[0].name).toBe("POST /v1/orders");
    expect(request.auth.bearer[0].value).toBe("token123");
    expect(request.url.query).toEqual([
      { key: "draft", value: "true" },
      { key: "tags", value: "a" },
      { key: "tags", value: "b" },
    ]);
    expect(request.header.some((header: { key: string }) => header.key === "Authorization")).toBe(false);
    expect(JSON.parse(request.body.raw)).toEqual({ note: "it's ok" });
  });

  it("baseUrl yoksa fallback kullanir", () => {
    const relative = { ...entry, baseUrl: undefined, requestParams: undefined };
    expect(splitEntryUrl(relative, "https://fallback.dev/api").absoluteUrl).toBe("https://fallback.dev/api/orders");
  });
});
