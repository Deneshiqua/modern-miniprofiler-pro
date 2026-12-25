import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { attachMiniProfiler } from "modern-miniprofiler-pro/axios";
import { createProfiledFetch } from "modern-miniprofiler-pro/fetch";

// Demo icin ag'a cikmayan sahte backend: gecikme, hata ve timeout simule eder

type MockResult = { status: number; data: unknown; delay?: number };

const users = [
  { id: 1, fullName: "Ayşe Yılmaz", email: "ayse@example.com", role: "admin", company: { id: 10, name: "Octane A.Ş." } },
  { id: 2, fullName: "Mehmet Demir", email: "mehmet@example.com", role: "user", company: { id: 11, name: "Demir Lojistik" } },
  { id: 3, fullName: "Zeynep Kaya", email: "zeynep@example.com", role: "user", company: { id: 10, name: "Octane A.Ş." } },
];

let orderSeq = 1000;
const orders = new Map<number, Record<string, unknown>>([
  [1000, { id: 1000, customer: "Ayşe Yılmaz", total: 1249.9, status: "Hazırlanıyor", items: [{ sku: "A-1", qty: 2 }] }],
]);

const randomDelay = (min: number, max: number) => Math.round(min + Math.random() * (max - min));

const parseBody = (data: unknown) => {
  if (typeof data !== "string") return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
};

function route(method: string, path: string, body: unknown, params: Record<string, unknown> | undefined): MockResult {
  const orderMatch = path.match(/^\/orders\/(\d+)$/);
  const slowMatch = path.match(/^\/slow\/(\d+)$/);
  const statusMatch = path.match(/^\/status\/(\d{3})$/);

  if (method === "GET" && path === "/users") {
    const search = String(params?.search ?? "").toLowerCase();
    return {
      status: 200,
      data: { items: users.filter((user) => user.fullName.toLowerCase().includes(search)), total: users.length },
    };
  }
  if (method === "GET" && path === "/orders") {
    return { status: 200, data: { items: Array.from(orders.values()), page: params?.page ?? 1 } };
  }
  if (method === "POST" && path === "/orders") {
    orderSeq += 1;
    const order = { id: orderSeq, status: "Yeni", ...(body as object) };
    orders.set(orderSeq, order);
    return { status: 201, data: order };
  }
  if (orderMatch) {
    const id = Number(orderMatch[1]);
    const existing = orders.get(id);
    if (!existing) return { status: 404, data: { message: `Sipariş bulunamadı: ${id}` } };
    if (method === "PUT") {
      const updated = { ...existing, ...(body as object) };
      orders.set(id, updated);
      return { status: 200, data: updated };
    }
    if (method === "DELETE") {
      orders.delete(id);
      return { status: 204, data: "" };
    }
    return { status: 200, data: existing };
  }
  if (method === "POST" && path === "/auth/login") {
    return { status: 200, data: { token: "eyJhbGciOiJIUzI1NiJ9.demo.token", expiresIn: 3600 } };
  }
  if (path === "/presence/heartbeat") return { status: 204, data: "", delay: randomDelay(20, 60) };
  if (slowMatch) return { status: 200, data: { waitedMs: Number(slowMatch[1]) }, delay: Number(slowMatch[1]) };
  if (statusMatch) {
    const status = Number(statusMatch[1]);
    return { status, data: { status, message: status >= 500 ? "Sunucu hatası" : "İstek hatası" } };
  }
  return { status: 404, data: { message: `Route bulunamadı: ${method} ${path}` } };
}

const mockAdapter = (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
  const method = (config.method ?? "get").toUpperCase();
  const path = (config.url ?? "").split("?")[0];
  const result = route(method, path, parseBody(config.data), config.params);
  const delay = result.delay ?? randomDelay(60, 420);

  return new Promise((resolve, reject) => {
    if (config.timeout && delay > config.timeout) {
      window.setTimeout(() => {
        reject(new AxiosError(`timeout of ${config.timeout}ms exceeded`, AxiosError.ECONNABORTED, config));
      }, config.timeout);
      return;
    }

    window.setTimeout(() => {
      const response: AxiosResponse = {
        data: result.data,
        status: result.status,
        statusText: String(result.status),
        headers: { "content-type": "application/json" },
        config,
      };
      if (result.status >= 200 && result.status < 300) {
        resolve(response);
      } else {
        reject(
          new AxiosError(
            `Request failed with status code ${result.status}`,
            result.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
            config,
            null,
            response,
          ),
        );
      }
    }, delay);
  });
};

export const api = axios.create({
  baseURL: "https://api.demo.local/v1",
  adapter: mockAdapter,
  headers: { Accept: "application/json", "X-Client": "miniprofiler-demo" },
});

api.interceptors.request.use((config) => {
  config.headers.set("Authorization", "Bearer eyJhbGciOiJIUzI1NiJ9.demo.token");
  return config;
});

attachMiniProfiler(api, {
  captureHeaders: ["Authorization", "Content-Type", "Accept", "X-Client"],
  timeoutMessage: (ms) => `İstek zaman aşımına uğradı (${ms} ms)`,
  // Sifre alanlari profiler'a maskelenerek yazilir
  transformPayload: (payload) =>
    payload && typeof payload === "object" && "password" in payload ? { ...payload, password: "••••••" } : payload,
});

// fetch ornegi: ag yerine sahte GraphQL cevabi donen bir fetch uygulamasi
const mockGraphqlFetch: typeof fetch = async (_input, init) => {
  await new Promise((resolve) => window.setTimeout(resolve, randomDelay(80, 300)));
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
  return new Response(
    JSON.stringify({ data: { query: body.operationName ?? "Anonymous", products: [{ id: "p1", name: "Motorin" }] } }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
};

export const graphqlFetch = createProfiledFetch({ source: "graphql" }, mockGraphqlFetch);

export const sendGraphql = (operationName: string) =>
  graphqlFetch("https://api.demo.local/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ operationName, query: `query ${operationName} { products { id name } }`, variables: {} }),
  });

// Hatalari demo'da yutmak icin yardimci
export const fire = (request: () => Promise<unknown>) => {
  request().catch(() => undefined);
};

export const randomRequest = () => {
  const options = [
    () => api.get("/users", { params: { search: "a" } }),
    () => api.get("/orders", { params: { page: 1, pageSize: 20 } }),
    () => api.get(`/orders/${1000}`),
    () => api.post("/orders", { customer: "Mehmet Demir", total: Math.round(Math.random() * 5000), items: [{ sku: "B-7", qty: 1 }] }),
    () => api.put(`/orders/${1000}`, { status: "Kargoda" }),
    () => api.get(`/slow/${randomDelay(500, 1400)}`),
    () => api.get("/status/404"),
    () => api.get("/status/500"),
    () => sendGraphql("ProductList"),
  ];
  fire(options[Math.floor(Math.random() * options.length)]);
};
