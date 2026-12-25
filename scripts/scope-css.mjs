// Tailwind ciktisini .mpp-root altina kapsuller.
// - @layer bloklari acilir: host'un katmansiz CSS'i profiler'i ezemez
// - :root / html / body / :host secicileri .mpp-root olur (tema degiskenleri ve preflight sadece profiler'a uygulanir)
// - Diger tum secicilerin basina ".mpp-root " eklenir
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import postcss from "postcss";

export const SCOPE = ".mpp-root";

const ROOT_SELECTORS = new Set([":root", ":host", "html"]);

/**
 * Bos dizi donerse secici tamamen kaldirilir.
 * weak=true (preflight) ise scope :where() icinde kalir; ozgulluk eklenmez ve
 * Monaco gibi 3. parti stiller ezilmez.
 */
export function scopeSelector(selector, weak = false) {
  const scope = weak ? `:where(${SCOPE})` : SCOPE;
  const trimmed = selector.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith(SCOPE) || trimmed.startsWith(`:where(${SCOPE})`)) return [trimmed];
  // Preflight'in body kurali (line-height: inherit) html kuralini ezmesin
  if (trimmed === "body") return [];
  if (ROOT_SELECTORS.has(trimmed)) return [scope];

  // ":root .x", "html.dark" gibi kok ile baslayan secicilerde kok kismi scope ile degistirilir
  const rootPrefix = trimmed.match(/^(:root|:host|html|body)(?=[\s>+~.:[])/);
  if (rootPrefix) return [`${scope}${trimmed.slice(rootPrefix[0].length)}`];

  // Scope elemaninin kendisi ve tum alt elemanlari
  if (trimmed === "*" || trimmed.startsWith("::")) {
    return [`${scope}${trimmed === "*" ? "" : trimmed}`, `${scope} ${trimmed}`];
  }

  return [`${scope} ${trimmed}`];
}

const getLayerName = (node) => {
  let parent = node.parent;
  while (parent) {
    if (parent.type === "atrule" && parent.name === "layer") return parent.params.trim();
    parent = parent.parent;
  }
  return null;
};

const isInsideKeyframes = (rule) => {
  let parent = rule.parent;
  while (parent) {
    if (parent.type === "atrule" && /keyframes$/i.test(parent.name)) return true;
    parent = parent.parent;
  }
  return false;
};

export function scopeCss(css) {
  const root = postcss.parse(css);

  // Katmanlar acilmadan once secici kapsamlanir; base katmani (preflight) zayif scope alir
  root.walkRules((rule) => {
    if (isInsideKeyframes(rule)) return;
    const weak = getLayerName(rule) === "base";
    const selectors = Array.from(new Set(rule.selectors.flatMap((selector) => scopeSelector(selector, weak))));
    if (selectors.length === 0) {
      rule.remove();
      return;
    }
    rule.selectors = selectors;
  });

  // Keyframe adlari host'takilerle cakismasin
  const keyframeNames = new Set();
  root.walkAtRules(/keyframes$/i, (atRule) => {
    const name = atRule.params.trim();
    if (name.startsWith("mpp-")) return;
    keyframeNames.add(name);
    atRule.params = `mpp-${name}`;
  });
  if (keyframeNames.size > 0) {
    const pattern = new RegExp(`(^|[\\s,])(${Array.from(keyframeNames).join("|")})(?=[\\s,;]|$)`, "g");
    root.walkDecls((decl) => {
      if (decl.prop === "animation" || decl.prop === "animation-name" || decl.prop.startsWith("--animate")) {
        decl.value = decl.value.replace(pattern, "$1mpp-$2");
      }
    });
  }

  // @layer x, y; bildirimlerini kaldir, @layer x { ... } bloklarini ac
  root.walkAtRules("layer", (atRule) => {
    if (!atRule.nodes) {
      atRule.remove();
      return;
    }
    atRule.replaceWith(atRule.nodes);
  });

  return root.toString();
}

const isCli = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());

if (isCli) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error("Kullanim: node scripts/scope-css.mjs <input.css> <output.css>");
    process.exit(1);
  }
  const banner = "/*! modern-miniprofiler-pro | MIT | styles scoped to .mpp-root */\n";
  writeFileSync(output, banner + scopeCss(readFileSync(input, "utf8")));
  unlinkSync(input);
  console.log(`scoped css -> ${output}`);
}
