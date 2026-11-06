import { useSyncExternalStore } from "react";
import { NO_ACCESSIBILITY_NEEDS, applyAccessibility, parseAccessibility, setExtensionApplies, type Accessibility } from "./accessibility";

/**
 * The active persona: the one piece of state that decides what the shop shows.
 *
 * It is set from two places, and the app itself never switches persona:
 *
 * 1. The persona-kit session. On load, and on `persona-kit:refresh`, the app reads
 *    `GET /api/persona-kit/state`. The palette and `/api/persona-kit/sign-in?as=<id>` set it.
 * 2. The extension bridge, with no reload. From a content script or the console:
 *
 *      window.postMessage({ type: "persona-kit:set", persona: "amanda" }, "*")
 *      window.postMessage({ type: "persona-kit:set", persona: { name: "Kim", role: "family", discountPercentage: 20 } }, "*")
 *      window.postMessage({ type: "persona-kit:set", persona: "amanda", accessibility: { textSize: "200" } }, "*")
 *      window.postMessage({ type: "persona-kit:accessibility", accessibility: { vision: "grayscale" } }, "*") // on top of the active persona
 *      window.postMessage({ type: "persona-kit:accessibility", accessibility: null }, "*")                   // back to the persona's own needs
 *      window.postMessage({ type: "persona-kit:extension", applies: ["zoom", "reducedMotion"] }, "*") // the extension applies these for real
 *      window.postMessage({ type: "persona-kit:refresh" }, "*")   // re-read the session
 *      window.postMessage({ type: "persona-kit:get" }, "*")       // ask for the active persona
 *
 *    An id is looked up in personas.json and also signs the session in, so a reload keeps
 *    it. An object is used as it is, until the next reload.
 *
 * Every change is announced as `{ type: "persona-kit:active", persona }` through
 * `window.postMessage`, as a `persona-kit:changed` event on window, and as `data-persona`,
 * `data-role`, `data-experience` and `data-discount` on <html>. The announced persona also
 * carries `isAuthenticated`, `discountPercentage` and `permissions`.
 *
 * Roles: developer, admin, staff (30 %), family (15 %), guest. This is a demo: permissions
 * here only shape the interface and are not a security control.
 */

export const ROLES = ["developer", "admin", "staff", "family", "guest"] as const;
export type Role = (typeof ROLES)[number];

export const EXPERIENCE = ["new", "experienced"] as const;
export type Experience = (typeof EXPERIENCE)[number];

export interface ShopPersona {
  id: string;
  name: string;
  avatar?: string;
  role: Role;
  experience: Experience;
  /** The mock customer record this persona owns (profile, order history), or null. */
  customerId: string | null;
  /**
   * A fixed discount for this persona only, from an ad hoc persona object. Normally null, and the
   * discount comes from the role (see `DEFAULT_DISCOUNTS`, which admins can change in the shop).
   */
  discountOverride: number | null;
  /** Accessibility needs the shop simulates, or announces for the extension (see accessibility.ts). */
  accessibility: Accessibility;
}

export interface Permissions {
  addToCart: boolean;
  /** Has a customer account: own order history and profile. */
  account: boolean;
  /** The order lookup with everyone's orders and customer details. */
  viewAllOrders: boolean;
  changeOrderStatus: boolean;
  manageProducts: boolean;
  manageDiscounts: boolean;
  /** Developer tools: settings, users, test data. */
  developerTools: boolean;
}

/** What each role may do. The whole access model of the app is this table. */
export const PERMISSIONS: Record<Role, Permissions> = {
  developer: { addToCart: true, account: false, viewAllOrders: true, changeOrderStatus: true, manageProducts: true, manageDiscounts: true, developerTools: true },
  admin: { addToCart: true, account: false, viewAllOrders: true, changeOrderStatus: true, manageProducts: true, manageDiscounts: true, developerTools: false },
  staff: { addToCart: true, account: true, viewAllOrders: false, changeOrderStatus: false, manageProducts: false, manageDiscounts: false, developerTools: false },
  family: { addToCart: true, account: true, viewAllOrders: false, changeOrderStatus: false, manageProducts: false, manageDiscounts: false, developerTools: false },
  guest: { addToCart: true, account: false, viewAllOrders: false, changeOrderStatus: false, manageProducts: false, manageDiscounts: false, developerTools: false },
};

