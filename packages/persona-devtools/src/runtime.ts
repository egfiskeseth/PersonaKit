import { applyAccessibility } from "./a11y/dom";
import { NO_NEEDS, parseNeeds, type AccessibilityNeeds } from "./a11y/needs";
import { createClient } from "./client";
import { DEFAULT_BASE_PATH } from "./constants";
import type { PersonaSummary } from "./types";

/**
 * The active persona in the browser: one store that the widget writes and the app reads.
 * Framework-agnostic; `usePersona()` in ./react is a thin hook over it.
 */

export interface PersonaSnapshot {
  /** The persona the browser is signed in as, or null for none. */
  persona: PersonaSummary | null;
  /** False until the first answer from the server. */
  ready: boolean;
  /** The needs in effect: the persona's own, or a layer set with `setAccessibility`. */
  accessibility: AccessibilityNeeds;
}

type SwitchHandler = (persona: PersonaSummary | null) => void | Promise<void>;

let client = createClient(DEFAULT_BASE_PATH);
let snapshot: PersonaSnapshot = { persona: null, ready: false, accessibility: NO_NEEDS };
let layer: Partial<AccessibilityNeeds> | null = null;
let onSwitch: SwitchHandler | null = null;
let readers = 0;
let started = false;
const listeners = new Set<() => void>();

function publish(persona: PersonaSummary | null) {
  const accessibility = parseNeeds({ ...persona?.accessibility, ...layer });
  snapshot = { persona, ready: true, accessibility };
  const root = document.documentElement;
  if (persona) {
    root.dataset.persona = persona.id;
    if (persona.role) root.dataset.role = persona.role;
    else delete root.dataset.role;
  } else {
    delete root.dataset.persona;
    delete root.dataset.role;
  }
  applyAccessibility(accessibility);
  for (const listener of listeners) listener();
}

export const getSnapshot = () => snapshot;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Counts mounted `usePersona()` hooks, so a switch knows whether the app is listening. */
export function addReader() {
  readers += 1;
  return () => {
    readers -= 1;
  };
}

/** Set by the widget's props. */
export function configure(options: { basePath?: string; onSwitch?: SwitchHandler | null }) {
  if (options.basePath) client = createClient(options.basePath);
  if (options.onSwitch !== undefined) onSwitch = options.onSwitch;
}

/** Reads who the browser is signed in as. */
export async function refresh(): Promise<void> {
  try {
    publish((await client.state()).persona);
  } catch {
    publish(null);
  }
}

/**
 * Signs in as a persona without leaving the page, then lets the app catch up: through the
 * widget's `onSwitch` when given; by doing nothing when the app reads `usePersona()`, which
 * re-renders by itself; and by reloading the page otherwise, which always works.
 * Returns false when it reloads.
 */
export async function switchPersona(id: string, options: { reset?: boolean } = {}): Promise<boolean> {
  const { persona } = await client.session(id, options);
  publish(persona);
  if (onSwitch) await onSwitch(persona);
  else if (readers === 0) {
    window.location.reload();
    return false;
  }
  return true;
}

/** Accessibility needs on top of the active persona's own, or with null back to its own. */
export function setAccessibility(needs: Partial<AccessibilityNeeds> | null) {
  layer = needs ? { ...layer, ...needs } : null;
  publish(snapshot.persona);
}

declare global {
  interface Window {
    /** For the console, tests and browser automation. Development only. */
    personaDevtools?: {
      get: () => PersonaSnapshot;
      switch: (id: string, options?: { reset?: boolean }) => Promise<boolean>;
      accessibility: (needs: Partial<AccessibilityNeeds> | null) => void;
      refresh: () => Promise<void>;
    };
  }
}

/** Reads the session once and exposes `window.personaDevtools`. Safe to call many times. */
export function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.personaDevtools = { get: getSnapshot, switch: switchPersona, accessibility: setAccessibility, refresh };
  void refresh();
}
