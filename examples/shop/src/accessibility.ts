/**
 * Accessibility needs as a layer on any persona: "Amanda at 200 % text", "Knut with a screen
 * reader". The page applies or emulates everything it can. Zoom and reduced motion are emulated
 * here until the Chrome extension says it applies them for real; forced colours need the
 * extension. See docs/extension-accessibility.md.
 *
 * Plain DOM, no React, so it can move into the extension's content script unchanged.
 *
 * These are simulations for finding problems. They don't replace testing with a real screen
 * reader, real settings or real users.
 */

export const VISION = ["none", "grayscale", "protanopia", "deuteranopia", "tritanopia", "blurred"] as const;
export type Vision = (typeof VISION)[number];
export const TEXT_SIZES = ["100", "150", "200"] as const;
export const ZOOMS = ["100", "200", "400"] as const;

export interface Accessibility {
  /** Colour vision or blur, as a filter on the whole page. */
  vision: Vision;
  /** The browser's default text size, in percent: the root font size, as a low-vision user sets it. */
  textSize: (typeof TEXT_SIZES)[number];
  /** WCAG 1.4.12 text spacing: line height 1.5, letters 0.12em, words 0.16em, paragraphs 2em. */
  textSpacing: boolean;
  /** Mouse off: clicks and pointer presses are blocked, the pointer is hidden. */
  keyboardOnly: boolean;
  /** Outlines click targets smaller than 24 × 24 px (WCAG 2.5.8). */
  targetSize: boolean;
  /** A simulated screen reader: announces focus and live regions, aloud and in a log. */
  screenReader: boolean;
  /** Browser zoom, in percent. Emulated here; real zoom when the extension applies it. */
  zoom: (typeof ZOOMS)[number];
  /** prefers-reduced-motion: reduce. Emulated here; through Chrome's emulation when the extension applies it. */
  reducedMotion: boolean;
  /** forced-colors: active, as Windows high contrast. Extension only, through Chrome's emulation. */
  forcedColors: boolean;
}

export const NO_ACCESSIBILITY_NEEDS: Accessibility = {
  vision: "none",
  textSize: "100",
  textSpacing: false,
  keyboardOnly: false,
  targetSize: false,
  screenReader: false,
  zoom: "100",
  reducedMotion: false,
  forcedColors: false,
};

/** Needs the extension can apply for real. The page emulates them until it says it does. */
export const EXTENSION_NEEDS = ["zoom", "reducedMotion", "forcedColors"] as const;
type ExtensionNeed = (typeof EXTENSION_NEEDS)[number];
let extensionApplies = new Set<ExtensionNeed>();
let lastApplied: Accessibility | null = null;

/** The extension says which needs it applies itself, so the page stops emulating them. */
export function setExtensionApplies(needs: unknown): void {
  extensionApplies = new Set(Array.isArray(needs) ? needs.filter((n): n is ExtensionNeed => EXTENSION_NEEDS.includes(n)) : []);
  if (lastApplied) applyAccessibility(lastApplied);
}

const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(String(value) as T) ? (String(value) as T) : fallback;
const flag = (value: unknown) => value === true || value === "true";

/** Reads needs from persona params or an `accessibility` object. Unknown values mean "no need". */
export function parseAccessibility(fields: Record<string, unknown>): Accessibility {
  const d = NO_ACCESSIBILITY_NEEDS;
  return {
    vision: oneOf(VISION, fields.vision, d.vision),
    textSize: oneOf(TEXT_SIZES, fields.textSize, d.textSize),
    textSpacing: flag(fields.textSpacing),
    keyboardOnly: flag(fields.keyboardOnly),
    targetSize: flag(fields.targetSize),
    screenReader: flag(fields.screenReader),
    zoom: oneOf(ZOOMS, fields.zoom, d.zoom),
    reducedMotion: flag(fields.reducedMotion),
    forcedColors: flag(fields.forcedColors),
  };
}

