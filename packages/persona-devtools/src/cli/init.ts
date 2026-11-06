import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Auth libraries init recognises, with where their adapter recipe is in the setup guide. */
const AUTH_LIBRARIES: [pkg: string, name: string][] = [
  ["next-auth", "Auth.js (next-auth)"],
  ["@auth/core", "Auth.js"],
  ["better-auth", "Better Auth"],
  ["@supabase/supabase-js", "Supabase Auth"],
  ["@clerk/clerk-react", "Clerk"],
  ["@clerk/nextjs", "Clerk"],
  ["firebase", "Firebase Auth"],
  ["lucia", "Lucia"],
  ["iron-session", "iron-session"],
  ["express-session", "express-session"],
  ["passport", "Passport"],
];

const DATA_LIBRARIES: [pkg: string, name: string, onSwitch: string][] = [
  ["@tanstack/react-query", "TanStack Query", "() => queryClient.invalidateQueries()"],
  ["swr", "SWR", "() => mutate(() => true)"],
  ["@apollo/client", "Apollo Client", "() => apolloClient.resetStore()"],
  ["@reduxjs/toolkit", "Redux Toolkit", "() => store.dispatch(api.util.resetApiState())"],
  ["zustand", "Zustand", "() => useAuthStore.getState().reload()"],
];

interface Detected {
  framework: "next" | "vite" | "other";
  react: boolean;
  typescript: boolean;
  auth: string[];
  data: { name: string; onSwitch: string }[];
}

async function detect(cwd: string): Promise<Detected> {
  let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } = {};
  try {
    pkg = JSON.parse(await readFile(join(cwd, "package.json"), "utf8"));
  } catch {
    throw new Error("No package.json here. Run persona-devtools init in the project's root.");
  }
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const has = (name: string) => Object.hasOwn(deps, name);
  return {
    framework: has("next") ? "next" : has("vite") ? "vite" : "other",
    react: has("react"),
    typescript: existsSync(join(cwd, "tsconfig.json")),
    auth: [...new Set(AUTH_LIBRARIES.filter(([p]) => has(p)).map(([, n]) => n))],
    data: DATA_LIBRARIES.filter(([p]) => has(p)).map(([, name, onSwitch]) => ({ name, onSwitch })),
  };
}

function configFile(d: Detected): string {
  const authNote =
    d.auth.length > 0
      ? `  // TODO(persona-devtools): this app uses ${d.auth.join(", ")}. Add an \`auth\` adapter that signs in
  // through it, so each persona is a real user and the backend enforces its real rules.
  // The setup guide (.claude/skills/persona-devtools/SKILL.md) has a recipe.
  // auth: { ensureUser, signIn, currentUser, resetUser },`
      : `  // No auth library found, so personas are known only to the frontend: read them with
  // usePersona(). If the app has its own login, add an \`auth\` adapter (see the setup guide).
  // auth: { ensureUser, signIn, currentUser, resetUser },`;
  return `import { defineConfig, defineTemplate } from "@kraftlauget/persona-devtools";
import { fileStore } from "@kraftlauget/persona-devtools/node";

/**
 * Persona DevTools for this project. Development only: see the package README.
 * Personas live in personas.json, edited from the widget and committed with the code.
 */
export default defineConfig({
  store: fileStore(new URL("./personas.json", import.meta.url)),

  // TODO(persona-devtools): the app's real roles. What a role may do stays in the app.
  roles: {
    admin: { label: "Admin", color: "#f0b429" },
    member: { label: "Member", color: "#7fd1a8" },
    guest: { label: "Guest" },
  },

  // How an account is filled. Params become fields in the widget's persona editor.
  templates: {
    // TODO(persona-devtools): one template per kind of starting data worth testing.
    standard: defineTemplate({
      title: "Standard account",
      params: {
        experience: { type: "select", label: "Experience", default: "new", options: ["new", "experienced"] },
      },
      seed: () => {},
    }),
  },

${authNote}
});
`;
}

