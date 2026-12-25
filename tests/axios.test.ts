import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { describe, expect, it } from "vitest";
import { attachMiniProfiler } from "../src/axios";
import { createProfilerStore } from "../src/core/store";

const createApi = (status = 200, data: unknown = { ok: true }) =>
  axios.create({
    baseURL: "https://api.example.com/v1",
    adapter: async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
      const response: AxiosResponse = { data, status, statusText: String(status), headers: {}, config };
      if (status >= 400) {
        throw new AxiosError(`Request failed with status code ${status}`, AxiosError.ERR_BAD_RESPONSE, config, null, response);
      }
      return response;
    },
  });

describe("attachMiniProfiler", () => {
  it("basarili istegi kaydeder", async () => {
    const store = createProfilerStore();
    const api = createApi(200, { items: [1, 2] });
    attachMiniProfiler(api, { store });

    await api.post("/orders", { total: 10 }, { params: { draft: true } });

    const [entry] = store.getEntries();
    expect(entry).toMatchObject({
      url: "/orders",
      baseUrl: "https://api.example.com/v1",
      method: "POST",
      status: 200,
      requestData: { total: 10 },
      requestParams: { draft: true },
      responseData: { items: [1, 2] },
      source: "api",
    });
    expect(entry.startTime).toBeUndefined();
  });

  it("hatali istegi status ve mesajla kaydeder", async () => {
    const store = createProfilerStore();
    const api = createApi(500, { message: "boom" });
    attachMiniProfiler(api, { store });

    await expect(api.get("/fail")).rejects.toBeInstanceOf(AxiosError);

    const [entry] = store.getEntries();
    expect(entry).toMatchObject({ status: 500, responseData: { message: "boom" } });
    expect(entry.errorMessage).toContain("500");
  });

  it("sonradan eklenen interceptor'un header'ini yakalar", async () => {
    const store = createProfilerStore();
    const api = createApi();
    attachMiniProfiler(api, { store, redactHeaders: ["Authorization"] });
    // Axios'ta sonradan eklenen request interceptor once calisir; burada profiler'dan sonra eklendi
    api.interceptors.request.use((config) => {
      config.headers.set("Authorization", "Bearer secret");
      return config;
    });
    const other = createApi();
    other.interceptors.request.use((config) => {
      config.headers.set("Authorization", "Bearer late");
      return config;
    });
    attachMiniProfiler(other, { store });

    await api.get("/a");
    await other.get("/b");

    const [b, a] = store.getEntries();
    expect(a.requestHeaders?.Authorization).toBe("***");
    expect(b.requestHeaders?.Authorization).toBe("Bearer late");
  });

  it("ignoreUrls, enabled ve detach'e uyar", async () => {
    const store = createProfilerStore();
    const api = createApi();
    let enabled = true;
    const detach = attachMiniProfiler(api, { store, ignoreUrls: ["/health"], enabled: () => enabled });

    await api.get("/health");
    expect(store.getEntries()).toHaveLength(0);

    enabled = false;
    await api.get("/users");
    expect(store.getEntries()).toHaveLength(0);

    enabled = true;
    await api.get("/users");
    expect(store.getEntries()).toHaveLength(1);

    detach();
    await api.get("/users");
    expect(store.getEntries()).toHaveLength(1);
  });

  it("transformPayload ile body maskelenir", async () => {
    const store = createProfilerStore();
    const api = createApi();
    attachMiniProfiler(api, {
      store,
      transformPayload: (payload, kind) =>
        kind === "request" && payload && typeof payload === "object" ? { ...payload, password: "***" } : payload,
    });

    await api.post("/login", { user: "a", password: "gizli" });
    expect(store.getEntries()[0].requestData).toEqual({ user: "a", password: "***" });
  });
});