/** How a need is being met: by the page, emulated by the page, by the extension, or not at all. */
export type NeedMode = "page" | "emulated" | "extension" | "missing";

/** Short Norwegian labels for what is switched on, for the indicator. */
export function describeNeeds(a: Accessibility): { label: string; mode: NeedMode }[] {
  const out: { label: string; mode: NeedMode }[] = [];
  const vision: Record<Vision, string> = {
    none: "",
    grayscale: "Utan fargar",
    protanopia: "Raudblind (protanopi)",
    deuteranopia: "Grønblind (deuteranopi)",
    tritanopia: "Blå-gul-blind (tritanopi)",
    blurred: "Uklart syn",
  };
  const viaExtension = (need: ExtensionNeed, fallback: NeedMode): NeedMode => (extensionApplies.has(need) ? "extension" : fallback);
  if (a.vision !== "none") out.push({ label: vision[a.vision], mode: "page" });
  if (a.textSize !== "100") out.push({ label: `Tekst ${a.textSize} %`, mode: "page" });
  if (a.textSpacing) out.push({ label: "Tekstavstand", mode: "page" });
  if (a.keyboardOnly) out.push({ label: "Berre tastatur", mode: "page" });
  if (a.targetSize) out.push({ label: "Små klikkmål", mode: "page" });
  if (a.screenReader) out.push({ label: "Skjermlesar (simulert)", mode: "page" });
  if (a.zoom !== "100") out.push({ label: `Zoom ${a.zoom} %`, mode: viaExtension("zoom", "emulated") });
  if (a.reducedMotion) out.push({ label: "Redusert rørsle", mode: viaExtension("reducedMotion", "emulated") });
  if (a.forcedColors) out.push({ label: "Høg kontrast", mode: viaExtension("forcedColors", "missing") });
  return out;
}

// --- Applying it to the page ------------------------------------------------------------

/** Everything the layer adds to the page carries this attribute, and is left out of its effects. */
const OWN = "data-pk-a11y";
let cleanups: (() => void)[] = [];

/** Colour vision deficiency matrices (Machado, Oliveira & Fernandes 2009, severity 1), in linear RGB. */
const MATRICES: Partial<Record<Vision, string>> = {
  protanopia: "0.152 1.053 -0.205 0 0  0.115 0.786 0.099 0 0  -0.004 -0.048 1.052 0 0  0 0 0 1 0",
  deuteranopia: "0.367 0.861 -0.228 0 0  0.280 0.673 0.047 0 0  -0.012 0.043 0.969 0 0  0 0 0 1 0",
  tritanopia: "1.256 -0.077 -0.179 0 0  -0.078 0.931 0.148 0 0  0.005 0.691 0.304 0 0  0 0 0 1 0",
};

function addStyle(css: string) {
  const style = document.createElement("style");
  style.setAttribute(OWN, "");
  style.textContent = css;
  document.head.appendChild(style);
  cleanups.push(() => style.remove());
}

function listen<K extends keyof DocumentEventMap>(type: K, handler: (event: DocumentEventMap[K]) => void) {
  document.addEventListener(type, handler, true);
  cleanups.push(() => document.removeEventListener(type, handler, true));
}

/** Removes whatever the previous persona switched on, then applies these needs. */
export function applyAccessibility(a: Accessibility): void {
  for (const cleanup of cleanups.splice(0)) cleanup();
  lastApplied = a;
  const root = document.documentElement;
  root.dataset.a11y = describeNeeds(a).map((n) => n.label).join(", ");

  if (a.vision !== "none") applyVision(a.vision);
  // The browser's default text size sets the root font size; only rem/em-based styles follow it.
  if (a.textSize !== "100") addStyle(`html { font-size: ${a.textSize}% !important; }`);
  if (a.textSpacing) {
    addStyle(`
      body *:not([${OWN}], [${OWN}] *) { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
      body p:not([${OWN}] *) { margin-bottom: 2em !important; }`);
  }
  if (a.keyboardOnly) applyKeyboardOnly();
  if (a.targetSize) applyTargetSizeOverlay();
  if (a.screenReader) applyScreenReader();

  const zoom = extensionApplies.has("zoom") ? 1 : Number(a.zoom) / 100;
  const reducedMotion = a.reducedMotion && !extensionApplies.has("reducedMotion");
  if (zoom > 1) applyZoom(zoom);
  if (zoom > 1 || reducedMotion) emulateMedia(zoom, reducedMotion);
  showIndicator(a, zoom);
}

