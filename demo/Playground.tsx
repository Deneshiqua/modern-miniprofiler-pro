import { useEffect, useMemo, useState } from "react";

import { defaultProfilerStore, type CornerPosition, type SizePreset } from "modern-miniprofiler-pro";
import { DEFAULT_PROFILER_SETTINGS, type ProfilerSettings } from "./App";
import { CodeBlock } from "./ExampleFrame";
import { randomRequest } from "./mockApi";

type PlaygroundProps = {
  settings: ProfilerSettings;
  onChange: (patch: Partial<ProfilerSettings>, remount?: boolean) => void;
};

const CORNERS: Array<{ value: CornerPosition; label: string }> = [
  { value: "top-left", label: "Sol üst" },
  { value: "top-center", label: "Üst orta" },
  { value: "top-right", label: "Sağ üst" },
  { value: "bottom-left", label: "Sol alt" },
  { value: "bottom-center", label: "Alt orta" },
  { value: "bottom-right", label: "Sağ alt" },
];

const SIZES: Array<{ value: Exclude<SizePreset, "custom">; label: string }> = [
  { value: "sm", label: "Küçük" },
  { value: "md", label: "Orta" },
  { value: "lg", label: "Büyük" },
];

const DEMO_STORAGE_PREFIX = "mppDemo_";

const THEME_MODES: Array<{ value: ProfilerSettings["themeMode"]; label: string }> = [
  { value: "page", label: "Sayfayla eşle (theme)" },
  { value: "user", label: "Panelden seç (defaultTheme)" },
];

const LOCALE_MODES: Array<{ value: ProfilerSettings["localeMode"]; label: string }> = [
  { value: "user", label: "Panelden seç (defaultLocale)" },
  { value: "tr", label: "Türkçe (locale=\"tr\")" },
  { value: "en", label: "English (locale=\"en\")" },
];

const FONTS: Array<{ value: "mono" | "sans"; label: string }> = [
  { value: "mono", label: "Mono" },
  { value: "sans", label: "Sans" },
];

// Varsayilanlar sadece kayitli ayar yoksa uygulanir; playground'da aninda gormek icin kayit silinir
const clearStoredPanelLayout = () => {
  ["cornerPosition", "size", "position", "clearOnNavigate", "theme", "font", "locale"].forEach((key) => {
    try {
      localStorage.removeItem(`${DEMO_STORAGE_PREFIX}${key}`);
    } catch {
      // yoksay
    }
  });
};

