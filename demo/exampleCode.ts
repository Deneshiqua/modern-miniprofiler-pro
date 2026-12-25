export const setupCode = `// main.tsx
import "modern-miniprofiler-pro/styles.css";

// api.ts
import axios from "axios";
import { attachMiniProfiler } from "modern-miniprofiler-pro/axios";

export const api = axios.create({ baseURL: "https://api.example.com/v1" });

if (import.meta.env.DEV) {
  attachMiniProfiler(api);
}

// App.tsx
import { MiniProfiler } from "modern-miniprofiler-pro";

export default function App() {
  return (
    <>
      <Routes />
      <MiniProfiler enabled={import.meta.env.DEV} />
    </>
  );
}`;

export const crudCode = `await api.get("/users", { params: { search: "a" } });
await api.post("/orders", { customer: "Mehmet Demir", total: 1250 });
await api.put("/orders/1000", { status: "Kargoda" });
await api.delete("/orders/1001");`;

export const errorCode = `attachMiniProfiler(api, {
  // Timeout hatasinda gosterilecek mesaj
  timeoutMessage: (ms) => \`İstek zaman aşımına uğradı (\${ms} ms)\`,
});

await api.get("/status/404");
await api.get("/status/500");
await api.get("/slow/3000", { timeout: 1000 }); // timeout`;

export const slowCode = `// Süre rengi: < 200ms yeşil, < 500ms sarı, < 1000ms turuncu, üstü kırmızı
await api.get("/slow/150");
await api.get("/slow/450");
await api.get("/slow/900");
await api.get("/slow/1800");`;

export const fetchCode = `import { createProfiledFetch, installFetchProfiler, profiledFetch } from "modern-miniprofiler-pro/fetch";

// 1) Tek çağrı
await profiledFetch("/api/report", { method: "POST", body: JSON.stringify(filters) });

// 2) Ayarları sabit bir fetch fonksiyonu (source listede rozet olarak görünür)
const graphqlFetch = createProfiledFetch({ source: "graphql" });
await graphqlFetch("/graphql", { method: "POST", body: JSON.stringify({ query }) });

// 3) Uygulamadaki tüm fetch çağrıları
const uninstall = installFetchProfiler({ ignoreUrls: [/\\/hot-update/] });`;

export const groupsCode = `import { MiniProfiler, type RequestGroup } from "modern-miniprofiler-pro";

const requestGroups: RequestGroup[] = [
  { id: "heartbeat", label: "Heartbeat isteklerini göster", match: "/presence/heartbeat", defaultVisible: false },
  { id: "graphql", label: "GraphQL isteklerini göster", match: /\\/graphql$/ },
];

<MiniProfiler requestGroups={requestGroups} />
// Ayarlar (⚙) panelinde her grup için bir anahtar çıkar.`;

export const maskCode = `attachMiniProfiler(api, {
  // Header değeri "***" olarak kaydedilir
  redactHeaders: ["Authorization"],
  // Body / params / response store'a yazılmadan önce dönüştürülür
  transformPayload: (payload, kind) =>
    kind === "request" && payload && typeof payload === "object" && "password" in payload
      ? { ...payload, password: "••••••" }
      : payload,
  // Bu adreslere giden istekler hiç kaydedilmez
  ignoreUrls: ["/notes", /\\/files\\/upload/],
});`;

export const customPanelCode = `import { defaultProfilerStore, useProfilerEntries } from "modern-miniprofiler-pro";

function RequestCounter() {
  const entries = useProfilerEntries();
  const failed = entries.filter((e) => typeof e.status === "number" && e.status >= 400).length;
  return <span>{entries.length} istek · {failed} hata</span>;
}

// Store'u React dışından da kullanabilirsiniz
defaultProfilerStore.subscribe(() => console.log(defaultProfilerStore.getEntries()[0]));
defaultProfilerStore.clear();`;
