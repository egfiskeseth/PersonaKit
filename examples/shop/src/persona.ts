import { useMemo } from "react";
import { usePersona as usePersonaDevtools } from "@egfiskeseth/persona-devtools/react";
import type { PersonaSummary } from "@egfiskeseth/persona-devtools";

/**
 * What a persona means in this shop: its role, permissions and customer record. Persona
 * DevTools says who is active (`usePersona()` from the package); this file maps that to the
 * shop's own terms. There is no backend, so this is a simulation for development: it shapes
 * the interface, it isn't a security control.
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

/** What each role may do. The whole access model of the shop is this table. */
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

/** Names of the permissions a role has, for the developer page. */
export const permissionList = (role: Role) =>
  (Object.entries(PERMISSIONS[role]) as [keyof Permissions, boolean][]).filter(([, on]) => on).map(([name]) => name);

export const GUEST: ShopPersona = { id: "guest", name: "Gjest", role: "guest", experience: "new", customerId: null };

const pick = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** A Persona DevTools persona in the shop's terms. No persona, or anything unknown, means a guest. */
export function toShopPersona(persona: PersonaSummary | null): ShopPersona {
  if (!persona) return GUEST;
  const role = pick(ROLES, persona.role, "guest");
  const customer = persona.params.customer;
  return {
    id: persona.id,
    name: persona.name,
    avatar: persona.avatar,
    role,
    experience: pick(EXPERIENCE, persona.params.experience, "new"),
    // Only roles with an account own customer data.
    customerId: PERMISSIONS[role].account && typeof customer === "string" && customer !== "none" ? customer : null,
  };
}

/** The active persona in the shop's terms, re-rendering when the widget switches. */
export function usePersona(): { persona: ShopPersona; ready: boolean; can: Permissions } {
  const { persona, ready } = usePersonaDevtools();
  const shop = useMemo(() => toShopPersona(persona), [persona]);
  return { persona: shop, ready, can: PERMISSIONS[shop.role] };
}