/**
 * Emulated browser zoom. `zoom` on the root makes Chrome lay the page out at 1/zoom of the window
 * and scale it up, as real zoom does; the shop's own overlays are scaled back to normal size.
 */
function applyZoom(zoom: number) {
  addStyle(`html { zoom: ${zoom}; } [${OWN}] { zoom: ${1 / zoom}; }`);
}

/**
 * Media queries still see the real window and the real system settings, so the page's own
 * `@media` rules that *would* match are copied into a stylesheet: width queries against the
 * zoomed width, and prefers-reduced-motion. Rules that match now but wouldn't under emulation
 * (a min-width query, say) can't be switched off this way; the shop only uses max-width.
 */
function emulateMedia(zoom: number, reducedMotion: boolean) {
  const style = document.createElement("style");
  style.setAttribute(OWN, "");
  document.head.appendChild(style);
  const width = () => window.innerWidth / zoom;

  const featureMatches = (feature: string): boolean => {
    const f = feature.trim().toLowerCase();
    if (/^(only\s+)?(screen|all)$/.test(f) || f === "") return true;
    const size = /^\((max|min)-width:\s*([\d.]+)(px|em|rem)\)$/.exec(f);
    if (size) {
      const px = Number(size[2]) * (size[3] === "px" ? 1 : 16);
      return size[1] === "max" ? width() <= px : width() >= px;
    }
    if (/^\(prefers-reduced-motion:\s*reduce\)$/.test(f)) return reducedMotion || matchMedia(f).matches;
    return matchMedia(f).matches;
  };
  const queryMatches = (mediaText: string) =>
    mediaText.split(",").some((query) => query.split(/\s+and\s+/i).every(featureMatches));

  const render = () => {
    const css: string[] = [];
    const collect = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSMediaRule && !matchMedia(rule.media.mediaText).matches && queryMatches(rule.media.mediaText)) {
          for (const inner of rule.cssRules) css.push(inner.cssText);
        }
      }
    };
    for (const sheet of document.styleSheets) {
      if ((sheet.ownerNode as Element | null)?.hasAttribute?.(OWN)) continue;
      try {
        collect(sheet.cssRules);
      } catch {
        // A stylesheet from another origin (web fonts): its rules can't be read.
      }
    }
    style.textContent = css.join("\n");
  };
  render();
  addEventListener("resize", render);
  cleanups.push(() => {
    removeEventListener("resize", render);
    style.remove();
  });
}

function applyVision(vision: Vision) {
  if (vision === "grayscale") return addStyle("html { filter: grayscale(1); }");
  if (vision === "blurred") return addStyle("html { filter: blur(1.6px) contrast(0.7); }");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute(OWN, "");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("style", "position:absolute;width:0;height:0");
  svg.innerHTML = `<filter id="pk-a11y-vision" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${MATRICES[vision]}"/></filter>`;
  document.body.appendChild(svg);
  cleanups.push(() => svg.remove());
  // A filter on the root element keeps position: fixed working, unlike on any other element.
  addStyle("html { filter: url(#pk-a11y-vision); }");
}

