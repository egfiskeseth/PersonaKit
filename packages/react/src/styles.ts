/**
 * The palette keeps its own dark graphite look in every theme, so it never passes for the
 * app's UI. Everything is prefixed `pk-` and set explicitly, so the host's CSS leaks in as
 * little as possible.
 */
export const css = `
.pk-root, .pk-root * { box-sizing: border-box; }
.pk-root {
  --pk-bg: #1c1d21; --pk-raised: #26282d; --pk-line: #363940; --pk-text: #ecedef;
  --pk-muted: #9a9ea8; --pk-accent: #8ab4ff; --pk-danger: #ff8a80; --pk-focus: #8ab4ff;
  font: 14px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--pk-text); letter-spacing: 0; text-align: left;
}
.pk-tab {
  position: fixed; z-index: 2147483000; inset-inline-end: 0; top: 50%; transform: translateY(-50%);
  display: grid; place-items: center; width: 34px; height: 44px; padding: 0 0 0 4px;
  border: 1px solid var(--pk-line); border-inline-end: 0; border-radius: 10px 0 0 10px;
  background: var(--pk-bg); cursor: pointer; box-shadow: 0 2px 10px rgb(0 0 0 / .25);
}
.pk-tab:focus-visible, .pk-root button:focus-visible, .pk-root input:focus-visible,
.pk-root select:focus-visible, .pk-root textarea:focus-visible { outline: 2px solid var(--pk-focus); outline-offset: 2px; }
.pk-backdrop {
  position: fixed; z-index: 2147483001; inset: 0; background: rgb(0 0 0 / .45);
  display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px 16px;
}
.pk-dialog {
  width: min(600px, 100%); max-height: 72vh; display: flex; flex-direction: column;
  background: var(--pk-bg); border: 1px solid var(--pk-line); border-radius: 14px;
  box-shadow: 0 24px 60px rgb(0 0 0 / .5); overflow: hidden;
}
.pk-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--pk-line); }
.pk-search {
  flex: 1; min-width: 0; height: 36px; padding: 0 6px; border: 0; background: transparent;
  color: var(--pk-text); font: inherit; font-size: 16px;
}
.pk-search::placeholder { color: var(--pk-muted); }
.pk-root .pk-search:focus-visible { outline: none; }
.pk-title { flex: 1; font-weight: 600; font-size: 15px; }
.pk-body { overflow-y: auto; padding: 6px; }
.pk-section { padding: 10px 10px 4px; color: var(--pk-muted); font-size: 12px; font-weight: 600; }
.pk-item {
  display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 6px 10px;
  border: 0; border-radius: 9px; background: transparent; color: inherit; font: inherit;
  text-align: start; cursor: pointer;
}
.pk-item[aria-selected="true"], .pk-item:hover { background: var(--pk-raised); }
.pk-item[aria-disabled="true"] { cursor: default; }
.pk-item[aria-disabled="true"] .pk-item-title { color: var(--pk-muted); }
.pk-item-text { flex: 1; min-width: 0; }
.pk-item-title { display: block; overflow-wrap: anywhere; }
.pk-item-sub { display: block; color: var(--pk-muted); font-size: 12.5px; overflow-wrap: anywhere; }
.pk-item-meta { color: var(--pk-muted); font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.pk-current { color: var(--pk-accent); font-size: 12px; }
.pk-warn { color: var(--pk-danger); }
.pk-empty, .pk-note { padding: 14px 10px; color: var(--pk-muted); }
.pk-error { margin: 8px; padding: 10px 12px; border-radius: 9px; background: rgb(255 138 128 / .12); color: var(--pk-danger); }
.pk-foot {
  display: flex; flex-wrap: wrap; gap: 4px 14px; padding: 8px 14px; border-top: 1px solid var(--pk-line);
  color: var(--pk-muted); font-size: 12px;
}
.pk-kbd { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--pk-text); }
.pk-avatar {
  flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%;
  font-size: 12px; font-weight: 700; color: #111; overflow: hidden;
}
.pk-avatar img { width: 100%; height: 100%; object-fit: cover; }
.pk-avatar-emoji { background: var(--pk-raised); font-size: 16px; }
.pk-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px;
  padding: 0 12px; border: 1px solid var(--pk-line); border-radius: 8px; background: var(--pk-raised);
  color: var(--pk-text); font: inherit; cursor: pointer;
}
.pk-button:disabled { opacity: .5; cursor: default; }
.pk-button-primary { background: var(--pk-accent); border-color: var(--pk-accent); color: #10131a; font-weight: 600; }
.pk-button-danger { color: var(--pk-danger); }
.pk-button-ghost { border-color: transparent; background: transparent; }
.pk-form { display: grid; gap: 14px; padding: 12px 12px 4px; }
.pk-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.pk-field { display: grid; gap: 5px; align-content: start; }
.pk-field > span { color: var(--pk-muted); font-size: 12.5px; }
.pk-field input, .pk-field select, .pk-field textarea {
  width: 100%; min-height: 36px; padding: 7px 10px; border: 1px solid var(--pk-line); border-radius: 8px;
  background: #15161a; color: var(--pk-text); font: inherit;
}
.pk-field textarea { resize: vertical; min-height: 60px; }
.pk-check { display: flex; align-items: center; gap: 8px; min-height: 36px; }
.pk-check input { width: 18px; height: 18px; }
.pk-fieldset { display: grid; gap: 12px; margin: 0; padding: 12px; border: 1px solid var(--pk-line); border-radius: 10px; }
.pk-fieldset legend { padding: 0 6px; color: var(--pk-muted); font-size: 12.5px; }
.pk-hint { color: var(--pk-muted); font-size: 12px; }
.pk-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; padding: 12px; border-top: 1px solid var(--pk-line); }
.pk-actions-start { margin-inline-end: auto; }
.pk-toast {
  position: fixed; z-index: 2147483002; inset-inline: 16px; bottom: 16px; margin-inline: auto; width: fit-content;
  max-width: calc(100% - 32px); padding: 10px 14px; border-radius: 10px; background: var(--pk-bg);
  border: 1px solid var(--pk-line); color: var(--pk-text); box-shadow: 0 8px 24px rgb(0 0 0 / .35);
}
@media (max-width: 640px) {
  .pk-backdrop { padding: 0; }
  .pk-dialog { width: 100%; height: 100%; max-height: none; border-radius: 0; border: 0; }
  .pk-row { grid-template-columns: 1fr; }
}
`;

let injected = false;

export function injectStyles() {
  if (injected || typeof document === "undefined") return;
  if (document.getElementById("persona-kit-styles")) {
    injected = true;
    return;
  }
  const style = document.createElement("style");
  style.id = "persona-kit-styles";
  style.textContent = css;
  document.head.append(style);
  injected = true;
}
