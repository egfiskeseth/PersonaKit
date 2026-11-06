# persona-kit

Sign in to your local app as a ready-made test persona with one URL, then change its state from a palette over any screen. No passwords, no clicking through signup, the same data every time.

```text
http://localhost:5173/api/persona-kit/sign-in?as=busy
```

Press <kbd>`</kbd> on any screen to switch persona, run a dev command such as `overdue 4`, reseed the account, or create and edit personas.

The idea comes from the persona tooling in Lymi (PR #50, "add local personas, a developer panel and pnpm local"). This is a version that works in any project.

## How it fits together

| Package | What it does |
| --- | --- |
| `@persona-kit/core` | The server routes: sign-in, personas, commands. A standard `Request → Response` handler, so it runs in Express, Hono, Next.js, Remix, Workers or plain Node. `@persona-kit/core/node` adds Connect-style middleware and a JSON file store. |
| `@persona-kit/react` | `<PersonaPalette />`: the palette, the edge tab and the persona editor. |
| `@persona-kit/cli` | `persona-kit open busy`, `persona-kit run overdue 4 --as busy` and the rest, from a terminal or a script. |

Persona-kit owns everything that is the same in every project. Your project writes two things:

1. **An auth adapter**: four small functions that connect persona-kit to your app's own users and sessions.
2. **Templates and commands**: how to fill an account with data, and which state changes are worth a shortcut.

The personas themselves are data, kept in `personas.json` in your repo and edited from the palette, so the whole team shares them through code review.

## Add it to a project

```bash
pnpm add -D @persona-kit/core @persona-kit/react @persona-kit/cli
```

In Claude Code, the [setup-persona-kit skill](skills/setup-persona-kit/SKILL.md) does the steps below for you: it reads your auth and data code and writes a first config with two or three personas.

### 1. Configure it

```ts
// server/personas.config.ts
import { definePersonaKit, defineTemplate } from "@persona-kit/core";
import { fileStore } from "@persona-kit/core/node";

export default definePersonaKit({
  store: fileStore("server/personas.json"),

  auth: {
    // Find the persona's user, creating it the first time. `created: true` gets it seeded.
    async ensureUser(persona) {
      const email = `${persona.id}@personas.local`;
      const existing = await db.users.findByEmail(email);
      if (existing) return { userId: existing.id, created: false };
      const user = await db.users.create({ email, name: persona.name, emailVerified: true });
      return { userId: user.id, created: true };
    },
    // Headers that sign the browser in, exactly as your real login would.
    async signIn(userId) {
      const session = await sessions.create(userId);
      return { "Set-Cookie": sessions.cookie(session) };
    },
    // Who the request is signed in as, from your own session.
    async currentUser(request) {
      return (await sessions.fromRequest(request))?.userId ?? null;
    },
    // Remove what the account holds, for a reseed.
    async resetUser(userId) {
      await db.tasks.deleteMany({ userId });
    },
  },

  templates: {
    empty: defineTemplate({ title: "Empty account", seed: () => {} }),
    worker: defineTemplate({
      title: "Has tasks",
      params: {
        open: { type: "number", label: "Open tasks", default: 12, min: 0, max: 500 },
        overdue: { type: "number", label: "Of those, overdue", default: 3, min: 0, max: 500 },
      },
      // `params.open` is typed as a number.
      async seed({ userId, params }) {
        await db.tasks.createMany(makeTasks(userId, params));
      },
    }),
  },

  commands: {
    overdue: {
      title: "Make {count} tasks overdue",
      count: { default: 3, max: 200 },
      blocked: async ({ userId }) => ((await db.tasks.countUpcoming(userId)) ? null : "Nothing upcoming to make overdue."),
      run: async ({ userId, count }) => {
        const n = await db.tasks.makeOverdue(userId, count);
        return `${n} tasks are now overdue.`;
      },
    },
  },
});
```

Keep seeds deterministic: the same persona should produce the same data every time, so a screenshot, a bug report and a test all see the same thing. Derive titles and dates from the index and from today, never from `Math.random()`.

### 2. Mount the routes

Mount them before your own routes. They answer only under `/api/persona-kit`.

```ts
// Express, Fastify (middie), Vite middleware, node:http
import { createPersonaKit } from "@persona-kit/core";
import { nodeMiddleware } from "@persona-kit/core/node";
app.use(nodeMiddleware(createPersonaKit(config)));

// Hono
const kit = createPersonaKit(config);
app.all("/api/persona-kit/*", (c) => kit.fetch(c.req.raw));

// Next.js App Router: app/api/persona-kit/[...path]/route.ts
const kit = createPersonaKit(config);
export const GET = kit.fetch;
export const POST = kit.fetch;
export const PUT = kit.fetch;
export const DELETE = kit.fetch;
```

`fileStore` needs Node's file system. On Workers or another runtime without one, pass your own `store` (`load` and `save`), or `memoryStore(personas, { readonly: true })` to keep personas in code.

### 3. Add the palette

```tsx
import { lazy, Suspense } from "react";

// Loaded only in development, so it never reaches a production bundle.
const PersonaPalette = import.meta.env.DEV
  ? lazy(() => import("@persona-kit/react").then((m) => ({ default: m.PersonaPalette })))
  : null;

