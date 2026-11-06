import type { ParamSchema, Persona, PersonaDevtoolsConfig, PersonaStore, Template } from "./types";

export { createPersonaDevtools, DEFAULT_BASE_PATH, isLoopbackHost, type PersonaDevtools } from "./handler";
export { isSafePath, resolveParams, validatePersona } from "./validate";
export type * from "./types";
export { NO_NEEDS, parseNeeds, type AccessibilityNeeds } from "./a11y/needs";

/** Types a whole config. Put it in `persona-devtools.config.ts` as the default export. */
export function defineConfig(config: PersonaDevtoolsConfig): PersonaDevtoolsConfig {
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