function applyKeyboardOnly() {
  addStyle(`html, html * { cursor: none !important; }`);
  // Mouse clicks have detail ≥ 1; clicks from Enter or Space on a button have detail 0.
  const block = (event: Event) => {
    if ((event.target as Element | null)?.closest?.(`[${OWN}]`)) return;
    if (event instanceof MouseEvent && event.type === "click" && event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  };
  for (const type of ["pointerdown", "mousedown", "click", "dblclick", "contextmenu"] as const) listen(type, block);
}

const INTERACTIVE = "a[href], button, input, select, textarea, summary, [role=button], [role=link], [tabindex]:not([tabindex='-1'])";

function applyTargetSizeOverlay() {
  const layer = document.createElement("div");
  layer.setAttribute(OWN, "");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483646";
  document.body.appendChild(layer);
  let frame = 0;
  const draw = () => {
    frame = 0;
    const boxes: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(INTERACTIVE)) {
      if (el.closest(`[${OWN}]`)) continue;
      const style = getComputedStyle(el);
      // Links inside running text are exempt from 2.5.8.
      if (style.display === "inline" || style.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      if (r.width >= 24 && r.height >= 24) continue;
      boxes.push(
        `<div style="position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;outline:2px solid #d0021b;background:rgb(208 2 27 / .15)"></div>` +
          `<div style="position:absolute;left:${r.left}px;top:${r.bottom + 2}px;font:600 10px/1.2 system-ui;color:#fff;background:#d0021b;padding:1px 4px;border-radius:3px;white-space:nowrap">${Math.round(r.width)}×${Math.round(r.height)}</div>`,
      );
    }
    layer.innerHTML = boxes.join("");
  };
  const schedule = () => (frame ||= requestAnimationFrame(draw));
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { subtree: true, childList: true, attributes: true });
  addEventListener("scroll", schedule, true);
  addEventListener("resize", schedule);
  schedule();
  cleanups.push(() => {
    observer.disconnect();
    removeEventListener("scroll", schedule, true);
    removeEventListener("resize", schedule);
    cancelAnimationFrame(frame);
    layer.remove();
  });
}

// --- Simulated screen reader ------------------------------------------------------------

const ROLE_NAMES: Record<string, string> = {
  link: "lenke",
  button: "knapp",
  textbox: "tekstfelt",
  searchbox: "søkefelt",
  checkbox: "avkryssingsboks",
  radio: "alternativknapp",
  combobox: "nedtrekksliste",
  spinbutton: "talfelt",
  heading: "overskrift",
  img: "bilete",
  row: "tabellrad",
  status: "status",
};

function roleOf(el: Element): string {
  const explicit = el.getAttribute("role");
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  if (tag === "a" && el.hasAttribute("href")) return "link";
  if (tag === "button" || tag === "summary") return "button";
  if (tag === "select") return "combobox";
  if (tag === "textarea") return "textbox";
  if (tag === "tr") return "row";
  if (/^h[1-6]$/.test(tag)) return "heading";
  if (tag === "input") {
    const type = (el as HTMLInputElement).type;
    if (type === "search") return "searchbox";
    if (type === "checkbox" || type === "radio") return type;
    if (type === "number") return "spinbutton";
    if (type === "submit" || type === "button") return "button";
    return "textbox";
  }
  return "";
}

/** A simplified accessible name: aria-labelledby, aria-label, label, alt, contents, title, placeholder. */
function nameOf(el: Element): string {
  const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) return clean(labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent).join(" "));
  const label = el.getAttribute("aria-label");
  if (label) return clean(label);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
    const fromLabel = el.labels?.[0] ? clean(el.labels[0].textContent) : "";
    if (fromLabel) return fromLabel;
  }
  if (el instanceof HTMLImageElement) return clean(el.alt);
  const text = clean((el as HTMLElement).innerText ?? el.textContent);
  if (text) return text.length > 120 ? `${text.slice(0, 117)}…` : text;
  return clean(el.getAttribute("title") ?? el.getAttribute("placeholder"));
}

