import { describe, expect, it } from "vitest";
// @ts-expect-error - build betigi, tip tanimi yok
import { scopeCss } from "../scripts/scope-css.mjs";

describe("scopeCss", () => {
  const css = `
@layer theme, base, utilities;
@layer theme { :root, :host { --color-red-500: red; } }
@layer base {
  *, ::before { box-sizing: border-box; }
  html, :host { line-height: 1.5; }
  body { line-height: inherit; }
  button { font: inherit; }
}
@layer utilities {
  .p-2 { padding: 0.5rem; }
  .hover\\:bg-red-500:hover { background: var(--color-red-500); }
  .animate-pulse { animation: var(--animate-pulse); }
}
:root { --animate-pulse: pulse 2s infinite; }
@keyframes pulse { 50% { opacity: 0.5; } }
`;
  const output: string = scopeCss(css);

  it("@layer bloklarini acar", () => {
    expect(output).not.toContain("@layer");
  });

  it("tema degiskenlerini .mpp-root'a tasir", () => {
    expect(output).toMatch(/^\s*\.mpp-root \{\s*--color-red-500/m);
  });

  it("preflight'i sifir ozgullukle kapsar ve body kuralini atar", () => {
    expect(output).toContain(":where(.mpp-root), :where(.mpp-root) *, :where(.mpp-root)::before, :where(.mpp-root) ::before");
    expect(output).toContain(":where(.mpp-root) button");
    expect(output).not.toContain("body");
  });

  it("utility'leri .mpp-root ile kapsar", () => {
    expect(output).toContain(".mpp-root .p-2");
    expect(output).toContain(".mpp-root .hover\\:bg-red-500:hover");
  });

  it("keyframe adlarini onekler", () => {
    expect(output).toContain("@keyframes mpp-pulse");
    expect(output).toContain("--animate-pulse: mpp-pulse 2s infinite");
    expect(output).toMatch(/50%\s*\{/);
  });
});
