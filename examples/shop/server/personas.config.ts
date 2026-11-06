import { fileURLToPath } from "node:url";
import { defineTemplate, definePersonaKit } from "@persona-kit/core";
import { fileStore } from "@persona-kit/core/node";
import { TEXT_SIZES, VISION, ZOOMS } from "../src/accessibility";
import { CUSTOMER_IDS } from "../src/data";
import { EXPERIENCE, ROLES } from "../src/persona";
import { createSession, userIdFromCookie, users } from "./db";

export default definePersonaKit({
  // personas.json sits beside this file and is committed, so the editor's changes reach the whole team.
  store: fileStore(fileURLToPath(new URL("./personas.json", import.meta.url))),

  auth: {
    ensureUser(persona) {
      const userId = `persona-${persona.id}`;
      const existing = users.get(userId);
      if (existing) {
        existing.name = persona.name;
        return { userId, created: false };
      }
      users.set(userId, { id: userId, name: persona.name, email: `${persona.id}@personas.local` });
      return { userId, created: true };
    },
    signIn(userId) {
      return { "Set-Cookie": `sid=${createSession(userId)}; Path=/; HttpOnly; SameSite=Lax` };
    },
    currentUser(request) {
      return userIdFromCookie(request.headers.get("cookie"));
    },
    // Nothing to remove: the shop's carts and orders live in the browser.
    resetUser() {},
  },

  templates: {
    shopper: defineTemplate({
      title: "Webshop account",
      description: "Who the shop treats this persona as: role, discount and customer record. Products and orders are mock data in the browser.",
      params: {
        role: { type: "select", label: "Role (developer, admin, staff 30 %, family 15 %, guest)", default: "guest", options: ROLES },
        experience: { type: "select", label: "Experience", default: "new", options: EXPERIENCE },
        customer: { type: "select", label: "Customer record (staff and family only)", default: "none", options: CUSTOMER_IDS },
        // Accessibility needs, on top of the role. See src/accessibility.ts.
        vision: { type: "select", label: "UU: vision (filter)", default: "none", options: VISION },
        textSize: { type: "select", label: "UU: browser text size, %", default: "100", options: TEXT_SIZES },
        textSpacing: { type: "boolean", label: "UU: WCAG text spacing", default: false },
        keyboardOnly: { type: "boolean", label: "UU: keyboard only (mouse off)", default: false },
        targetSize: { type: "boolean", label: "UU: outline small click targets", default: false },
        screenReader: { type: "boolean", label: "UU: simulated screen reader", default: false },
        zoom: { type: "select", label: "UU: browser zoom, % (extension)", default: "100", options: ZOOMS },
        reducedMotion: { type: "boolean", label: "UU: reduced motion (extension)", default: false },
        forcedColors: { type: "boolean", label: "UU: high contrast (extension)", default: false },
      },
      seed: () => {},
    }),
  },
});
