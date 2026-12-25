import type { ReactNode } from "react";

import { CodeBlock } from "./ExampleFrame";

type Row = [name: string, type: string, defaultValue: string, description: ReactNode];

const SECTIONS = [
  { id: "kurulum", label: "Kurulum" },
  { id: "hizli-baslangic", label: "Hızlı başlangıç" },
  { id: "axios", label: "Axios" },
  { id: "fetch", label: "fetch" },
  { id: "capture-options", label: "Kayıt seçenekleri" },
  { id: "miniprofiler", label: "<MiniProfiler />" },
  { id: "request-groups", label: "İstek grupları" },
  { id: "store", label: "Store API" },
  { id: "export", label: "cURL / Postman" },
  { id: "tema", label: "Tema ve yazı tipi" },
  { id: "dil", label: "Dil desteği" },
  { id: "stil", label: "Stil ve CSS" },
  { id: "monaco", label: "Monaco editör" },
  { id: "ssr", label: "SSR / Next.js" },
  { id: "production", label: "Production" },
];

const MINI_PROFILER_PROPS: Row[] = [
  ["enabled", "boolean", "true", "false ise hiçbir şey render edilmez."],
  ["store", "ProfilerStore", "defaultProfilerStore", "Kayıtların okunacağı store."],
  ["baseUrl", "string", "window.location.origin", "Kayıtta baseUrl yoksa göreli url'lerin çözüleceği adres (cURL / Postman için)."],
  ["requestGroups", "RequestGroup[]", "[]", "Ayarlar panelinden gizlenip gösterilebilen istek grupları."],
  ["hideBelowWidth", "number", "768", "Bu genişliğin altında panel gizlenir. 0 verilirse hep gösterilir."],
  ["storageKeyPrefix", "string", '"miniProfiler_"', "Panel ayarlarının localStorage anahtar öneki."],
  ["zIndex", "number", "2147483647", "Portal container z-index değeri; modal / dialog'ların üstünde kalır."],
  ["defaultCorner", "CornerPosition", '"bottom-right"', "İlk açılıştaki köşe. Kullanıcı değiştirirse kayıtlı değer kullanılır."],
  ["defaultSize", '"sm" | "md" | "lg"', '"md"', "İlk açılıştaki panel boyutu."],
  ["useMonaco", "boolean", "true", "false ise detaylarda Monaco yerine düz metin görüntüleyici kullanılır."],
  ["title", "string", '"MiniProfiler"', "Panel başlığı (ör. uygulama adı)."],
  ["theme", '"dark" | "light" | "system"', "-", "Verilirse tema dışarıdan yönetilir; ayarlardaki tema seçimi gizlenir."],
  ["defaultTheme", '"dark" | "light" | "system"', '"dark"', "Kullanıcının ayarlardan değiştirebildiği başlangıç teması."],
  ["defaultFont", '"mono" | "sans"', '"mono"', "Panel yazı tipinin başlangıç değeri; kullanıcı ayarlardan değiştirebilir."],
  ["monoFontFamily", "string", "ui-monospace, …", "Mono yazı tipi ailesi. Kod alanları ve Monaco da bunu kullanır."],
  ["sansFontFamily", "string", "ui-sans-serif, system-ui, …", "Sans yazı tipi ailesi."],
  ["locale", '"tr" | "en"', "-", "Verilirse dil dışarıdan yönetilir; ayarlardaki dil seçimi gizlenir."],
  ["defaultLocale", '"tr" | "en"', "tarayıcı dili", "Kullanıcının ayarlardan değiştirebildiği başlangıç dili. Tarayıcı dili Türkçe değilse en."],
  ["messages", "Partial<ProfilerMessages>", "-", "Seçili dilin metinlerini kısmen ezmek için."],
  ["defaultClearOnNavigate", "boolean", "false", "Sayfa değişince listeyi temizle ayarının varsayılanı."],
  ["defaultIdleOpacity", "number", "0.35", "Fare panelin üzerinde değilken opaklık (0.1 - 1). Kullanıcı ayarlardan değiştirebilir."],
];

