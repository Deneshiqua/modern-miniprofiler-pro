# Modern MiniProfiler Pro

[![npm](https://img.shields.io/npm/v/modern-miniprofiler-pro.svg)](https://www.npmjs.com/package/modern-miniprofiler-pro) [![license](https://img.shields.io/npm/l/modern-miniprofiler-pro.svg)](./LICENSE)

**[Canlı demo ve dokümantasyon →](https://modern-miniprofiler-pro.vercel.app)**

React için tarayıcı içi HTTP istek profilleyici. Axios ve `fetch` isteklerini yakalar; süre, durum, header, request/response gövdesi, cURL ve Postman çıktısıyla sürüklenebilir bir panelde gösterir.

- Sürükle-bırak panel, köşelere yerleştirme, S / M / L ve serbest boyut
- Bekleyen istekler için canlı süre, hıza göre renklendirme
- Metot / metin filtresi, sayfa değişince otomatik temizleme
- Detay modalı: Monaco ile JSON görüntüleme (format, fold / unfold), 4 farklı yerleşim
- cURL ve Postman Collection v2.1 kopyalama
- Heartbeat / polling gibi istekler için açılıp kapatılabilir istek grupları
- Header maskeleme, payload dönüştürme, URL hariç tutma
- Koyu / açık / sistem teması, Mono / Sans yazı tipi
- Türkçe / İngilizce arayüz
- Tailwind gerektirmeyen, `.mpp-root` altına kapsüllenmiş derlenmiş CSS
- SSR güvenli, React 18 / 19

## Kurulum

```bash
npm install modern-miniprofiler-pro
```

## Hızlı başlangıç

```tsx
// main.tsx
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
      <MiniProfiler enabled={import.meta.env.DEV} />
    </>
  );
}
```

## Giriş noktaları

| Import | İçerik |
| --- | --- |
| `modern-miniprofiler-pro` | `<MiniProfiler />`, `useProfilerEntries` ve tüm core API |
| `modern-miniprofiler-pro/axios` | `attachMiniProfiler(instance, options)` |
| `modern-miniprofiler-pro/fetch` | `profiledFetch`, `createProfiledFetch`, `installFetchProfiler` |
| `modern-miniprofiler-pro/core` | React'ten bağımsız store ve yardımcılar |
| `modern-miniprofiler-pro/styles.css` | Derlenmiş, kapsüllenmiş CSS |

## fetch

```ts
import { createProfiledFetch, installFetchProfiler, profiledFetch } from "modern-miniprofiler-pro/fetch";

await profiledFetch("/api/report", { method: "POST", body: JSON.stringify(filters) });

const graphqlFetch = createProfiledFetch({ source: "graphql" }); // listede "GRAPHQL" rozeti

const uninstall = installFetchProfiler({ ignoreUrls: [/hot-update/] });
```

## Kayıt seçenekleri

`attachMiniProfiler`, `profiledFetch`, `createProfiledFetch` ve `installFetchProfiler` aynı seçenekleri alır.

| Seçenek | Tip | Varsayılan |
| --- | --- | --- |
| `store` | `ProfilerStore` | `defaultProfilerStore` |
| `enabled` | `boolean \| () => boolean` | `true` |
| `ignoreUrls` | `(string \| RegExp \| (url) => boolean)[]` | `[]` |
| `captureHeaders` | `string[]` | `["Authorization", "Content-Type", "Accept"]` |
| `redactHeaders` | `string[]` | `[]` |
| `source` | `string` | `"api"` |
| `transformPayload` | `(payload, kind) => unknown` | - |
| `timeoutMessage` (axios) | `(ms) => string` | - |
| `requestDataOverride` (fetch) | `unknown` | - |
| `skipResponseBody` (fetch) | `boolean` | `false` |

## `<MiniProfiler />`

| Prop | Tip | Varsayılan |
| --- | --- | --- |
| `enabled` | `boolean` | `true` |
| `store` | `ProfilerStore` | `defaultProfilerStore` |
| `baseUrl` | `string` | `window.location.origin` |
| `requestGroups` | `RequestGroup[]` | `[]` |
| `hideBelowWidth` | `number` | `768` |
| `storageKeyPrefix` | `string` | `"miniProfiler_"` |
| `zIndex` | `number` | `2147483647` |
| `defaultCorner` | `CornerPosition` | `"bottom-right"` |
| `defaultSize` | `"sm" \| "md" \| "lg"` | `"md"` |
| `useMonaco` | `boolean` | `true` |
| `title` | `string` | `"MiniProfiler"` |
| `defaultClearOnNavigate` | `boolean` | `false` |
| `defaultIdleOpacity` | `number` | `0.35` |
| `theme` | `"dark" \| "light" \| "system"` | - (kontrollü) |
| `defaultTheme` | `"dark" \| "light" \| "system"` | `"dark"` |
| `defaultFont` | `"mono" \| "sans"` | `"mono"` |
| `monoFontFamily` | `string` | `ui-monospace, …` |
| `sansFontFamily` | `string` | `ui-sans-serif, system-ui, …` |
| `locale` | `"tr" \| "en"` | - (kontrollü) |
| `defaultLocale` | `"tr" \| "en"` | tarayıcı dili |
| `messages` | `Partial<ProfilerMessages>` | - |

### İstek grupları

```tsx
const requestGroups: RequestGroup[] = [
  { id: "heartbeat", label: "Heartbeat isteklerini göster", match: "/presence/heartbeat", defaultVisible: false },
];

<MiniProfiler requestGroups={requestGroups} />;
```

## Store API

```ts
import { createProfilerStore, useProfilerEntries } from "modern-miniprofiler-pro";

const store = createProfilerStore({ maxEntries: 200 });
attachMiniProfiler(api, { store });

<MiniProfiler store={store} />;

const entries = useProfilerEntries(store);
store.clear();
```

### Tema ve yazı tipi

Koyu, açık ve sistem teması desteklenir. Kullanıcı ⚙ ayarlarından tema ve yazı tipini (Mono / Sans) değiştirebilir.

```tsx
<MiniProfiler defaultTheme="system" />            // kullanıcı seçer
<MiniProfiler theme={resolvedTheme} />            // uygulamanın temasını izler
<MiniProfiler defaultFont="sans" sansFontFamily='"Inter", sans-serif' />
```

### Dil desteği

Türkçe ve İngilizce metinler hazır gelir. `defaultLocale` verilmezse tarayıcı dili kullanılır (Türkçe değilse İngilizce); kullanıcı ⚙ ayarlarından değiştirebilir.

```tsx
<MiniProfiler defaultLocale="tr" />                           // kullanıcı seçer
<MiniProfiler locale="en" />                                   // sabit dil, seçim gizlenir
<MiniProfiler locale="en" messages={{ noRequests: "Idle" }} /> // metin ezme
```

İstek grubu etiketleri de dile göre verilebilir: `label: { tr: "Heartbeat isteklerini göster", en: "Show heartbeat requests" }`.

## Stil

`styles.css` derlenmiş bir dosyadır; projenizde Tailwind olması gerekmez. Tüm kurallar `.mpp-root` altına kapsüllenmiştir ve `@layer` kullanmaz; host uygulamanın global stilleri paneli bozmaz, panelin stilleri uygulamanıza sızmaz.

## Monaco

Monaco sadece detay modalı açıldığında yüklenir ve varsayılan olarak CDN'den çekilir. Offline / CSP ortamları için:

```ts
import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";

loader.config({ monaco });
```

veya `<MiniProfiler useMonaco={false} />`.

## Geliştirme

```bash
pnpm install
pnpm demo        # demo ve dokümantasyon (http://localhost:5175)
pnpm test
pnpm build
```

## Lisans

MIT
