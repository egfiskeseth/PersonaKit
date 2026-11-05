import type { ParamSchema, Persona, PersonaKitConfig, PersonaStore, Template } from "./types";

export { createPersonaKit, DEFAULT_BASE_PATH, isLoopbackHost, type PersonaKit } from "./handler";
export { isSafePath, resolveParams, validatePersona } from "./validate";
export type * from "./types";

/** Identity helper that types a whole config. */
export function definePersonaKit(config: PersonaKitConfig): PersonaKitConfig {
  return config;
}

/** Identity helper that types a template's seed from its params. */
export function defineTemplate<S extends ParamSchema = Record<never, never>>(template: Template<S>): Template<S> {
  return template;
}

/** A store held in memory, for tests and for projects that keep personas in code. */
export function memoryStore(initial: Persona[], options: { readonly?: boolean } = {}): PersonaStore {
  let personas = structuredClone(initial);
  return {
    readonly: options.readonly,
    load: async () => structuredClone(personas),
    save: async (next) => {
      personas = structuredClone(next);
    },
  };
}
