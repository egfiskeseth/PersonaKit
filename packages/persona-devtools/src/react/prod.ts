/**
 * What `@egfiskeseth/persona-devtools/react` resolves to in production builds: the same
 * names, doing nothing. Bundlers pick it through the "production" export condition, so a
 * widget left in the app ships no persona switching, no editor and no routes to call.
 */
import type { PersonaDevtoolsProps } from "./palette";
import type { PersonaSnapshot } from "../runtime";

const none: PersonaSnapshot = {
  persona: null,
  ready: true,
  accessibility: {
    vision: "none",
    textSize: "100",
    textSpacing: false,
    keyboardOnly: false,
    targetSize: false,
    screenReader: false,
    zoom: "100",
    reducedMotion: false,
  },
};

export function PersonaDevtools(_props: PersonaDevtoolsProps): null {
  return null;
}
export const Avatar = () => null;
export const usePersona = () => none;
export const setAccessibility = () => {};
export const switchPersona = async () => false;
