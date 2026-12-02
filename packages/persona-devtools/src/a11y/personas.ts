import type { Persona } from "../types";
import { BUILT_IN_AVATARS } from "./avatars";

/**
 * Accessibility personas every project gets without writing them: one per need, so a developer
 * can see their screens as these users do in one keystroke. The handler fills in the project's
 * template and, when the project has a "guest" role, that role. A persona with the same id in
 * the project's own store replaces one of these; `accessibilityPersonas: false` in the config
 * turns them off.
 */
export const BUILT_IN_ACCESSIBILITY_PERSONAS: Omit<Persona, "template">[] = [
  { id: "mona", name: "Mona", avatar: BUILT_IN_AVATARS.mona, description: "Sees no colours (achromatopsia). Finds anything that relies on colour alone.", accessibility: { vision: "grayscale" } },
  { id: "ravn", name: "Ravn", avatar: BUILT_IN_AVATARS.ravn, description: "Green-blind (deuteranopia), the most common colour blindness.", accessibility: { vision: "deuteranopia" } },
  { id: "pia", name: "Pia", avatar: BUILT_IN_AVATARS.pia, description: "Red-blind (protanopia): reds look dark and muddy.", accessibility: { vision: "protanopia" } },
  { id: "tia", name: "Tia", avatar: BUILT_IN_AVATARS.tia, description: "Blue-yellow-blind (tritanopia).", accessibility: { vision: "tritanopia" } },
  { id: "grete", name: "Grete", avatar: BUILT_IN_AVATARS.grete, description: "Cataract: blurred vision and low contrast.", accessibility: { vision: "blurred" } },
  { id: "synnove", name: "Synnøve", avatar: BUILT_IN_AVATARS.synnove, description: "Low vision: browser text size at 200 %. Text set in px won't grow.", accessibility: { textSize: "200" } },
  { id: "leif", name: "Leif", avatar: BUILT_IN_AVATARS.leif, description: "Low vision: 400 % zoom, the WCAG reflow test.", accessibility: { zoom: "400" } },
  { id: "sigurd", name: "Sigurd", avatar: BUILT_IN_AVATARS.sigurd, description: "Blind: a screen reader and the keyboard (simulated reader).", accessibility: { screenReader: true, keyboardOnly: true } },
  { id: "kari", name: "Kari", avatar: BUILT_IN_AVATARS.kari, description: "Motor impairment: keyboard only, the mouse is off.", accessibility: { keyboardOnly: true } },
  { id: "tor", name: "Tor", avatar: BUILT_IN_AVATARS.tor, description: "Hand tremor: outlines click targets smaller than 24 × 24 px.", accessibility: { targetSize: true } },
  { id: "dina", name: "Dina", avatar: BUILT_IN_AVATARS.dina, description: "Dyslexia: WCAG text spacing.", accessibility: { textSpacing: true } },
  { id: "mira", name: "Mira", avatar: BUILT_IN_AVATARS.mira, description: "Vestibular disorder: prefers reduced motion.", accessibility: { reducedMotion: true } },
];
