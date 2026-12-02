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
      description: "Ein handlande i nettbutikken.",
      params: {
        experience: {
          type: "select",
          label: "Erfaring",
          hint: "Nye får hjelpetekstar rundt i butikken; erfarne får dei ikkje.",
          default: "new",
          options: ["new", "experienced"],
        },
        customer: {
          type: "select",
          label: "Kunde",
          hint: "Gir profil og ordrehistorikk. Berre for tilsette og familie.",
          default: "none",
          options: CUSTOMER_IDS,
        },
      },
      seed: () => {},
    }),
  },
});
