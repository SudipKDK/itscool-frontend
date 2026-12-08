/**
 * SMS length and parts. Plain Latin text uses the GSM-7 alphabet (160 characters, 153 per part when
 * split); anything else, such as Nepali in Devanagari, needs UCS-2 (70, or 67 per part).
 */
const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;
const EXTENDED = /[\^{}\\[~\]|€]/g; // these count as two characters in GSM-7

export function smsParts(text: string): { encoding: "GSM-7" | "Unicode"; length: number; parts: number; perPart: number } {
  if (GSM.test(text)) {
    const length = text.length + (text.match(EXTENDED)?.length ?? 0);
    const perPart = length <= 160 ? 160 : 153;
    return { encoding: "GSM-7", length, parts: Math.max(1, Math.ceil(length / perPart)), perPart };
  }
  const length = [...text].length;
  const perPart = length <= 70 ? 70 : 67;
  return { encoding: "Unicode", length, parts: Math.max(1, Math.ceil(length / perPart)), perPart };
}

/** Fill {placeholders}; unknown ones are left visible so a mistake shows in the preview. */
export const fillTemplate = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);
