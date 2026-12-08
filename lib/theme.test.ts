import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PANEL, SURFACE, accentVars, contrast } from "./theme.ts";

test("any brand colour yields AA text on the surface and AA text on the fill, in both themes", () => {
  const samples = ["#ffff00", "#ffffff", "#000000", "#777777", "#0f766e", "#ff69b4", "#00ffff", "#1d4ed8", "#7f7f00"];
  for (const hex of samples) {
    for (const mode of ["light", "dark"] as const) {
      const v = accentVars(hex, mode);
      assert.ok(contrast(v.primary, SURFACE[mode]) >= 4.5, `${hex} ${mode}: accent on surface`);
      assert.ok(contrast(v.on, v.primary) >= 4.5, `${hex} ${mode}: text on accent`);
    }
  }
});

test("a colour that already passes everywhere is left unchanged", () => {
  assert.equal(accentVars("#1d4ed8", "light").primary, "#1d4ed8");
});

// ─── The tokens in app/globals.css ───────────────────────────────────────────

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const block = (selector: string) => {
  const body = new RegExp(`^${selector.replace(".", "\\.")} \\{([^}]*)\\}`, "m").exec(css)?.[1];
  assert.ok(body, `${selector} block in globals.css`);
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
};
const tokens = { light: block(":root"), dark: block(".dark") } as const;
const hexOf = (rgba: string) => {
  const [r, g, b, a] = /rgba\(([^)]+)\)/.exec(rgba)![1]!.split(",").map(Number);
  return { rgb: [r!, g!, b!], alpha: a! };
};
/** A soft tint as painted over the muted panel (its worst case). */
const tintOver = (panel: string, rgba: string) => {
  const { rgb, alpha } = hexOf(rgba);
  const p = [1, 3, 5].map((i) => parseInt(panel.slice(i, i + 2), 16));
  return "#" + p.map((c, i) => Math.round(c + (rgb[i]! - c) * alpha).toString(16).padStart(2, "0")).join("");
};

for (const mode of ["light", "dark"] as const) {
  const t = tokens[mode];
  const surfaces = [t["bg-canvas"]!, t["bg-surface"]!, t["bg-muted"]!];

  test(`${mode}: theme.ts surfaces match the CSS`, () => {
    assert.equal(SURFACE[mode], t["bg-surface"]);
    assert.equal(PANEL[mode], t["bg-muted"]);
  });

  test(`${mode}: every text role reads at 4.5:1 on every surface`, () => {
    for (const role of ["text-primary", "text-secondary", "text-muted"]) {
      for (const bg of surfaces) assert.ok(contrast(t[role]!, bg) >= 4.5, `${role} ${t[role]} on ${bg}: ${contrast(t[role]!, bg).toFixed(2)}`);
    }
  });

  test(`${mode}: accent and status colours read on every surface and on their own soft tint`, () => {
    for (const name of ["primary", "success", "warning", "danger", "info"]) {
      const fg = t[name]!;
      for (const bg of [...surfaces, tintOver(t["bg-muted"]!, t[`${name}-soft`]!)]) {
        assert.ok(contrast(fg, bg) >= 4.5, `${name} ${fg} on ${bg}: ${contrast(fg, bg).toFixed(2)}`);
      }
    }
    assert.ok(contrast(t["on-primary"]!, t.primary!) >= 4.5, "text on the accent fill");
  });

  test(`${mode}: the default accent is already AA-safe, so an unbranded school looks the same as a derived one`, () => {
    assert.equal(accentVars(t.primary!, mode).primary, t.primary);
  });
}