function describeElement(el: Element): { text: string; problem: boolean } {
  const role = roleOf(el);
  const name = nameOf(el);
  const parts: string[] = [];
  if (name) parts.push(name);
  if (role === "heading") parts.push(`overskrift nivå ${el.getAttribute("aria-level") ?? el.tagName[1] ?? ""}`);
  else if (role) parts.push(ROLE_NAMES[role] ?? role);
  const pressed = el.getAttribute("aria-pressed");
  if (pressed) parts.push(pressed === "true" ? "trykt" : "ikkje trykt");
  if (el.getAttribute("aria-expanded")) parts.push(el.getAttribute("aria-expanded") === "true" ? "utvida" : "samanslått");
  if ((el as HTMLInputElement).required) parts.push("påkravd");
  if ((el as HTMLInputElement).disabled || el.getAttribute("aria-disabled") === "true") parts.push("utilgjengeleg");
  if (el instanceof HTMLInputElement && el.value && role !== "button") parts.push(el.value);
  if (el.tagName === "TR" && el.hasAttribute("tabindex")) parts.push("(klikkbar rad, men ikkje annonsert som lenke eller knapp)");
  return { text: parts.join(", "), problem: !name || el.tagName === "TR" };
}

function applyScreenReader() {
  const panel = document.createElement("div");
  panel.setAttribute(OWN, "");
  // Hidden from real assistive technology: it is a picture of what one would say.
  panel.setAttribute("aria-hidden", "true");
  panel.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:2147483647;width:min(380px,calc(100vw - 32px));max-height:42vh;display:flex;flex-direction:column;background:#1b1b1b;color:#f3efe4;border-radius:12px;font:13px/1.45 system-ui;box-shadow:0 8px 30px rgb(0 0 0 / .3);overflow:hidden";
  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-bottom:1px solid #333">
      <strong style="font-weight:600">Skjermlesar (simulert)</strong>
      <button type="button" tabindex="-1" style="font:inherit;color:#1b1b1b;background:#ffb700;border:0;border-radius:99px;padding:3px 10px;cursor:pointer">Lyd: på</button>
    </div>
    <ul style="margin:0;padding:8px 14px 10px;list-style:none;overflow:auto;display:flex;flex-direction:column-reverse;gap:4px"></ul>
    <div style="padding:8px 14px;border-top:1px solid #333;color:#a9a49a;font-size:12px">Bruk Tab og Shift+Tab. Test òg med VoiceOver (⌘F5) eller NVDA.</div>`;
  document.body.appendChild(panel);
  const log = panel.querySelector("ul")!;
  const toggle = panel.querySelector("button")!;
  let speaking = "speechSynthesis" in window;
  toggle.textContent = speaking ? "Lyd: på" : "Lyd: ikkje støtta";
  toggle.addEventListener("click", () => {
    speaking = !speaking && "speechSynthesis" in window;
    toggle.textContent = speaking ? "Lyd: på" : "Lyd: av";
    if (!speaking) {
      speechSynthesis.cancel();
      setStatus(null);
    }
  });

  // A status line under the header: why there is no sound, when there isn't.
  const status = document.createElement("div");
  status.style.cssText = "padding:6px 14px;font-size:12px;color:#1b1b1b;background:#ffb700;display:none";
  panel.insertBefore(status, log);
  const setStatus = (text: string | null) => {
    status.textContent = text ?? "";
    status.style.display = text ? "block" : "none";
  };

  // Chrome refuses speech until the user has pressed a key or clicked on the page, and a
  // refused attempt can jam its speech queue, which every tab shares. So nothing is spoken
  // before then: the latest message waits, and is spoken on the first key press or click.
  const activated = () => navigator.userActivation?.hasBeenActive ?? true;
  let waiting: string | null = null;
  let watchdog = 0;
  const voice = () => {
    const voices = speechSynthesis.getVoices();
    return voices.find((v) => /^(nb|no|nn)\b/i.test(v.lang)) ?? voices.find((v) => v.default) ?? null;
  };
  const speak = (text: string) => {
    if (!speaking || !text) return;
    if (!activated()) {
      waiting = text;
      setStatus("Trykk ein tast (til dømes Tab) for å slå på lyden.");
      return;
    }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const v = voice();
    if (v) utterance.voice = v;
    utterance.lang = v?.lang ?? "nb-NO";
    clearTimeout(watchdog);
    watchdog = window.setTimeout(() => {
      setStatus("Talesyntesen i Chrome svarar ikkje. Lukk Chrome heilt (⌘Q) og opne han igjen.");
      speechSynthesis.cancel();
    }, 2500);
    utterance.onstart = () => {
      clearTimeout(watchdog);
      setStatus(null);
    };
    utterance.onerror = (event) => {
      clearTimeout(watchdog);
      if (event.error !== "interrupted" && event.error !== "canceled") setStatus(`Ingen lyd: nettlesaren svarte «${event.error}».`);
    };
    speechSynthesis.speak(utterance);
  };
  const onFirstInput = () => {
    if (waiting && activated()) {
      const text = waiting;
      waiting = null;
      speak(text);
    }
  };
  listen("keydown", onFirstInput);
  listen("pointerdown", onFirstInput);
  cleanups.push(() => clearTimeout(watchdog));

  const say = (text: string, kind: "focus" | "live" | "problem") => {
    const item = document.createElement("li");
    item.textContent = kind === "live" ? `🔔 ${text}` : kind === "problem" ? `⚠️ ${text || "Element utan namn"}` : text;
    if (kind === "problem") item.style.color = "#ffb700";
    log.prepend(item);
    while (log.children.length > 40) log.lastElementChild?.remove();
    speak(text);
  };

  listen("focusin", (event) => {
    const el = event.target as Element;
    if (!el || el.closest(`[${OWN}]`)) return;
    const { text, problem } = describeElement(el);
    say(text, problem ? "problem" : "focus");
  });

  // Live regions: role=status/alert or aria-live. Real screen readers often miss a region that
  // is inserted together with its text; this one doesn't, so treat it as a best case.
  const liveSelector = "[aria-live]:not([aria-live=off]), [role=status], [role=alert]";
  const observer = new MutationObserver((mutations) => {
    const regions = new Set<Element>();
    for (const m of mutations) {
      const node = m.target instanceof Element ? m.target : m.target.parentElement;
      const region = node?.closest(liveSelector);
      if (region && !region.closest(`[${OWN}]`)) regions.add(region);
      for (const added of m.addedNodes) if (added instanceof Element && added.matches(liveSelector)) regions.add(added);
    }
    for (const region of regions) {
      const text = nameOf(region);
      if (text) say(text, "live");
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  say(`${document.title}. Trykk Tab for å byrje.`, "focus");

  cleanups.push(() => {
    observer.disconnect();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    panel.remove();
  });
}

/** A small label in the corner, so a demo audience can see which needs are simulated. */
function showIndicator(a: Accessibility, zoom: number) {
  const needs = describeNeeds(a);
  if (needs.length === 0) return;
  const badge = document.createElement("div");
  badge.setAttribute(OWN, "");
  badge.setAttribute("aria-hidden", "true");
  badge.style.cssText =
    `position:fixed;left:16px;bottom:16px;z-index:2147483647;max-width:calc(${100 * zoom}vw - 32px);display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 12px;background:#1b1b1b;color:#f3efe4;border-radius:12px;font:500 12px/1.3 system-ui;pointer-events:none`;
  const suffix: Record<NeedMode, string> = { page: "", emulated: " · emulert", extension: " · utviding", missing: " · krev utviding" };
  badge.innerHTML =
    `<span style="background:#ffb700;color:#1b1b1b;border-radius:99px;padding:2px 8px">UU</span>` +
    needs
      .map((n) => {
        const border = n.mode === "missing" ? "1px dashed #a9a49a" : "1px solid #555";
        const color = n.mode === "missing" ? "#a9a49a" : "inherit";
        return `<span style="border:${border};color:${color};border-radius:99px;padding:1px 8px">${n.label}${suffix[n.mode]}</span>`;
      })
      .join("");
  document.body.appendChild(badge);
  cleanups.push(() => badge.remove());
}
