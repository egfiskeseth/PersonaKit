/**
 * The widget and the hook. In production builds this entry resolves to `./prod.ts` instead
 * (the "production" export condition), where the widget renders nothing.
 */
export { PersonaDevtools, Avatar, type PersonaDevtoolsProps } from "./palette";
export { usePersona } from "./hooks";
export { setAccessibility, switchPersona } from "../runtime";
export type { PersonaSnapshot } from "../runtime";
export type { AccessibilityNeeds } from "../a11y/needs";
