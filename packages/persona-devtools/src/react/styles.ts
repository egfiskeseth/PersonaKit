/**
 * The palette keeps its own dark graphite look in every theme, so it never passes for the
 * app's UI. Everything is prefixed `pd-` and set explicitly, so the host's CSS leaks in as
 * little as possible.
 */
export const css = `
.pd-root, .pd-root * { box-sizing: border-box; }
.pd-root {
  --pd-bg: #1c1d21; --pd-raised: #26282d; --pd-line: #363940; --pd-text: #ecedef;
  --pd-muted: #9a9ea8; --pd-accent: #8ab4ff; --pd-danger: #ff8a80; --pd-focus: #8ab4ff;
  font: 14px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--pd-text); letter-spacing: 0; text-align: left;
}
.pd-tab {
  position: fixed; z-index: 2147483000; inset-inline-end: 0; top: 50%; transform: translateY(-50%);
  display: grid; place-items: center; width: 34px; height: 44px; padding: 0 0 0 4px;
  border: 1px solid var(--pd-line); border-inline-end: 0; border-radius: 10px 0 0 10px;
  background: var(--pd-bg); cursor: pointer; box-shadow: 0 2px 10px rgb(0 0 0 / .25);
}
.pd-tab:focus-visible, .pd-root button:focus-visible, .pd-root input:focus-visible,
.pd-root select:focus-visible, .pd-root textarea:focus-visible { outline: 2px solid var(--pd-focus); outline-offset: 2px; }
.pd-backdrop {
  position: fixed; z-index: 2147483001; inset: 0; background: rgb(0 0 0 / .45);
  display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px 16px;
}
.pd-dialog {
  width: min(600px, 100%); max-height: 72vh; display: flex; flex-direction: column;
  background: var(--pd-bg); border: 1px solid var(--pd-line); border-radius: 14px;
  box-shadow: 0 24px 60px rgb(0 0 0 / .5); overflow: hidden;
}
.pd-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--pd-line); }
.pd-search {
  flex: 1; min-width: 0; height: 36px; padding: 0 6px; border: 0; background: transparent;
  color: var(--pd-text); font: inherit; font-size: 16px;
}
.pd-search::placeholder { color: var(--pd-muted); }
.pd-root .pd-search:focus-visible { outline: none; }
.pd-title { flex: 1; font-weight: 600; font-size: 15px; }
.pd-body { overflow-y: auto; padding: 6px; }
.pd-section { padding: 10px 10px 4px; color: var(--pd-muted); font-size: 12px; font-weight: 600; }
.pd-item {
  display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 6px 10px;
  border: 0; border-radius: 9px; background: transparent; color: inherit; font: inherit;
  text-align: start; cursor: pointer;
}
.pd-item[aria-selected="true"], .pd-item:hover { background: var(--pd-raised); }
.pd-item[aria-disabled="true"] { cursor: default; }
.pd-item[aria-disabled="true"] .pd-item-title { color: var(--pd-muted); }
.pd-item-text { flex: 1; min-width: 0; }
.pd-item-title { display: block; overflow-wrap: anywhere; }
.pd-item-sub { display: block; color: var(--pd-muted); font-size: 12.5px; overflow-wrap: anywhere; }
.pd-item-meta { color: var(--pd-muted); font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.pd-current { color: var(--pd-accent); font-size: 12px; }
.pd-warn { color: var(--pd-danger); }
.pd-empty, .pd-note { padding: 14px 10px; color: var(--pd-muted); }
.pd-error { margin: 8px; padding: 10px 12px; border-radius: 9px; background: rgb(255 138 128 / .12); color: var(--pd-danger); }
.pd-foot {
  display: flex; flex-wrap: wrap; gap: 4px 14px; padding: 8px 14px; border-top: 1px solid var(--pd-line);
  color: var(--pd-muted); font-size: 12px;
}
.pd-kbd { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--pd-text); }
.pd-avatar {
  flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%;
  font-size: 12px; font-weight: 700; color: #111; overflow: hidden;
}
.pd-avatar img { width: 100%; height: 100%; object-fit: cover; }
.pd-avatar-emoji { background: var(--pd-raised); font-size: 16px; }
.pd-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px;
  padding: 0 12px; border: 1px solid var(--pd-line); border-radius: 8px; background: var(--pd-raised);
  color: var(--pd-text); font: inherit; cursor: pointer;
}
.pd-button:disabled { opacity: .5; cursor: default; }
.pd-button-primary { background: var(--pd-accent); border-color: var(--pd-accent); color: #10131a; font-weight: 600; }
.pd-button-danger { color: var(--pd-danger); }
.pd-button-ghost { border-color: transparent; background: transparent; }
.pd-form { display: grid; gap: 14px; padding: 12px 12px 4px; }
.pd-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.pd-field { display: grid; gap: 5px; align-content: start; }
.pd-field > span { color: var(--pd-muted); font-size: 12.5px; }
.pd-field input, .pd-field select, .pd-field textarea {
  width: 100%; min-height: 36px; padding: 7px 10px; border: 1px solid var(--pd-line); border-radius: 8px;
  background: #15161a; color: var(--pd-text); font: inherit;
}
.pd-field textarea { resize: vertical; min-height: 60px; }
.pd-check { display: flex; align-items: center; gap: 8px; min-height: 36px; }
.pd-check input { width: 18px; height: 18px; }
.pd-fieldset { display: grid; gap: 12px; margin: 0; padding: 12px; border: 1px solid var(--pd-line); border-radius: 10px; }
.pd-fieldset legend { padding: 0 6px; color: var(--pd-muted); font-size: 12.5px; }
.pd-hint { color: var(--pd-muted); font-size: 12px; }
.pd-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; padding: 12px; border-top: 1px solid var(--pd-line); }
.pd-actions-start { margin-inline-end: auto; }
.pd-toast {
  position: fixed; z-index: 2147483002; inset-inline: 16px; bottom: 16px; margin-inline: auto; width: fit-content;
  max-width: calc(100% - 32px); padding: 10px 14px; border-radius: 10px; background: var(--pd-bg);
  border: 1px solid var(--pd-line); color: var(--pd-text); box-shadow: 0 8px 24px rgb(0 0 0 / .35);
}
@media (max-width: 640px) {
  .pd-backdrop { padding: 0; }
  .pd-dialog { width: 100%; height: 100%; max-height: none; border-radius: 0; border: 0; }
  .pd-row { grid-template-columns: 1fr; }
}
.pd-role {
  flex: none; padding: 1px 8px; border: 1px solid var(--pd-line); border-radius: 99px;
  color: var(--pd-muted); font-size: 11px; white-space: nowrap;
}
`;

let injected = false;

export function injectStyles() {
  if (injected || typeof document === "undefined") return;
  if (document.getElementById("persona-devtools-styles")) {
    injected = true;
    return;
  }
  const style = document.createElement("style");
  style.id = "persona-devtools-styles";
  style.textContent = css;
  document.head.append(style);
  injected = true;
}