const STARTER_PERSONAS = {
  personas: [
    { id: "admin", name: "Ada Admin", template: "standard", role: "admin", group: "Team", params: { experience: "experienced" }, description: "Full access." },
    { id: "member", name: "Mo Member", template: "standard", role: "member", group: "Users", description: "A typical signed-in user, first visit." },
    { id: "guest", name: "Gus Guest", template: "standard", role: "guest", group: "Users", description: "Not signed in." },
    {
      id: "low-vision",
      name: "Lena",
      template: "standard",
      role: "member",
      group: "Accessibility",
      accessibility: { textSize: "200", zoom: "200" },
      description: "Low vision: 200 % text and 200 % zoom.",
    },
  ],
};

const AGENTS_POINTER = `
## Persona DevTools

This project uses @kraftlauget/persona-devtools for test personas in development. To set it
up or change it, follow .claude/skills/persona-devtools/SKILL.md.
`;

function wiringHint(d: Detected): string {
  const onSwitch = d.data[0] ? ` onSwitch={${d.data[0].onSwitch}}` : "";
  const widget = `  <PersonaDevtools${onSwitch} />   // from "@kraftlauget/persona-devtools/react"`;
  if (d.framework === "vite") {
    return `  1. vite.config: plugins: [react(), personaDevtools()]   // from "@kraftlauget/persona-devtools/vite"
  2. In the app's root component:
${widget}`;
  }
  if (d.framework === "next") {
    return `  1. app/api/persona-devtools/[...path]/route.ts:
       import config from "@/persona-devtools.config";
       const kit = createPersonaDevtools(config);   // from "@kraftlauget/persona-devtools"
       export const GET = kit.fetch, POST = kit.fetch, PUT = kit.fetch, DELETE = kit.fetch;
  2. In the root layout, inside a client component:
${widget}`;
  }
  return `  1. Mount the routes on the dev server: app.use(nodeMiddleware(createPersonaDevtools(config)))
  2. In the app's root component:
${widget}`;
}

async function write(path: string, content: string, force: boolean, written: string[], skipped: string[]) {
  if (existsSync(path) && !force) {
    skipped.push(path);
    return;
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
  written.push(path);
}

/** `persona-devtools init`: new files only, unless --force. Changes no existing file except appending to AGENTS.md. */
export async function init({ force }: { force: boolean }) {
  const cwd = process.cwd();
  const d = await detect(cwd);
  const written: string[] = [];
  const skipped: string[] = [];

  const configName = d.typescript ? "persona-devtools.config.ts" : "persona-devtools.config.js";
  await write(join(cwd, configName), configFile(d), force, written, skipped);
  await write(join(cwd, "personas.json"), `${JSON.stringify(STARTER_PERSONAS, null, 2)}\n`, force, written, skipped);

  // The setup guide ships in the package; copying it puts it where Claude Code looks for skills.
  const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  for (const file of ["SKILL.md", "recipes.md"]) {
    const source = join(packageRoot, "skills", "persona-devtools", file);
    if (existsSync(source)) {
      await write(join(cwd, ".claude", "skills", "persona-devtools", file), await readFile(source, "utf8"), force, written, skipped);
    }
  }

  const agents = join(cwd, "AGENTS.md");
  const existing = existsSync(agents) ? await readFile(agents, "utf8") : "";
  if (!existing.includes("## Persona DevTools")) {
    await writeFile(agents, `${existing.trimEnd()}${existing ? "\n" : "# Notes for AI coding assistants\n"}${AGENTS_POINTER}`);
    written.push(agents);
  }

  const rel = (p: string) => p.slice(cwd.length + 1);
  console.log(`Persona DevTools: found ${[d.framework === "other" ? "" : d.framework, d.react ? "React" : "", ...d.auth, ...d.data.map((x) => x.name)].filter(Boolean).join(", ") || "no known framework"}.`);
  if (written.length) console.log(`\nWrote\n${written.map((p) => `  ${rel(p)}`).join("\n")}`);
  if (skipped.length) console.log(`\nKept (already there; --force to overwrite)\n${skipped.map((p) => `  ${rel(p)}`).join("\n")}`);
  if (!d.react) console.log("\nThe widget needs React for now. The routes, CLI and accessibility layer work without it.");
  console.log(`\nNext: ask Claude Code to "set up persona devtools". It follows the guide above, or wire it yourself:\n${wiringHint(d)}`);
  console.log("\nThen: start the app, press ` (backtick) or click the tab on the right edge.");
}