const CAPTURE_OPTIONS: Row[] = [
  ["store", "ProfilerStore", "defaultProfilerStore", "Kayıtların yazılacağı store."],
  ["enabled", "boolean | () => boolean", "true", "false ise istekler kaydedilmez. Fonksiyon her istekte çağrılır."],
  ["ignoreUrls", "UrlMatcher[]", "[]", "string (içerir), RegExp veya fonksiyon. Eşleşen istekler kaydedilmez."],
  ["captureHeaders", "string[]", '["Authorization", "Content-Type", "Accept"]', "Kaydedilecek header adları."],
  ["redactHeaders", "string[]", "[]", 'Değeri "***" olarak kaydedilecek header adları.'],
  ["source", "string", '"api"', '"api" dışındaki değerler listede rozet olarak gösterilir.'],
  ["transformPayload", "(payload, kind) => unknown", "-", 'kind: "request" | "params" | "response". Maskeleme / kırpma için.'],
  ["timeoutMessage", "(ms) => string", "-", "Sadece axios: timeout hatasında gösterilecek mesaj."],
  ["requestDataOverride", "unknown", "-", "Sadece fetch: profiler'da gösterilecek body (gerçek isteği etkilemez)."],
  ["skipResponseBody", "boolean", "false", "Sadece fetch: response body okunmaz (stream / büyük dosya)."],
];

const STORE_API: Row[] = [
  ["getEntries()", "readonly ProfileEntry[]", "-", "Değişmez anlık liste; en yeni kayıt başta."],
  ["subscribe(listener)", "() => void", "-", "Her değişiklikte çağrılır; aboneliği bitiren fonksiyon döner."],
  ["add(entry)", "string", "-", "Kayıt ekler, id döner. Liste maxEntries ile sınırlıdır."],
  ["update(id, patch)", "void", "-", "Kaydı günceller (pending → tamamlandı)."],
  ["clear()", "void", "-", "Tüm kayıtları siler."],
  ["maxEntries", "number", "50", "createProfilerStore({ maxEntries }) ile belirlenir."],
];