export function DevTools() {
  const queryClient = useQueryClient();
  return PersonaPalette ? (
    <Suspense fallback={null}>
      <PersonaPalette onCommandDone={() => queryClient.invalidateQueries()} />
    </Suspense>
  ) : null;
}
```

Without `onCommandDone`, the page reloads after each command. Other props: `basePath`, `hotkey` (default backtick) and `tab` (the edge tab, default on).

### 4. Starter personas

```json
{
  "personas": [
    { "id": "fresh", "name": "Fresh", "template": "empty", "group": "Start", "avatar": "🌱", "description": "Nothing yet. The first-run screens." },
    { "id": "busy", "name": "Kari Nordmann", "template": "worker", "group": "Everyday", "description": "40 open tasks, 12 overdue.", "params": { "open": 40, "overdue": 12 } }
  ]
}
```

Start with three: empty, typical, and heavy. Add one whenever someone hand-builds the same state twice.

## Using it

**Sign-in URL.** `GET /api/persona-kit/sign-in?as=<id>` creates the account on first use, seeds it, signs in and redirects. Add `returnTo=/path` to land elsewhere, `reset=1` to empty and reseed it, and `seed=0` to sign in without seeding.

**The palette.** <kbd>`</kbd> or the edge tab opens it. Type to search personas and commands; a number after a space sets a count (`overdue 4`). Arrow keys move, Enter runs, Escape goes back and then closes. Commands marked `confirm` (such as Reseed and Empty) need a second Enter and never appear under Recent. **Edit personas** lists, creates, edits and deletes personas, with a field for each param on the persona's template. Only values that differ from the template's defaults are saved. **Save and sign in fresh** saves the persona, reseeds it and signs in as it.

**The CLI.**

```bash
persona-kit personas                       # what each persona starts with
persona-kit open busy /settings            # sign in as busy on /settings, in the browser
persona-kit state --as busy
persona-kit commands --as busy             # what the palette can do to this account
persona-kit run overdue 4 --as busy
persona-kit reseed --as busy
```

`--url` defaults to `PERSONA_KIT_URL`, then `http://localhost:5173`; `--as` defaults to `PERSONA_KIT_PERSONA`.

**Built-in commands.** Every project gets `reseed` (back to the persona's starting data) and `empty` (remove everything). Define a command with the same id to replace either.

## Safety

These routes sign anyone in as anyone, so they guard themselves:

- **Off in production.** They answer 404 unless `NODE_ENV !== "production"`, or whatever `enabled` returns.
- **Localhost only.** Even when enabled, they answer only when the request's host is `localhost`, `*.localhost`, `127.x.x.x` or `[::1]`, plus anything in `allowedHosts` (a Docker service name, say). Don't add a public hostname there.
- **Writes are JSON from this machine.** Commands and persona edits need `Content-Type: application/json` and, when the browser sends an `Origin`, a loopback one. So another site can't post a form to them, and the browser's CORS rules stop it from sending JSON.
- **Links from elsewhere can sign in but not reset.** A sign-in link clicked in a chat or a pull request works, but `reset=1` is ignored when the browser reports the request as cross-site.
- **Only safe redirects.** `returnTo` and `landing` must be paths on the same origin.
- **Keep the palette out of production bundles** with the `import.meta.env.DEV` pattern above.

## Develop persona-kit

```bash
nvm use            # Node 22
pnpm install
pnpm test          # core handler and palette search
pnpm typecheck
pnpm dev           # builds the packages, runs the example on Vite + Express
```

`examples/shop` is Kraftlauget Shop, a small merch store for demonstrating persona switching. It has six personas: Elise (developer), Geir Magne (administrator), Amanda (staff, 30 % off), Svein Fiskeseth (family, 15 % off), and two anonymous guests, Knut and Miles Magne. They share one `shopper` template with `role`, `experience` and `customer` params; permissions and discounts follow from the role (`examples/shop/src/persona.ts`). Products, orders and carts are mock data in the browser; the server only runs persona-kit. Vite picks the next free port when 5173 is taken; pass `--url` to the CLI if so.

The shop can also switch persona without a reload, for a browser extension or the console. See the comment at the top of `examples/shop/src/persona.ts`:

```js
window.postMessage({ type: "persona-kit:set", persona: "amanda" }, "*");  // a persona from personas.json
window.postMessage({ type: "persona-kit:set", persona: { name: "Kim", role: "family", discountPercentage: 20 } }, "*"); // ad hoc
```

Twelve more personas, under Accessibility, simulate accessibility needs: no colours, colour blindness, blurred vision, 200 % text, WCAG text spacing, keyboard only, small click targets and a simulated screen reader. Zoom and reduced motion are emulated in the page until the extension applies them for real; high contrast needs the extension. A scrolling news ticker under the header (with a pause button) shows reduced motion at work. Any need can be layered on any persona with `{ type: "persona-kit:accessibility", accessibility: { vision: "grayscale" } }`. See [docs/extension-accessibility.md](docs/extension-accessibility.md).

The shop announces each change as a `persona-kit:active` message (with `isAuthenticated`, `discountPercentage` and `permissions`) and as `data-persona` / `data-role` / `data-experience` / `data-discount` on `<html>`.

Not covered yet:

- Saving a hand-built account as a new persona (`exportAccount` and `importAccount` on the adapter).
- Dragging the edge tab.
- Ready-made auth adapters for Better Auth, Auth.js and Supabase.
- Component tests for the palette. It has been checked by hand in Chrome, but the full-screen phone layout has not been checked on a real phone width.
