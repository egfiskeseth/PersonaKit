import { OWN } from "../a11y/dom";

/**
 * Kraftlauget's dark band: near-black, cream text, Kraftgul (#FFB700) as the one accent and warm
 * sand greys. It stays dark in every theme, so it never passes for the app's UI. Bricolage
 * Grotesque and Roboto are used when the app has loaded them, system fonts otherwise.
 * Everything is prefixed `pd-` and set explicitly, so the host's CSS leaks in as little as possible.
 */
export const css = `
.pd-root, .pd-root * { box-sizing: border-box; }
.pd-root {
  --pd-bg: #1b1b1b; --pd-raised: #262523; --pd-hover: #2e2c29; --pd-field: #141413;
  --pd-line: #3a3833; --pd-line-strong: #55514a; --pd-text: #f3efe4; --pd-muted: #aaa498;
  --pd-accent: #ffb700; --pd-accent-hover: #ffc633; --pd-accent-ink: #1b1b1b; --pd-accent-soft: rgb(255 183 0 / .14);
  --pd-danger: #ff9b85; --pd-focus: #ffb700;
  --pd-display: "Bricolage Grotesque", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --pd-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
  font: 14px/1.45 Roboto, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--pd-text); letter-spacing: 0; text-align: left; -webkit-font-smoothing: antialiased;
}

/* The tab on the screen's edge */
.pd-tab {
  position: fixed; z-index: 2147483000; inset-inline-end: 0; top: 50%; transform: translateY(-50%);
  display: flex; align-items: center; height: 44px; padding: 0 8px 0 6px;
  border: 0; border-radius: 300px 0 0 300px; background: var(--pd-accent); cursor: pointer;
  box-shadow: 0 0 0 1.5px var(--pd-accent-ink);
}
.pd-tab:hover { background: var(--pd-accent-hover); }
.pd-tab .pd-avatar { width: 34px; height: 34px; font-size: 13px; }
.pd-tab .pd-avatar-emoji { font-size: 26px; }
/*
 * The name slides out on hover or keyboard focus. The grid column grows from 0fr to 1fr, which
 * widens the tab, while the text glides in from the right and fades up a beat later. Leaving is
 * a little quicker than arriving, so it never lingers.
 */
.pd-tab {
  --pd-ease-out: cubic-bezier(.22, 1, .36, 1);
  transition: background .2s ease;
}
.pd-tab-name {
  display: grid; grid-template-columns: 0fr; margin: 0; color: var(--pd-accent-ink); font: 600 13px/1 var(--pd-display);
  transition: grid-template-columns .35s var(--pd-ease-out), margin .35s var(--pd-ease-out);
}
.pd-tab-name > span {
  min-width: 0; max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  opacity: 0; transform: translateX(14px);
  transition: opacity .2s ease, transform .35s var(--pd-ease-out);
}
.pd-tab:hover .pd-tab-name, .pd-tab:focus-visible .pd-tab-name {
  grid-template-columns: 1fr; margin: 0 6px 0 8px;
  transition-duration: .55s;
}
.pd-tab:hover .pd-tab-name > span, .pd-tab:focus-visible .pd-tab-name > span {
  opacity: 1; transform: none;
  transition: opacity .35s ease .12s, transform .6s var(--pd-ease-out) .05s;
}
@media (prefers-reduced-motion: reduce) {
  .pd-tab-name, .pd-tab-name > span, .pd-tab:hover .pd-tab-name > span, .pd-tab:focus-visible .pd-tab-name > span { transition: none; }
}
.pd-tab:focus-visible, .pd-root button:focus-visible, .pd-root input:focus-visible,
.pd-root select:focus-visible, .pd-root textarea:focus-visible { outline: 2px solid var(--pd-focus); outline-offset: 2px; }
.pd-tab:focus-visible { outline-color: var(--pd-accent-ink); outline-offset: -4px; }

/* The dialog */
.pd-backdrop {
  position: fixed; z-index: 2147483001; inset: 0; background: rgb(20 18 14 / .5);
  display: flex; justify-content: center; align-items: flex-start; padding: 11vh 16px 16px;
}
.pd-dialog {
  width: min(620px, 100%); max-height: 76vh; display: flex; flex-direction: column;
  background: var(--pd-bg); border: 1.5px solid var(--pd-line-strong); border-radius: 14px;
  box-shadow: 0 24px 60px rgb(0 0 0 / .4); overflow: hidden;
}
.pd-head { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--pd-line); }
.pd-title { flex: 1; font: 500 17px/1.2 var(--pd-display); letter-spacing: -0.01em; }
.pd-body { overflow-y: auto; padding: 4px 8px 8px; }

/* Who you are now */
.pd-now {
  display: flex; align-items: center; gap: 12px; padding: 14px 16px 12px;
  background: var(--pd-raised); border-bottom: 1px solid var(--pd-line);
}
.pd-now-text { flex: 1; min-width: 0; display: grid; gap: 4px; }
.pd-now-label { color: var(--pd-muted); font-size: 12px; }
.pd-now-name { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font: 500 17px/1.2 var(--pd-display); letter-spacing: -0.01em; }
.pd-needs { display: flex; flex-wrap: wrap; gap: 4px; }
.pd-need {
  padding: 1px 8px; border-radius: 300px; background: var(--pd-accent-soft); color: var(--pd-accent);
  font-size: 11.5px; white-space: nowrap;
}

/* The list */
.pd-root .pd-list:focus-visible { outline: none; }
.pd-list:focus-visible .pd-item[aria-selected="true"] { outline: 1.5px solid var(--pd-line-strong); outline-offset: -1.5px; }
.pd-section {
  padding: 14px 10px 6px; color: var(--pd-muted);
  font: 500 13px/1.2 var(--pd-display); letter-spacing: 0;
}
.pd-item {
  position: relative; display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px;
  padding: 8px 10px; border: 0; border-radius: 10px; background: transparent; color: inherit; font: inherit;
  text-align: start; cursor: pointer;
}
.pd-item:hover, .pd-item[aria-selected="true"] { background: var(--pd-hover); }
.pd-item[aria-disabled="true"] { cursor: default; }
.pd-item[aria-disabled="true"] .pd-item-title { color: var(--pd-muted); }
.pd-item-text { flex: 1; min-width: 0; }
.pd-item-title { display: block; font-weight: 500; overflow-wrap: anywhere; }
.pd-item-sub {
  display: block; color: var(--pd-muted); font-size: 12.5px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.pd-item-end { flex: none; display: flex; align-items: center; gap: 6px; }
.pd-icon {
  flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px;
  border: 1px solid var(--pd-line-strong); color: var(--pd-muted); font: 600 13px/1 var(--pd-mono);
}
.pd-current {
  display: inline-flex; align-items: center; gap: 5px; color: var(--pd-accent); font-size: 12px; font-weight: 500; white-space: nowrap;
}
.pd-current::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--pd-accent); }
.pd-warn { color: var(--pd-danger); }
.pd-empty, .pd-note { padding: 14px 10px; color: var(--pd-muted); }
.pd-error { margin: 8px; padding: 10px 12px; border-radius: 10px; background: rgb(255 155 133 / .12); color: var(--pd-danger); }

/* Tags */
.pd-role, .pd-tag {
  flex: none; padding: 2px 9px; border: 1px solid var(--pd-line-strong); border-radius: 300px;
  color: var(--pd-muted); font-size: 11.5px; font-weight: 500; line-height: 1.35; white-space: nowrap;
}
.pd-kbd {
  display: inline-block; min-width: 20px; padding: 1px 6px; border: 1px solid var(--pd-line-strong);
  border-bottom-width: 2px; border-radius: 5px; color: var(--pd-text); text-align: center;
  font: 11.5px/1.4 var(--pd-mono);
}


/* Avatars. Emoji stand on their own, bigger and without a disc; initials and pictures keep a round shape. */
.pd-avatar {
  flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%;
  font: 600 14px/1 var(--pd-display); color: #1b1b1b; overflow: hidden;
}
.pd-avatar-lg { width: 52px; height: 52px; font-size: 18px; }
.pd-avatar img { width: 100%; height: 100%; object-fit: cover; }
.pd-avatar-img { border-radius: 24%; }
.pd-avatar-emoji { background: none; border-radius: 0; overflow: visible; font-size: 30px; line-height: 1; }
.pd-avatar-emoji.pd-avatar-lg { font-size: 40px; }
.pd-avatar-empty { background: var(--pd-hover); color: var(--pd-muted); }

/* Buttons */
.pd-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px;
  padding: 0 16px; border: 1.5px solid var(--pd-line-strong); border-radius: 300px; background: transparent;
  color: var(--pd-text); font: inherit; font-weight: 500; cursor: pointer;
}
.pd-button:hover { border-color: var(--pd-text); }
.pd-button:disabled { opacity: .5; cursor: default; }
.pd-button-small { flex: none; align-self: flex-start; min-height: 30px; padding: 0 12px; gap: 6px; font-size: 13px; white-space: nowrap; }
.pd-button-primary { background: var(--pd-accent); border-color: var(--pd-accent); color: var(--pd-accent-ink); }
.pd-button-primary:hover { background: var(--pd-accent-hover); border-color: var(--pd-accent-hover); }
.pd-button-danger { color: var(--pd-danger); }
.pd-button-danger:hover { border-color: var(--pd-danger); }
.pd-button-ghost { border-color: transparent; padding: 0 10px; }
.pd-button-ghost:hover { border-color: transparent; background: var(--pd-hover); }

/* The editor */
.pd-form { display: grid; gap: 4px; padding: 4px 8px 8px; }
.pd-group { display: grid; gap: 14px; padding: 16px 0 18px; border-bottom: 1px solid var(--pd-line); }
.pd-group:last-child { border-bottom: 0; }
.pd-group-title { margin: 0; font: 500 16px/1.2 var(--pd-display); letter-spacing: -0.01em; color: var(--pd-text); }
.pd-group-hint { margin: -8px 0 0; max-width: 52ch; }
.pd-profile { display: grid; grid-template-columns: auto 1fr; align-items: end; gap: 14px; }
.pd-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.pd-row-3 { grid-template-columns: 1.4fr 1fr 1fr; }
.pd-params {
  display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 14px;
  border-radius: 10px; background: var(--pd-raised);
}
.pd-field { display: grid; gap: 6px; align-content: start; }
.pd-field > span { color: var(--pd-muted); font-size: 12.5px; font-weight: 500; }
.pd-field input, .pd-field select, .pd-field textarea {
  width: 100%; min-height: 38px; padding: 8px 12px; border: 1.5px solid var(--pd-line); border-radius: 8px;
  background: var(--pd-field); color: var(--pd-text); font: inherit;
}
.pd-field input:hover, .pd-field select:hover, .pd-field textarea:hover { border-color: var(--pd-line-strong); }
.pd-field textarea { resize: vertical; min-height: 60px; }
.pd-hint { color: var(--pd-muted); font-size: 12px; }

/* Switches: native checkboxes with role=switch, drawn as a pill */
.pd-toggles { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 14px; }
.pd-toggle { display: flex; align-items: center; gap: 12px; min-height: 44px; cursor: pointer; }
.pd-toggle-text { display: grid; gap: 1px; line-height: 1.3; }
.pd-toggle input {
  appearance: none; -webkit-appearance: none; flex: none; position: relative; width: 36px; height: 20px; margin: 0;
  border-radius: 300px; background: var(--pd-line-strong); cursor: pointer; transition: background .15s;
}
.pd-toggle input::after {
  content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%;
  background: var(--pd-text); transition: transform .15s;
}
.pd-toggle input:checked { background: var(--pd-accent); }
.pd-toggle input:checked::after { transform: translateX(16px); background: var(--pd-accent-ink); }
@media (prefers-reduced-motion: reduce) { .pd-toggle input, .pd-toggle input::after { transition: none; } }
.pd-footnote { margin: 0; padding: 10px 16px; border-top: 1px solid var(--pd-line); color: var(--pd-muted); font-size: 12px; }
.pd-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; padding: 12px 14px; border-top: 1px solid var(--pd-line); }
.pd-actions-start { margin-inline-end: auto; }

.pd-toast {
  position: fixed; z-index: 2147483002; inset-inline: 16px; bottom: 16px; margin-inline: auto; width: fit-content;
  max-width: calc(100% - 32px); display: flex; align-items: center; gap: 10px; padding: 10px 18px 10px 14px;
  border-radius: 300px; background: var(--pd-bg); border: 1.5px solid var(--pd-line-strong); color: var(--pd-text);
}
.pd-toast::before { content: ""; flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--pd-accent); }

@media (max-width: 640px) {
  .pd-backdrop { padding: 0; }
  .pd-dialog { width: 100%; height: 100%; max-height: none; border-radius: 0; border: 0; }
  .pd-row, .pd-row-3, .pd-params, .pd-toggles { grid-template-columns: 1fr; }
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
  // Marked as the a11y layer's own, so emulated zoom doesn't rewrite the widget's media queries.
  style.setAttribute(OWN, "");
  style.textContent = css;
  document.head.append(style);
  injected = true;
}
