/**
 * Tenant accent colours. A school picks any hex colour; we derive the shades the UI uses so every
 * pairing still meets WCAG AA: the accent as text/icons on the surface (4.5:1) and text on an
 * accent fill (4.5:1). Pure functions, no DOM: tested by lib/theme.test.ts.
 */

type Rgb = [number, number, number];

/** --bg-surface and --bg-muted from app/globals.css (lib/theme.test.ts fails if they drift apart). */
export const SURFACE = { light: "#ffffff", dark: "#191816" } as const;
/** Darkest/lightest panel the accent sits on (bg-muted); its soft tint over this is the worst case. */
export const PANEL = { light: "#f2f1ed", dark: "#201f1d" } as const;
const SOFT_ALPHA = { light: 0.1, dark: 0.14 } as const;
const AA = 4.5;

const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb: Rgb) => "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Mix `hex` toward `target` by `t` (0..1) in sRGB. */
const mix = (hex: string, target: string, t: number) => {
  const a = toRgb(hex);
  const b = toRgb(target);
  return toHex(a.map((c, i) => c + (b[i]! - c) * t) as Rgb);
};

/** Darken (light mode) or lighten (dark mode) the colour until it reads as text on every surface,
 *  including its own soft tint over the muted panel (badges, active nav items). */
function readableOn(hex: string, mode: "light" | "dark"): string {
  const toward = mode === "light" ? "#000000" : "#ffffff";
  for (let t = 0; t <= 1; t += 0.02) {
    const c = mix(hex, toward, t);
    const worst = Math.min(contrast(c, SURFACE[mode]), contrast(c, PANEL[mode]), contrast(c, mix(PANEL[mode], c, SOFT_ALPHA[mode])));
    if (worst >= AA) return c;
  }
  return toward;
}

export type AccentVars = { primary: string; hover: string; soft: string; on: string };

export function accentVars(hex: string, mode: "light" | "dark"): AccentVars {
  const primary = readableOn(hex.toLowerCase(), mode);
  // White or near-black text on the fill, whichever reads better: one of them always clears 4.5:1.
  const on = contrast("#ffffff", primary) >= contrast("#0a0a0a", primary) ? "#ffffff" : "#0a0a0a";
  const [r, g, b] = toRgb(primary);
  return {
    primary,
    hover: mix(primary, mode === "light" ? "#000000" : "#ffffff", 0.15),
    soft: `rgba(${r}, ${g}, ${b}, ${SOFT_ALPHA[mode]})`,
    on,
  };
}

export const isHexColor = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

/** CSS that overrides the default accent for one school, in both themes. */
export function accentCss(hex: string): string {
  const block = (sel: string, v: AccentVars) =>
    `${sel}{--primary:${v.primary};--primary-hover:${v.hover};--primary-soft:${v.soft};--on-primary:${v.on};--chart-1:${v.primary};--ring:${v.primary}}`;
  return block("html:root", accentVars(hex, "light")) + block("html.dark", accentVars(hex, "dark"));
}

/** Preset swatches offered in branding settings (all pass AA after derivation, like any colour). */
export const ACCENT_PRESETS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#c2410c", "#15803d", "#0369a1", "#334155"];
