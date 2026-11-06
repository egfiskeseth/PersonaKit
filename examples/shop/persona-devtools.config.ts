import { defineConfig, defineTemplate } from "@egfiskeseth/persona-devtools";
import { fileStore } from "@egfiskeseth/persona-devtools/node";
import { CUSTOMER_IDS } from "./src/data";

/**
 * Persona DevTools for Kraftlauget Shop. The shop has no backend, so there is no `auth`: the
 * persona lives in the browser and src/persona.ts maps it to the shop's roles and data.
 */
export default defineConfig({
  store: fileStore(new URL("./personas.json", import.meta.url)),

  roles: {
    developer: { label: "Utviklar", color: "#ffb700", description: "Alt, også utviklarverktøy og testdata." },
    admin: { label: "Administrator", color: "#ffb700", description: "Produkt, lager, rabattar og alle bestillingar." },
    staff: { label: "Tilsett", color: "#7fd1a8", description: "Kundekonto med 30 % tilsettrabatt." },
    family: { label: "Familiemedlem", color: "#8ab4ff", description: "Kundekonto med 15 % familierabatt." },
    guest: { label: "Gjest", description: "Ikkje innlogga. Ordinære prisar." },
  },

  templates: {
    shopper: defineTemplate({
      title: "Kraftlauget Shop",
      description: "Erfaring styrer hjelpetekstane; kunderegisteret gir profil og ordrehistorikk (berre tilsette og familie).",
      params: {
        experience: { type: "select", label: "Experience", default: "new", options: ["new", "experienced"] },
        customer: { type: "select", label: "Customer record", default: "none", options: CUSTOMER_IDS },
      },
      seed: () => {},
    }),
  },
});
