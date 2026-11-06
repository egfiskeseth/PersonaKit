# Accessibility personas: what the Chrome extension does

The shop (`examples/shop`) treats accessibility needs as a layer on any persona. It applies every need a page can apply itself, and emulates zoom and reduced motion until the extension says it applies them for real. Forced colours need the extension. This document is the extension's half.

## The contract

The page announces every change with `window.postMessage({ type: "persona-kit:active", persona })`. The content script listens for it and passes `persona.forExtension` to the service worker:

```ts
persona.accessibility   // all needs, for display: vision, textSize, textSpacing, keyboardOnly,
                        // targetSize, screenReader, zoom, reducedMotion, forcedColors
persona.forExtension = {
  zoomFactor: 4,                                            // 1 when no zoom is needed
  emulatedMedia: [{ name: "prefers-reduced-motion", value: "reduce" },
                  { name: "forced-colors", value: "active" }], // [] when none
}
```

To switch persona, or add needs on top of the current one:

```js
window.postMessage({ type: "persona-kit:set", persona: "amanda", accessibility: { zoom: "400" } }, "*");
window.postMessage({ type: "persona-kit:accessibility", accessibility: { vision: "grayscale" } }, "*");
window.postMessage({ type: "persona-kit:accessibility", accessibility: null }, "*"); // back to the persona's own needs
```

When the extension starts applying zoom or emulated media itself, it tells the page, which stops emulating those needs so they aren't applied twice:

```js
window.postMessage({ type: "persona-kit:extension", applies: ["zoom", "reducedMotion", "forcedColors"] }, "*");
```

The page's "UU" label shows how each need is met: "emulert" by the page, "utviding" by the extension, or "krev utviding" when nothing applies it.

## Applied by the page, nothing to do

| Need | How the page does it |
|---|---|
| `vision` | A filter on `<html>`: greyscale, Machado colour-blindness matrices, or blur with low contrast |
| `textSize` | The root font size, which is what the browser's default font size changes |
| `textSpacing` | The WCAG 1.4.12 text-spacing values |
| `keyboardOnly` | Blocks mouse and pointer presses, hides the pointer. Clicks from Enter or Space still work. |
| `targetSize` | Outlines interactive elements under 24 × 24 px, except links inside running text |
| `screenReader` | A simulated reader: reads focus and live regions aloud (`speechSynthesis`, a Norwegian voice when installed) and lists them in a panel. Flags elements with no name. Chrome allows speech only after a key press or click on the page, so the reader waits for one. It shows in the panel when Chrome refuses or doesn't respond. An extension that switches persona can't give the page that permission. |
| `zoom` (emulated) | CSS `zoom` on `<html>`, so Chrome lays out at 1/zoom of the window and scales up, as real zoom does. Media queries still see the real window, so the page copies its own `@media (max-width: …)` rules that would match at the zoomed width. `min-width` rules that should stop matching can't be turned off this way. |
| `reducedMotion` (emulated) | Copies the page's own `@media (prefers-reduced-motion: reduce)` rules into effect. Scripts that call `matchMedia` still see the real setting. |

`src/accessibility.ts` is plain DOM with no framework, so the extension can inject the same code into any site, not only apps that ship it.

## Applied by the extension

### `zoomFactor`: real browser zoom

```js
await chrome.tabs.setZoomSettings(tabId, { mode: "automatic", scope: "per-tab" });
await chrome.tabs.setZoom(tabId, persona.forExtension.zoomFactor);
```

- Set the scope to `per-tab` first. The default is per-origin, which would also zoom every other tab on localhost.
- Real zoom shrinks the viewport in CSS pixels. 400 % on a 1280 px window lays out at 320 px, which is the WCAG 1.4.10 reflow test. CSS `zoom` can't stand in for it: media queries wouldn't respond.
- No extra permission is needed.

### `emulatedMedia`: reduced motion, forced colours

```js
await chrome.debugger.attach({ tabId }, "1.3");
await chrome.debugger.sendCommand({ tabId }, "Emulation.setEmulatedMedia", {
  features: persona.forExtension.emulatedMedia,
});
```

- This needs the `debugger` permission. Chrome shows a "started debugging this browser" bar while attached, so say so in the extension's UI.
- To undo, send an empty `features` list, then call `chrome.debugger.detach`.
- The page then sees `@media (prefers-reduced-motion: reduce)` and `@media (forced-colors: active)` as if the user had turned them on. That tests whether the app respects them, which an injected stylesheet can't.

### Optional upgrades on the same debugger connection

- **Vision:** `Emulation.setEmulatedVisionDeficiency` with `achromatopsia`, `deuteranopia`, `protanopia`, `tritanopia`, `blurredVision` or `reducedContrast` is Chrome's own (DevTools) emulation. If the extension uses it, send `accessibility: { vision: "none" }` to the page so the filter isn't applied twice.
- **Screen reader:** `Accessibility.getFullAXTree` returns the browser's real accessibility tree, with computed roles and names. Showing it in reading order is more accurate than the page's simulated reader, which uses a simplified name calculation.

### Text size across the browser

`chrome.fontSettings.setDefaultFontSize({ pixelSize: 32 })` is the real "large text" setting. It needs the `fontSettings` permission, and it changes every tab in the profile, so restore it with `clearDefaultFontSize()`. The page's `textSize` already simulates it faithfully for one tab.

## Restoring

When the persona changes, the tab closes or the extension is disabled:

1. Set zoom back to 1.
2. Clear the emulated media, then detach the debugger.
3. Clear the default font size.

A persona without needs must never inherit the previous persona's zoom or emulation, as with discounts.

## What simulation can't tell you

These personas find problems quickly; they don't prove a page is accessible. Test the important flows with VoiceOver (⌘F5 on a Mac) or NVDA on Windows, and with real users where possible. Two needs aren't simulated:

- **Cognitive needs:** plain language, no time limits, a predictable layout.
- **Hearing needs:** captions and transcripts, which only matter once the shop has video or sound.
