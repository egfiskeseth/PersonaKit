import { resolve } from "node:path";
import type { Plugin, ViteDevServer } from "vite";
import { createPersonaDevtools, type PersonaDevtools } from "./handler";
import { nodeMiddleware } from "./node";
import type { PersonaDevtoolsConfig } from "./types";

export interface PersonaDevtoolsPluginOptions {
  /** The config file, relative to the Vite root. Defaults to `persona-devtools.config.ts`. */
  config?: string;
}

/**
 * Serves persona-devtools from Vite's dev server, so a project needs no backend of its own for
 * it. Only in `vite` / `vite dev`: `apply: "serve"` keeps it out of `vite build` entirely.
 * The config is loaded through Vite, so it can be TypeScript and is reloaded when it changes.
 */
export function personaDevtools(options: PersonaDevtoolsPluginOptions = {}): Plugin {
  return {
    name: "persona-devtools",
    apply: "serve",
    configureServer(server: ViteDevServer) {
      const file = resolve(server.config.root, options.config ?? "persona-devtools.config.ts");
      let loaded: { config: unknown; kit: PersonaDevtools } | null = null;

      async function kit(): Promise<PersonaDevtools> {
        const mod = (await server.ssrLoadModule(file)) as { default?: PersonaDevtoolsConfig };
        if (!mod.default) throw new Error(`${file} has no default export. Export defineConfig({ ... }).`);
        // ssrLoadModule returns the same module until the file changes, so the kit is rebuilt only then.
        if (loaded?.config !== mod.default) loaded = { config: mod.default, kit: createPersonaDevtools(mod.default) };
        return loaded.kit;
      }

      server.middlewares.use((req, res, next) => {
        kit()
          .then((k) => nodeMiddleware(k)(req, res, next))
          .catch((error: unknown) => {
            server.config.logger.error(`[persona-devtools] ${error instanceof Error ? error.message : String(error)}`);
            next();
          });
      });
    },
  };
}