/** The discount each role gets, in percent, until an admin changes it in the shop. */
export const DEFAULT_DISCOUNTS: Record<Role, number> = { developer: 0, admin: 0, staff: 30, family: 15, guest: 0 };

export const ROLE_LABELS: Record<Role, string> = {
  developer: "Utviklar",
  admin: "Administrator",
  staff: "Tilsett",
  family: "Familiemedlem",
  guest: "Gjest",
};

/** Names of the permissions this persona has, for the extension and the developer page. */
export const permissionList = (role: Role) =>
  (Object.entries(PERMISSIONS[role]) as [keyof Permissions, boolean][]).filter(([, on]) => on).map(([name]) => name);

export const GUEST: ShopPersona = {
  id: "guest",
  name: "Gjest",
  role: "guest",
  experience: "new",
  customerId: null,
  discountOverride: null,
  accessibility: NO_ACCESSIBILITY_NEEDS,
};

const pick = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/**
 * Accepts a persona-kit persona (`{ id, name, params: { role, experience, customer } }`) or a
 * flat object (`{ name, role, experience, customer, discountPercentage }`). Anything missing or
 * unknown falls back to a guest, so a bad message can never grant access or a discount.
 */
export function toShopPersona(input: unknown): ShopPersona | null {
  if (typeof input !== "object" || input === null) return null;
  const raw = input as Record<string, unknown>;
  const fields = {
    ...raw,
    ...(typeof raw.params === "object" && raw.params ? raw.params : {}),
    ...(typeof raw.accessibility === "object" && raw.accessibility ? raw.accessibility : {}),
  } as Record<string, unknown>;
  const role = pick(ROLES, fields.role, "guest");
  const customer = fields.customer ?? fields.customerId;
  const discount = Number(fields.discountPercentage);
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : "custom",
    name: typeof raw.name === "string" && raw.name ? raw.name : "Unnamed persona",
    avatar: typeof raw.avatar === "string" && raw.avatar ? raw.avatar : undefined,
    role,
    experience: pick(EXPERIENCE, fields.experience, "new"),
    // Only roles with an account own customer data.
    customerId: PERMISSIONS[role].account && typeof customer === "string" && customer && customer !== "none" ? customer : null,
    discountOverride: fields.discountPercentage !== undefined && Number.isFinite(discount) ? Math.min(100, Math.max(0, discount)) : null,
    accessibility: parseAccessibility(fields),
  };
}

// --- The store -------------------------------------------------------------------------

const API = "/api/persona-kit";
let current: ShopPersona = GUEST;
// Replaced on every change, so React re-renders even when the persona object is the same.
let snapshot = { persona: GUEST, ready: false };
const listeners = new Set<() => void>();

let discountsFor: (persona: ShopPersona) => number = (p) => p.discountOverride ?? DEFAULT_DISCOUNTS[p.role];

/** Lets the shop store supply the discount rates admins have set. */
export function setDiscountSource(source: (persona: ShopPersona) => number) {
  discountsFor = source;
}

/** The persona as the extension sees it: with what follows from the role spelled out. */
export function describe(persona: ShopPersona) {
  return {
    ...persona,
    isAuthenticated: persona.role !== "guest",
    discountPercentage: discountsFor(persona),
    permissions: permissionList(persona.role),
    /** What only the extension can apply, in the shape Chrome's APIs take. Empty when nothing is needed. */
    forExtension: {
      zoomFactor: Number(persona.accessibility.zoom) / 100,
      emulatedMedia: [
        ...(persona.accessibility.reducedMotion ? [{ name: "prefers-reduced-motion", value: "reduce" }] : []),
        ...(persona.accessibility.forcedColors ? [{ name: "forced-colors", value: "active" }] : []),
      ],
    },
  };
}

