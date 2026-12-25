import { useEffect, useRef, useState } from "react";

import { defaultProfilerStore, useProfilerEntries } from "modern-miniprofiler-pro";
import { ExampleFrame } from "./ExampleFrame";
import {
  crudCode,
  customPanelCode,
  errorCode,
  fetchCode,
  groupsCode,
  maskCode,
  setupCode,
  slowCode,
} from "./exampleCode";
import { api, fire, sendGraphql } from "./mockApi";

export function Examples() {
  return (
    <div className="sections">
      <section className="card hero">
        <h2>Ekranın sağ altındaki 📊 panele bakın</h2>
        <p className="desc">
          Aşağıdaki butonlar sahte bir API'ye istek atar; her istek anında profiler'a düşer. Bir satıra tıklayınca
          request/response detayları, header'lar, cURL ve Postman çıktısı açılır.
        </p>
      </section>

      <ExampleFrame
        title="Kurulum"
        description="Axios instance'ına interceptor ekleyin, paneli uygulamanın köküne koyun. Sadece geliştirme ortamında açmanız önerilir."
        code={setupCode}
      >
        <div className="btn-row">
          <button type="button" className="demo-btn" onClick={() => fire(() => api.get("/users"))}>
            GET /users
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => fire(() => api.post("/auth/login", { userName: "ayse", password: "Gizli123!" }))}
          >
            POST /auth/login
          </button>
        </div>
      </ExampleFrame>

      <ExampleFrame
        title="CRUD istekleri"
        description="GET, POST, PUT, DELETE istekleri metot rozetleri, params ve body ile birlikte kaydedilir."
        code={crudCode}
      >
        <div className="btn-row">
          <button type="button" className="demo-btn get" onClick={() => fire(() => api.get("/users", { params: { search: "a" } }))}>
            GET
          </button>
          <button
            type="button"
            className="demo-btn post"
            onClick={() => fire(() => api.post("/orders", { customer: "Mehmet Demir", total: 1250, items: [{ sku: "B-7", qty: 1 }] }))}
          >
            POST
          </button>
          <button type="button" className="demo-btn put" onClick={() => fire(() => api.put("/orders/1000", { status: "Kargoda" }))}>
            PUT
          </button>
          <button type="button" className="demo-btn delete" onClick={() => fire(() => api.delete(`/orders/${1001}`))}>
            DELETE
          </button>
        </div>
      </ExampleFrame>

      <ExampleFrame
        title="Hatalar ve zaman aşımı"
        description="4xx/5xx cevapları ve timeout hataları kırmızı/sarı durum göstergesiyle, hata mesajıyla birlikte listelenir."
        code={errorCode}
      >
        <div className="btn-row">
          <button type="button" className="demo-btn" onClick={() => fire(() => api.get("/status/404"))}>
            404
          </button>
          <button type="button" className="demo-btn" onClick={() => fire(() => api.get("/status/500"))}>
            500
          </button>
          <button type="button" className="demo-btn" onClick={() => fire(() => api.get("/slow/3000", { timeout: 1000 }))}>
            Timeout (1 sn)
          </button>
        </div>
      </ExampleFrame>

      <ExampleFrame
        title="Yavaş istekler"
        description="Bekleyen istekler canlı süreyle gösterilir; tamamlanınca süre rengi hıza göre değişir."
        code={slowCode}
      >
        <div className="btn-row">
          {[150, 450, 900, 1800].map((ms) => (
            <button key={ms} type="button" className="demo-btn" onClick={() => fire(() => api.get(`/slow/${ms}`))}>
              {ms} ms
            </button>
          ))}
          <button
            type="button"
            className="demo-btn"
            onClick={() => [150, 450, 900, 1800].forEach((ms) => fire(() => api.get(`/slow/${ms}`)))}
          >
            Hepsi birlikte
          </button>
        </div>
      </ExampleFrame>

      <ExampleFrame
        title="fetch ile kullanım"
        description={
          <>
            Axios kullanmayan projeler için <code className="docs-code-inline">profiledFetch</code>,{" "}
            <code className="docs-code-inline">createProfiledFetch</code> ve{" "}
            <code className="docs-code-inline">installFetchProfiler</code>. <code className="docs-code-inline">source</code>{" "}
            değeri listede rozet olarak görünür.
          </>
        }
        code={fetchCode}
      >
        <div className="btn-row">
          <button type="button" className="demo-btn" onClick={() => fire(() => sendGraphql("ProductList"))}>
            GraphQL: ProductList
          </button>
          <button type="button" className="demo-btn" onClick={() => fire(() => sendGraphql("CustomerDetail"))}>
            GraphQL: CustomerDetail
          </button>
        </div>
      </ExampleFrame>

      <HeartbeatExample />

      <ExampleFrame
        title="Hassas veriyi maskeleme"
        description="redactHeaders, transformPayload ve ignoreUrls ile token, şifre gibi verileri profiler'a yazmadan önce gizleyin. Bu demoda login şifresi maskelenir."
        code={maskCode}
      >
        <div className="btn-row">
          <button
            type="button"
            className="demo-btn"
            onClick={() => fire(() => api.post("/auth/login", { userName: "ayse", password: "Gizli123!" }))}
          >
            Şifreli login isteği
          </button>
        </div>
      </ExampleFrame>

      <ExampleFrame
        title="Kendi göstergeniz"
        description="useProfilerEntries hook'u ve store API'si ile profiler verisini kendi bileşenlerinizde kullanabilirsiniz."
        code={customPanelCode}
      >
        <RequestCounter />
      </ExampleFrame>
    </div>
  );
}

function HeartbeatExample() {
  const [running, setRunning] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    fire(() => api.post("/presence/heartbeat"));
    timerRef.current = window.setInterval(() => fire(() => api.post("/presence/heartbeat")), 2000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [running]);

  return (
    <ExampleFrame
      title="İstek grupları"
      description="Sık tekrarlanan arka plan isteklerini (heartbeat, polling) gruplayın; kullanıcı ayarlar panelinden açıp kapatabilir. Bu demoda heartbeat grubu varsayılan olarak gizli."
      code={groupsCode}
    >
      <div className="btn-row">
        <button type="button" className={running ? "demo-btn active" : "demo-btn"} onClick={() => setRunning((value) => !value)}>
          {running ? "Heartbeat'i durdur" : "Heartbeat başlat (2 sn)"}
        </button>
      </div>
    </ExampleFrame>
  );
}

function RequestCounter() {
  const entries = useProfilerEntries();
  const pending = entries.filter((entry) => entry.status === "pending").length;
  const failed = entries.filter((entry) => typeof entry.status === "number" && (entry.status === 0 || entry.status >= 400)).length;
  const completed = entries.filter((entry) => entry.status !== "pending");
  const average = completed.length
    ? Math.round(completed.reduce((sum, entry) => sum + entry.duration, 0) / completed.length)
    : 0;

  return (
    <div className="stats">
      <Stat label="Toplam" value={entries.length} />
      <Stat label="Bekleyen" value={pending} />
      <Stat label="Hatalı" value={failed} tone={failed > 0 ? "danger" : undefined} />
      <Stat label="Ortalama süre" value={`${average} ms`} />
      <button type="button" className="demo-btn" onClick={() => defaultProfilerStore.clear()}>
        Store'u temizle
      </button>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "danger" }) {
  return (
    <div className={tone === "danger" ? "stat stat--danger" : "stat"}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