export function Documentation() {
  return (
    <div className="docs">
      <nav className="docs-toc" aria-label="İçindekiler">
        {SECTIONS.map((section) => (
          <a key={section.id} href={`#${section.id}`}>
            {section.label}
          </a>
        ))}
      </nav>

      <DocSection id="kurulum" title="Kurulum">
        <p>React 18 veya üzeri gerekir. Axios entegrasyonu için axios 1.x (opsiyonel peer dependency).</p>
        <CodeBlock className="docs-code" code={`npm install modern-miniprofiler-pro\n# veya\npnpm add modern-miniprofiler-pro`} />
        <p>Paketin giriş noktaları:</p>
        <Table
          head={["Import", "İçerik"]}
          rows={[
            ["modern-miniprofiler-pro", "<MiniProfiler />, useProfilerEntries ve tüm core API"],
            ["modern-miniprofiler-pro/axios", "attachMiniProfiler(instance, options)"],
            ["modern-miniprofiler-pro/fetch", "profiledFetch, createProfiledFetch, installFetchProfiler"],
            ["modern-miniprofiler-pro/core", "React'ten bağımsız store ve yardımcılar"],
            ["modern-miniprofiler-pro/styles.css", "Derlenmiş, .mpp-root altına kapsüllenmiş CSS"],
          ]}
        />
      </DocSection>

      <DocSection id="hizli-baslangic" title="Hızlı başlangıç">
        <CodeBlock
          className="docs-code"
          code={`// main.tsx
import "modern-miniprofiler-pro/styles.css";

// api.ts
import axios from "axios";
import { attachMiniProfiler } from "modern-miniprofiler-pro/axios";

export const api = axios.create({ baseURL: "/api" });
attachMiniProfiler(api);

// App.tsx
import { MiniProfiler } from "modern-miniprofiler-pro";

export function App() {
  return (
    <>
      <Router />
      <MiniProfiler />
    </>
  );
}`}
        />
        <p>
          Panel <code className="docs-code-inline">document.body</code> altındaki ayrı bir portal'a render edilir; uygulamanızın
          neresine koyduğunuz fark etmez. Tek bir tane render etmeniz yeterlidir.
        </p>
      </DocSection>

      <DocSection id="axios" title="Axios">
        <p>
          <code className="docs-code-inline">attachMiniProfiler</code> request ve response interceptor'ları ekler ve bunları
          kaldıran bir fonksiyon döner. Birden fazla instance'a bağlayabilirsiniz; hepsi aynı store'a yazar.
        </p>
        <CodeBlock
          className="docs-code"
          code={`const detach = attachMiniProfiler(api, {
  ignoreUrls: ["/notes", /\\/health$/],
  captureHeaders: ["Authorization", "Content-Type", "Accept", "X-Client-Timezone"],
  timeoutMessage: (ms) => \`İstek zaman aşımına uğradı (\${ms} ms)\`,
});

// Gerekirse kaldirin
detach();`}
        />
        <p>
          Axios request interceptor'ları ters sırada çalışır. Profiler'dan sonra çalışan interceptor'ların eklediği header'lar
          (ör. <code className="docs-code-inline">Authorization</code>) cevap geldiğinde yeniden okunur; ekleme sırası önemli
          değildir.
        </p>
      </DocSection>

      <DocSection id="fetch" title="fetch">
        <CodeBlock
          className="docs-code"
          code={`import { createProfiledFetch, installFetchProfiler, profiledFetch } from "modern-miniprofiler-pro/fetch";

// Tek çağrı
const res = await profiledFetch("/api/login", {
  method: "POST",
  body: JSON.stringify({ userName, password }),
}, { requestDataOverride: { userName, password: "••••••" } });

// Ayarları sabit fetch fonksiyonu
const reportFetch = createProfiledFetch({ source: "report" });

// Global fetch'i sarmala (uninstall ile geri alınır)
const uninstall = installFetchProfiler({ ignoreUrls: [/\\/hot-update/, "/sockjs-node"] });`}
        />
        <p>
          Response body, <code className="docs-code-inline">response.clone()</code> üzerinden okunur; uygulamanız orijinal
          response'u normal şekilde kullanmaya devam eder.
        </p>
      </DocSection>

      <DocSection id="capture-options" title="Kayıt seçenekleri">
        <p>attachMiniProfiler, profiledFetch, createProfiledFetch ve installFetchProfiler aynı seçenekleri alır.</p>
        <Table head={["Seçenek", "Tip", "Varsayılan", "Açıklama"]} rows={CAPTURE_OPTIONS} />
      </DocSection>

      <DocSection id="miniprofiler" title="<MiniProfiler />">
        <Table head={["Prop", "Tip", "Varsayılan", "Açıklama"]} rows={MINI_PROFILER_PROPS} />
        <h3>Panel özellikleri</h3>
        <ul className="docs-list">
          <li>Sürükle-bırak, köşelere yerleştirme, S / M / L ve serbest boyutlandırma</li>
          <li>Bekleyen istekler için canlı süre, hıza göre renklendirme</li>
          <li>Metot ve metin filtresi, sayfa değişince otomatik temizleme</li>
          <li>Detay modalı: orta / tam ekran / sol / sağ yerleşim, ayarlanabilir sütunlar</li>
          <li>Request params, body, header'lar ve response için Monaco görüntüleyici (format, fold / unfold)</li>
          <li>İç içe objeleri gizleme (ORM navigation alanlarını sadeleştirir)</li>
          <li>URL, body, response, cURL ve Postman Collection kopyalama</li>
          <li>Tüm panel ayarları localStorage'da saklanır; ayarlardan sıfırlanabilir</li>
        </ul>
      </DocSection>

      <DocSection id="request-groups" title="İstek grupları">
        <p>
          Heartbeat, polling gibi sık tekrarlanan istekleri gruplayın. Her grup ayarlar panelinde bir anahtar olarak çıkar ve
          seçim localStorage'da saklanır.
        </p>
        <CodeBlock
          className="docs-code"
          code={`const requestGroups: RequestGroup[] = [
  { id: "heartbeat", label: "Heartbeat isteklerini göster", match: "/presence/heartbeat", defaultVisible: false },
  {
    id: "user-active",
    // Dile gore etiket
    label: { tr: "User Active isteklerini göster", en: "Show user active requests" },
    match: [/\\/presence\\/active$/],
  },
];

<MiniProfiler requestGroups={requestGroups} />`}
        />
        <p>
          Grup görünürlüğü <code className="docs-code-inline">{"{storageKeyPrefix}group_{id}"}</code> anahtarında tutulur.
          Kendi ayarlar sayfanızdan değiştirip{" "}
          <code className="docs-code-inline">window.dispatchEvent(new Event("mini-profiler-settings-updated"))</code> ile
          panele bildirebilirsiniz.
        </p>
      </DocSection>

      <DocSection id="store" title="Store API">
        <p>
          Varsayılan olarak tüm entegrasyonlar <code className="docs-code-inline">defaultProfilerStore</code> kullanır. Ayrı
          bir liste için <code className="docs-code-inline">createProfilerStore</code> ile yeni store oluşturup hem
          entegrasyona hem de panele verin.
        </p>
        <Table head={["Üye", "Dönüş", "Varsayılan", "Açıklama"]} rows={STORE_API} />
        <CodeBlock
          className="docs-code"
          code={`import { createProfilerStore, MiniProfiler, useProfilerEntries } from "modern-miniprofiler-pro";

const store = createProfilerStore({ maxEntries: 200 });
attachMiniProfiler(api, { store });

<MiniProfiler store={store} />

// Kendi bileşeninizde
const entries = useProfilerEntries(store);`}
        />
        <h3>ProfileEntry</h3>
        <CodeBlock
          className="docs-code"
          code={`interface ProfileEntry {
  id: string;
  url: string;
  baseUrl?: string;
  method: string;
  duration: number;           // ms
  status: number | "pending"; // 0: ağ hatası / timeout
  timestamp: number;
  startTime?: number;
  requestData?: unknown;
  requestParams?: unknown;
  requestHeaders?: Record<string, string>;
  responseData?: unknown;
  errorMessage?: string;
  source?: string;
}`}
        />
      </DocSection>

      <DocSection id="export" title="cURL / Postman">
        <p>Panelde kullanılan üreticiler ayrıca dışa açıktır:</p>
        <CodeBlock
          className="docs-code"
          code={`import { buildCurlCommand, buildPostmanCollection, defaultProfilerStore } from "modern-miniprofiler-pro";

const [last] = defaultProfilerStore.getEntries();
console.log(buildCurlCommand(last));
console.log(buildPostmanCollection(last)); // Postman Collection v2.1 JSON`}
        />
      </DocSection>

      <DocSection id="tema" title="Tema ve yazı tipi">
        <p>
          Panel koyu, açık ve sistem temasını destekler. <code className="docs-code-inline">defaultTheme</code> ile başlangıç
          değerini verin; kullanıcı ⚙ ayarlarından değiştirebilir ve seçim localStorage'da saklanır. Uygulamanızın kendi tema
          düğmesi varsa <code className="docs-code-inline">theme</code> prop'u ile paneli ona bağlayın.
        </p>
        <CodeBlock
          className="docs-code"
          code={`// Kullanıcı seçsin, başlangıçta işletim sistemine uysun
<MiniProfiler defaultTheme="system" />

// Uygulamanın temasını izlesin (ayarlardaki tema seçimi gizlenir)
const { resolvedTheme } = useTheme(); // "dark" | "light"
<MiniProfiler theme={resolvedTheme} />`}
        />
        <p>
          Yazı tipi ayarlarda Mono / Sans olarak seçilebilir. Aileleri kendi fontlarınızla değiştirebilirsiniz; Monaco
          editörü de <code className="docs-code-inline">monoFontFamily</code> değerini kullanır.
        </p>
        <CodeBlock
          className="docs-code"
          code={`<MiniProfiler
  defaultFont="sans"
  sansFontFamily='"Inter", system-ui, sans-serif'
  monoFontFamily='"JetBrains Mono", ui-monospace, monospace'
/>`}
        />
        <p>
          Renkleri CSS değişkenleriyle ince ayarlayabilirsiniz (ör.{" "}
          <code className="docs-code-inline">--mpp-editor-bg</code>,{" "}
          <code className="docs-code-inline">--mpp-editor-border</code>,{" "}
          <code className="docs-code-inline">--mpp-font-ui</code>). Açık tema kökü{" "}
          <code className="docs-code-inline">.mpp-root .mpp-light</code>, koyu tema kökü{" "}
          <code className="docs-code-inline">.mpp-root .mpp-dark</code> seçicisidir.
        </p>
      </DocSection>

      <DocSection id="dil" title="Dil desteği">
        <p>
          Panel Türkçe ve İngilizce metinlerle gelir. <code className="docs-code-inline">defaultLocale</code> verilmezse
          tarayıcı dili kullanılır (Türkçe değilse İngilizce). Kullanıcı ⚙ ayarlarından dili değiştirebilir ve seçim
          localStorage'da saklanır. Uygulamanızın kendi dil seçimi varsa <code className="docs-code-inline">locale</code>{" "}
          prop'u ile paneli ona bağlayın.
        </p>
        <CodeBlock
          className="docs-code"
          code={`// Kullanıcı seçsin, başlangıç Türkçe
<MiniProfiler defaultLocale="tr" />

// Uygulamanın dilini izlesin (ayarlardaki dil seçimi gizlenir)
<MiniProfiler locale={i18n.language === "tr" ? "tr" : "en"} />

// Tek tek metinleri ezin
<MiniProfiler
  locale="en"
  messages={{ requestDetail: "Request inspector", noRequests: "Idle" }}
/>`}
        />
        <p>
          Tüm anahtarlar <code className="docs-code-inline">ProfilerMessages</code> tipinde,
          varsayılan metinler <code className="docs-code-inline">PROFILER_MESSAGES</code> nesnesindedir. İstek gruplarının{" "}
          <code className="docs-code-inline">label</code> alanına da{" "}
          <code className="docs-code-inline">{'{ tr: "...", en: "..." }'}</code> verilebilir.
        </p>
      </DocSection>

      <DocSection id="stil" title="Stil ve CSS">
        <p>
          <code className="docs-code-inline">styles.css</code> derlenmiş bir dosyadır; projenizde Tailwind olması gerekmez. Tüm
          kurallar <code className="docs-code-inline">.mpp-root</code> altına kapsüllenmiştir ve CSS katmanı (@layer)
          kullanmaz. Bu sayede host uygulamanın global stilleri paneli bozmaz, paneli stilleri de uygulamanıza sızmaz.
        </p>
        <ul className="docs-list">
          <li>Reset (preflight) sadece panel içinde ve sıfır özgüllükle uygulanır.</li>
          <li>Animasyon adları <code className="docs-code-inline">mpp-</code> önekiyle yeniden adlandırılır.</li>
          <li>
            Panel, <code className="docs-code-inline">#mini-profiler-root</code> portal'ında en yüksek z-index ile çalışır;
            gerekirse <code className="docs-code-inline">zIndex</code> prop'u ile değiştirin.
          </li>
        </ul>
      </DocSection>

      <DocSection id="monaco" title="Monaco editör">
        <p>
          Detaylar <code className="docs-code-inline">@monaco-editor/react</code> ile gösterilir ve Monaco sadece detay modalı
          açıldığında yüklenir. Varsayılan olarak Monaco dosyaları CDN'den (jsDelivr) çekilir. Yüklenemezse düz metin
          görüntüleyiciye düşülür.
        </p>
        <p>CDN kullanmak istemiyorsanız (offline / CSP), Monaco'yu kendi paketinizden verin:</p>
        <CodeBlock
          className="docs-code"
          code={`import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";

loader.config({ monaco });`}
        />
        <p>
          Ya da <code className="docs-code-inline">{"<MiniProfiler useMonaco={false} />"}</code> ile tamamen kapatın.
        </p>
      </DocSection>

      <DocSection id="ssr" title="SSR / Next.js">
        <p>
          Panel ilk render'da hiçbir şey çizmez, tarayıcıda mount olduktan sonra portal açar; hydration uyumsuzluğu oluşmaz.
          Next.js App Router'da bir client component içinde kullanın:
        </p>
        <CodeBlock
          className="docs-code"
          code={`"use client";
import { MiniProfiler } from "modern-miniprofiler-pro";

export function DevTools() {
  return <MiniProfiler enabled={process.env.NODE_ENV === "development"} />;
}`}
        />
      </DocSection>

      <DocSection id="production" title="Production">
        <p>
          Profiler request/response verisini bellekte tutar ve token gibi header'ları gösterebilir. Production'da kapatmanız
          veya yetkiye bağlamanız önerilir:
        </p>
        <CodeBlock
          className="docs-code"
          code={`attachMiniProfiler(api, {
  enabled: () => import.meta.env.DEV || currentUser?.isAdmin === true,
  redactHeaders: ["Authorization"],
});

<MiniProfiler enabled={import.meta.env.DEV || currentUser?.isAdmin} />`}
        />
      </DocSection>
    </div>
  );
}

function DocSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="card docs-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: Array<Array<ReactNode>> }) {
  return (
    <div className="docs-table-wrap">
      <table className="docs-table">
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell}>{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cellIndex === 0 ? <code>{cell}</code> : cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