function setPersona(next: ShopPersona, ownDefinition = true) {
  if (ownDefinition) ownNeeds = next.accessibility;
  current = next;
  snapshot = { persona: next, ready: true };
  const root = document.documentElement;
  root.dataset.persona = next.id;
  root.dataset.role = next.role;
  root.dataset.experience = next.experience;
  root.dataset.discount = String(discountsFor(next));
  applyAccessibility(next.accessibility);
  for (const listener of listeners) listener();
  window.dispatchEvent(new CustomEvent("persona-kit:changed", { detail: describe(next) }));
  window.postMessage({ type: "persona-kit:active", persona: describe(next) }, window.location.origin);
}

export function usePersona(): { persona: ShopPersona; ready: boolean; can: Permissions } {
  const { persona, ready } = useSyncExternalStore(
    (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    () => snapshot,
  );
  return { persona, ready, can: PERMISSIONS[persona.role] };
}

/** Reads who the persona-kit session is signed in as. Falls back to a guest. */
export async function refreshFromSession(): Promise<void> {
  try {
    const response = await fetch(`${API}/state`, { credentials: "same-origin" });
    const state = response.ok ? ((await response.json()) as { persona: unknown }) : null;
    setPersona(toShopPersona(state?.persona) ?? GUEST);
  } catch {
    setPersona(GUEST);
  }
}

/** Switches to a persona from personas.json by id, or to a persona object as given. */
/** The active persona's needs from its definition, before any `persona-kit:accessibility` layer. */
let ownNeeds: Accessibility = NO_ACCESSIBILITY_NEEDS;

/** Puts accessibility needs on top of the active persona, or with null goes back to its own. */
export function setAccessibility(needs: Partial<Accessibility> | null): void {
  setPersona({ ...current, accessibility: needs ? parseAccessibility({ ...current.accessibility, ...needs }) : ownNeeds }, false);
}

export async function switchPersona(target: unknown, needs?: Partial<Accessibility>): Promise<void> {
  if (typeof target !== "string") {
    const persona = toShopPersona(needs && typeof target === "object" ? { ...target, accessibility: needs } : target);
    if (persona) setPersona(persona);
    else console.warn("[shop] persona-kit:set needs a persona id or object, got", target);
    return;
  }
  const response = await fetch(`${API}/personas`, { credentials: "same-origin" });
  const { personas } = (await response.json()) as { personas: { id: string }[] };
  const found = personas.find((p) => p.id === target);
  if (!found) {
    console.warn(`[shop] No persona "${target}". Known: ${personas.map((p) => p.id).join(", ")}`);
    return;
  }
  setPersona(toShopPersona(needs ? { ...found, accessibility: needs } : found)!);
  // Move the server session too, in the background, so a reload stays on this persona.
  void fetch(`${API}/sign-in?as=${encodeURIComponent(target)}&returnTo=/`, { credentials: "same-origin" });
}

declare global {
  interface Window {
    personaKit?: {
      get: () => ShopPersona;
      set: (target: unknown, accessibility?: Partial<Accessibility>) => Promise<void>;
      accessibility: (needs: Partial<Accessibility> | null) => void;
      refresh: () => Promise<void>;
    };
  }
}

/** Starts listening for the extension. Call once. */
export function startPersonaBridge(): void {
  window.addEventListener("message", (event) => {
    if (event.source !== window || typeof event.data !== "object" || event.data === null) return;
    const message = event.data as { type?: unknown; persona?: unknown };
    if (message.type === "persona-kit:set") void switchPersona(message.persona, (message as { accessibility?: Partial<Accessibility> }).accessibility);
    if (message.type === "persona-kit:extension") setExtensionApplies((message as { applies?: unknown }).applies);
    if (message.type === "persona-kit:accessibility") setAccessibility((message as { accessibility?: Partial<Accessibility> | null }).accessibility ?? null);
    if (message.type === "persona-kit:refresh") void refreshFromSession();
    if (message.type === "persona-kit:get") window.postMessage({ type: "persona-kit:active", persona: describe(current) }, window.location.origin);
  });
  // For the console: `personaKit.set("emma")`.
  window.personaKit = { get: () => current, set: switchPersona, accessibility: setAccessibility, refresh: refreshFromSession };
  void refreshFromSession();
}
