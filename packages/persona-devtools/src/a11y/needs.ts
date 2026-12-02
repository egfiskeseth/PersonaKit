/**
 * Accessibility needs a persona can have. Plain data, no DOM: the server validates them and the
 * widget's editor builds its fields from `NEED_FIELDS`. `./dom.ts` applies them to the page.
 *
 * They are simulations for finding problems quickly. They don't replace testing with a real
 * screen reader, real system settings or real users.
 */

export const VISION = ["none", "grayscale", "protanopia", "deuteranopia", "tritanopia", "blurred"] as const;
export type Vision = (typeof VISION)[number];
export const TEXT_SIZES = ["100", "150", "200"] as const;
export const ZOOMS = ["100", "200", "400"] as const;

export interface AccessibilityNeeds {
  /** Colour vision or blur, as a filter on the whole page. */
  vision: Vision;
  /** The browser's default text size, in percent. Only rem/em-based text follows it, as for real users. */
  textSize: (typeof TEXT_SIZES)[number];
  /** WCAG 1.4.12 text spacing: line height 1.5, letters 0.12em, words 0.16em, paragraphs 2em. */
  textSpacing: boolean;
  /** Mouse off: pointer presses and mouse clicks are blocked; Enter and Space still work. */
  keyboardOnly: boolean;
  /** Outlines click targets smaller than 24 × 24 px (WCAG 2.5.8). */
  targetSize: boolean;
  /** A simulated screen reader: reads focus and live regions aloud and lists them in a panel. */
  screenReader: boolean;
  /** Browser zoom, in percent, emulated: the page lays out at 1/zoom of the window and scales up. */
  zoom: (typeof ZOOMS)[number];
  /** Emulates prefers-reduced-motion: reduce for the page's stylesheets. */
  reducedMotion: boolean;
}

export const NO_NEEDS: AccessibilityNeeds = {
  vision: "none",
  textSize: "100",
  textSpacing: false,
  keyboardOnly: false,
  targetSize: false,
  screenReader: false,
  zoom: "100",
  reducedMotion: false,
};

/** The fields the widget's editor shows, in order. */
export const NEED_FIELDS: (
  | { key: keyof AccessibilityNeeds; label: string; hint?: string; type: "select"; options: readonly string[]; optionLabels: Record<string, string> }
  | { key: keyof AccessibilityNeeds; label: string; hint?: string; type: "boolean" }
)[] = [
  {
    key: "vision",
    label: "Vision",
    type: "select",
    options: VISION,
    optionLabels: {
      none: "Typical",
      grayscale: "No colours (achromatopsia)",
      protanopia: "Red-blind (protanopia)",
      deuteranopia: "Green-blind (deuteranopia)",
      tritanopia: "Blue-yellow-blind (tritanopia)",
      blurred: "Blurred, low contrast (cataract)",
    },
  },
  { key: "textSize", label: "Text size", type: "select", options: TEXT_SIZES, optionLabels: { 100: "100 %", 150: "150 %", 200: "200 %" } },
  { key: "zoom", label: "Zoom", type: "select", options: ZOOMS, optionLabels: { 100: "100 %", 200: "200 %", 400: "400 % (reflow)" } },
  { key: "keyboardOnly", label: "Keyboard only", hint: "The mouse is turned off", type: "boolean" },
  { key: "screenReader", label: "Screen reader", hint: "Reads focus aloud and lists it", type: "boolean" },
  { key: "textSpacing", label: "Wider text spacing", hint: "WCAG 1.4.12", type: "boolean" },
  { key: "reducedMotion", label: "Reduced motion", hint: "Animations off", type: "boolean" },
  { key: "targetSize", label: "Show small click targets", hint: "Under 24 × 24 px", type: "boolean" },
];

const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(String(value) as T) ? (String(value) as T) : fallback;
const flag = (value: unknown) => value === true || value === "true";

/** Every need, with "no need" for anything missing or unknown. */
export function parseNeeds(input: unknown): AccessibilityNeeds {
  const fields = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  return {
    vision: oneOf(VISION, fields.vision, NO_NEEDS.vision),
    textSize: oneOf(TEXT_SIZES, fields.textSize, NO_NEEDS.textSize),
    textSpacing: flag(fields.textSpacing),
    keyboardOnly: flag(fields.keyboardOnly),
    targetSize: flag(fields.targetSize),
    screenReader: flag(fields.screenReader),
    zoom: oneOf(ZOOMS, fields.zoom, NO_NEEDS.zoom),
    reducedMotion: flag(fields.reducedMotion),
  };
}

/** Only the needs that differ from "no need", for storing in personas.json. */
export function compactNeeds(needs: AccessibilityNeeds): Partial<AccessibilityNeeds> {
  const out: Partial<AccessibilityNeeds> = {};
  for (const key of Object.keys(NO_NEEDS) as (keyof AccessibilityNeeds)[]) {
    if (needs[key] !== NO_NEEDS[key]) (out as Record<string, unknown>)[key] = needs[key];
  }
  return out;
}

/** Short labels for what is switched on. */
export function describeNeeds(needs: AccessibilityNeeds): string[] {
  const out: string[] = [];
  const vision = NEED_FIELDS[0];
  if (needs.vision !== "none" && vision?.type === "select") out.push(vision.optionLabels[needs.vision] ?? needs.vision);
  if (needs.textSize !== "100") out.push(`Text ${needs.textSize} %`);
  if (needs.zoom !== "100") out.push(`Zoom ${needs.zoom} %`);
  if (needs.textSpacing) out.push("Text spacing");
  if (needs.keyboardOnly) out.push("Keyboard only");
  if (needs.targetSize) out.push("Small targets");
  if (needs.screenReader) out.push("Screen reader (simulated)");
  if (needs.reducedMotion) out.push("Reduced motion");
  return out;
}