export function Playground({ settings, onChange }: PlaygroundProps) {
  const [autoTraffic, setAutoTraffic] = useState(false);
  const [interval, setIntervalMs] = useState(1500);

  useEffect(() => {
    if (!autoTraffic) return;
    const timer = window.setInterval(randomRequest, interval);
    return () => window.clearInterval(timer);
  }, [autoTraffic, interval]);

  const applyLayout = (patch: Partial<ProfilerSettings>) => {
    clearStoredPanelLayout();
    onChange(patch, true);
  };

  const code = useMemo(() => buildCode(settings), [settings]);

  return (
    <div className="sections">
      <section className="card">
        <div className="card-head">
          <div>
            <h2>Playground</h2>
            <p className="desc">
              Ayarları değiştirin, trafik üretin ve profiler'ın davranışını canlı izleyin. Üretilen kodu kopyalayıp
              projenizde kullanabilirsiniz.
            </p>
          </div>
          <button
            type="button"
            className="pg-code-btn"
            onClick={() => {
              clearStoredPanelLayout();
              onChange(DEFAULT_PROFILER_SETTINGS, true);
            }}
          >
            Sıfırla
          </button>
        </div>

        <div className="pg-grid">
          <div className="pg-group">
            <h3>Panel</h3>
            <Toggle label="Etkin (enabled)" checked={settings.enabled} onChange={(enabled) => onChange({ enabled })} />
            <Toggle label="Monaco editör (useMonaco)" checked={settings.useMonaco} onChange={(useMonaco) => onChange({ useMonaco })} />
            <Toggle
              label="İstek grupları (requestGroups)"
              checked={settings.showGroups}
              onChange={(showGroups) => onChange({ showGroups })}
            />
            <Toggle
              label="Sayfa değişince temizle (defaultClearOnNavigate)"
              checked={settings.defaultClearOnNavigate}
              onChange={(defaultClearOnNavigate) => applyLayout({ defaultClearOnNavigate })}
            />
          </div>

          <div className="pg-group">
            <h3>Konum (defaultCorner)</h3>
            <div className="pg-chips">
              {CORNERS.map((corner) => (
                <button
                  key={corner.value}
                  type="button"
                  className={settings.defaultCorner === corner.value ? "pg-chip active" : "pg-chip"}
                  onClick={() => applyLayout({ defaultCorner: corner.value })}
                >
                  {corner.label}
                </button>
              ))}
            </div>

            <h3>Boyut (defaultSize)</h3>
            <div className="pg-chips">
              {SIZES.map((size) => (
                <button
                  key={size.value}
                  type="button"
                  className={settings.defaultSize === size.value ? "pg-chip active" : "pg-chip"}
                  onClick={() => applyLayout({ defaultSize: size.value })}
                >
                  {size.label}
                </button>
              ))}
            </div>

            <h3>Tema</h3>
            <div className="pg-chips">
              {THEME_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  className={settings.themeMode === mode.value ? "pg-chip active" : "pg-chip"}
                  onClick={() => applyLayout({ themeMode: mode.value })}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <h3>Yazı tipi (defaultFont)</h3>
            <div className="pg-chips">
              {FONTS.map((font) => (
                <button
                  key={font.value}
                  type="button"
                  className={settings.defaultFont === font.value ? "pg-chip active" : "pg-chip"}
                  onClick={() => applyLayout({ defaultFont: font.value })}
                >
                  {font.label}
                </button>
              ))}
            </div>

            <h3>Dil</h3>
            <div className="pg-chips">
              {LOCALE_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  className={settings.localeMode === mode.value ? "pg-chip active" : "pg-chip"}
                  onClick={() => applyLayout({ localeMode: mode.value })}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <h3>Gizleme genişliği (hideBelowWidth)</h3>
            <div className="pg-chips">
              {[0, 640, 768, 1024].map((width) => (
                <button
                  key={width}
                  type="button"
                  className={settings.hideBelowWidth === width ? "pg-chip active" : "pg-chip"}
                  onClick={() => onChange({ hideBelowWidth: width })}
                >
                  {width === 0 ? "Her zaman göster" : `< ${width}px gizle`}
                </button>
              ))}
            </div>
          </div>

          <div className="pg-group">
            <h3>Trafik</h3>
            <div className="btn-row">
              <button type="button" className="demo-btn" onClick={randomRequest}>
                Rastgele istek
              </button>
              <button type="button" className="demo-btn" onClick={() => Array.from({ length: 10 }).forEach(randomRequest)}>
                10 istek
              </button>
              <button type="button" className={autoTraffic ? "demo-btn active" : "demo-btn"} onClick={() => setAutoTraffic((value) => !value)}>
                {autoTraffic ? "Otomatik trafiği durdur" : "Otomatik trafik"}
              </button>
              <button type="button" className="demo-btn" onClick={() => defaultProfilerStore.clear()}>
                Temizle
              </button>
            </div>
            <label className="pg-range">
              <span>Aralık: {interval} ms</span>
              <input
                type="range"
                min={300}
                max={4000}
                step={100}
                value={interval}
                onChange={(event) => setIntervalMs(Number(event.target.value))}
              />
            </label>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Üretilen kod</h2>
            <p className="desc">Seçtiğiniz ayarlarla MiniProfiler kullanımı.</p>
          </div>
        </div>
        <CodeBlock code={code} />
      </section>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="pg-toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function buildCode(settings: ProfilerSettings) {
  const props: string[] = [];
  const defaults = DEFAULT_PROFILER_SETTINGS;

  if (!settings.enabled) props.push("enabled={false}");
  if (settings.defaultCorner !== "bottom-right") props.push(`defaultCorner="${settings.defaultCorner}"`);
  if (settings.defaultSize !== "md") props.push(`defaultSize="${settings.defaultSize}"`);
  if (settings.hideBelowWidth !== defaults.hideBelowWidth) props.push(`hideBelowWidth={${settings.hideBelowWidth}}`);
  if (!settings.useMonaco) props.push("useMonaco={false}");
  if (settings.defaultClearOnNavigate) props.push("defaultClearOnNavigate");
  if (settings.showGroups) props.push("requestGroups={requestGroups}");
  props.push(settings.themeMode === "page" ? "theme={pageTheme}" : 'defaultTheme="system"');
  if (settings.defaultFont !== "mono") props.push(`defaultFont="${settings.defaultFont}"`);
  props.push(settings.localeMode === "user" ? 'defaultLocale="tr"' : `locale="${settings.localeMode}"`);

  const groups = settings.showGroups
    ? `const requestGroups: RequestGroup[] = [
  {
    id: "heartbeat",
    label: { tr: "Heartbeat isteklerini göster", en: "Show heartbeat requests" },
    match: "/presence/heartbeat",
    defaultVisible: false,
  },
  { id: "graphql", label: { tr: "GraphQL isteklerini göster", en: "Show GraphQL requests" }, match: /\\/graphql$/ },
];

`
    : "";

  const propText = props.length === 0 ? "" : props.length === 1 ? ` ${props[0]}` : `\n  ${props.join("\n  ")}\n`;

  return `import { MiniProfiler${settings.showGroups ? ", type RequestGroup" : ""} } from "modern-miniprofiler-pro";
import "modern-miniprofiler-pro/styles.css";

${groups}<MiniProfiler${propText}/>`;
}
