/** The API speaks integer paisa; people type and read rupees. Convert only at the edges. */

const grouping = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** "Rs 1,50,000", or "Rs 1,50,000.50" when there are paisa (South Asian grouping). Exact: never rounds. */
export const npr = (paisa: number) => `${paisa < 0 ? "-" : ""}Rs ${(paisa % 100 ? grouping : whole).format(Math.abs(paisa) / 100)}`;

/** "Rs 2,74,500" for headline figures: rounded to the rupee. Ledgers and receipts keep npr(). */
export const nprWhole = (paisa: number) => `${paisa < 0 ? "-" : ""}Rs ${whole.format(Math.abs(Math.round(paisa / 100)))}`;

/** "1,500.50" -> 150050; undefined for empty or not a number. Rounds to the nearest paisa. */
export function toPaisa(rupees: string | undefined): number | undefined {
  const clean = rupees?.replace(/,/g, "").trim();
  if (!clean) return undefined;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : undefined;
}
