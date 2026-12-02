# Persona DevTools

Switch between test personas inside your own app while you develop. A widget on the edge of every screen lets you become an admin, a new user, a guest or a screen-reader user in a couple of keystrokes, without logging out and usually without a reload.

```bash
npm install -D @egfiskeseth/persona-devtools
npx persona-devtools init
# then ask Claude Code: "set up persona devtools"
```

The tab on the right edge shows who you are signed in as; hover over it to see the name. Press <kbd>`</kbd>, or click the tab, to open the widget:
- **At the top:** the current persona, their role and any accessibility needs being simulated.
- **The list:** every persona, grouped and tagged with their role, followed by the project's dev commands. Click one, or use <kbd>↑</kbd> <kbd>↓</kbd> and <kbd>Enter</kbd>; <kbd>Esc</kbd> closes.
- **Edit personas:** the button in the top corner. Create, change or remove personas, including their role and accessibility needs.

From the widget, commands run with their default count. To choose a count, use the CLI: `persona-devtools run overdue 4 --as busy`.

It works in development only: production builds get an empty widget, and the server routes answer only on localhost.

## How it fits together

| Part | What it does |
|---|---|
| **`personas.json`** | The personas: name, role, template params, accessibility needs. Edited from the widget and committed, so the whole team shares them. |
| **`persona-devtools.config.ts`** | The project's half: roles, templates (how an account is filled) and, for apps with a backend, an `auth` adapter that signs in through the app's own login. |
| **The routes** | Served by the Vite plugin, a Next.js route or Express middleware, in development only. |
| **`<PersonaDevtools />`** | The widget. |
| **`usePersona()`** | The active persona, for apps that read it directly. |

| Entry | Contents |
|---|---|
| `@egfiskeseth/persona-devtools` | `defineConfig`, `defineTemplate`, `createPersonaDevtools` (a `Request → Response` handler for any server), types |
| `…/vite` | `personaDevtools()`, a Vite plugin |
| `…/node` | `nodeMiddleware` for Express and Connect, and `fileStore` |
| `…/react` | `<PersonaDevtools />`, `usePersona()`, `switchPersona()`, `setAccessibility()` |
| `…/a11y` | The accessibility layer on its own |
| `persona-devtools` (bin) | `init`, `check`, and `open`, `run`, `state` for scripts |

## Install

The package is shared privately through GitHub Packages. You can install it once you have read access to the GitHub repository `egfiskeseth/PersonaKit`; ask Elise for an invite.

1. **Create a GitHub token:** a classic personal access token with the `read:packages` scope (GitHub → Settings → Developer settings → Personal access tokens).
2. **Make it available as `GITHUB_TOKEN`** in your shell, for example in `~/.zshrc`. Never commit it.
3. **Add an `.npmrc` to the project**, next to `package.json`:

   ```ini
   @egfiskeseth:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
   ```

4. **Install:** `npm install -D @egfiskeseth/persona-devtools`.

In GitHub Actions, give the workflow `permissions: packages: read` and pass a token that can read the package.

## Set up

`npx persona-devtools init`:
1. Detects the framework, the auth library and the data-fetching library.
2. Writes `persona-devtools.config.ts` and `personas.json` with `TODO(persona-devtools)` comments.
3. Copies the setup guide to `.claude/skills/persona-devtools/` and points `AGENTS.md` at it.

It never overwrites a file without `--force`. Ask Claude Code (or another assistant) to "set up persona devtools", and it follows the guide that init copied (`SKILL.md`, with `recipes.md` for each auth and data-fetching library). Or wire it yourself:

```ts
// vite.config.ts
import { personaDevtools } from "@egfiskeseth/persona-devtools/vite";
export default defineConfig({ plugins: [react(), personaDevtools()] });
```

```tsx
// the app's root component
import { PersonaDevtools } from "@egfiskeseth/persona-devtools/react";
<PersonaDevtools onSwitch={() => queryClient.invalidateQueries()} />
```

- **Next.js:** add `app/api/persona-devtools/[...path]/route.ts` exporting `createPersonaDevtools(config).fetch` as `GET`, `POST`, `PUT` and `DELETE`.
- **Express:** `app.use(nodeMiddleware(createPersonaDevtools(config)))`.

### Configure it

```ts
// persona-devtools.config.ts
import { defineConfig, defineTemplate } from "@egfiskeseth/persona-devtools";
import { fileStore } from "@egfiskeseth/persona-devtools/node";

export default defineConfig({
  store: fileStore(new URL("./personas.json", import.meta.url)),
  roles: { admin: { label: "Admin", color: "#f0b429" }, member: { label: "Member" }, guest: { label: "Guest" } },
  templates: {
    worker: defineTemplate({
      title: "Has tasks",
      params: { open: { type: "number", label: "Open tasks", hint: "Tasks waiting in the inbox", default: 12, min: 0, max: 500 } },
      async seed({ userId, params }) { await db.tasks.createMany(makeTasks(userId, params.open)); },
    }),
  },
  // With a backend: each persona is a real user, and the backend enforces its real rules.
  auth: { ensureUser, signIn, currentUser, resetUser },
  // Optional: state changes that are slow to reach by hand.
  commands: { overdue: { title: "Make {count} tasks overdue", count: { default: 3, max: 200 }, run: makeOverdue } },
});
```

- **Leave `auth` out** for an app without a backend. The persona then lives only in the browser, and the app reads it with `usePersona()`. The example shop in this package's repository works this way.
- **Keep seeds deterministic:** the same persona should give the same data every time.
- **Give params a `hint`:** one short line, shown under the field in the widget's editor, on what the setting changes in the account.
- **Avatars** can be an emoji, an image URL or path, or a `data:image/…` URI. Leave it empty for initials.

### After a switch

The widget signs in without leaving the page, then lets the app catch up:
- **`onSwitch` given:** it calls `onSwitch`.
- **No `onSwitch`, but components use `usePersona()`:** it does nothing, because those components re-render by themselves.
- **Neither:** it reloads the page.

## Accessibility personas

Every project gets twelve accessibility personas built in, each with its own icon, listed as guests under "Accessibility":

| Persona | Need |
|---|---|
| Mona | No colours (achromatopsia) |
| Ravn, Pia, Tia | Colour blindness: green-blind, red-blind, blue-yellow-blind |
| Grete | Cataract: blurred vision, low contrast |
| Synnøve | Browser text size 200 % |
| Leif | 400 % zoom (WCAG reflow) |
| Sigurd | Blind: simulated screen reader and keyboard only |
| Kari | Keyboard only |
| Tor | Hand tremor: small click targets outlined |
| Dina | Dyslexia: WCAG text spacing |
| Mira | Reduced motion |

- **They use the project's first template**, and the `guest` role when the config has one. Choose otherwise with `accessibilityPersonas: { template, role, group }`, or turn them off with `accessibilityPersonas: false`.
- **A persona in `personas.json` with the same id replaces the built-in one.** Saving a built-in persona from the widget does that for you.

Any persona can also carry its own accessibility needs, set in the widget's editor or in `personas.json`:

```json
{ "id": "sigurd", "name": "Sigurd", "template": "standard", "role": "guest",
  "accessibility": { "screenReader": true, "keyboardOnly": true } }
```

- **`vision`:** greyscale, protanopia, deuteranopia, tritanopia, or blurred with low contrast.
- **`textSize`:** the browser's text size, 150 or 200 %. Only rem/em-based text grows, as it does for real users.
- **`zoom`:** emulated browser zoom at 200 or 400 %, including the narrow-screen layout.
- **`textSpacing`:** the WCAG 1.4.12 text-spacing values.
- **`keyboardOnly`:** the mouse is blocked.
- **`targetSize`:** outlines click targets under 24 × 24 px.
- **`screenReader`:** a simulated reader, with speech and a log.
- **`reducedMotion`:** emulated `prefers-reduced-motion`.

You can also add needs on top of any persona from the console, with `personaDevtools.accessibility({ vision: "grayscale" })`.

The simulations apply to your app, not to the widget: it keeps its colours, its size and its spacing, and takes the mouse even when a persona is keyboard only.

These simulations find problems fast; they don't prove a page is accessible. Test with VoiceOver (⌘F5) or NVDA, and with real users. Forced colours (Windows high contrast) can't be emulated from a page. Use Chrome DevTools: Rendering → Emulate CSS media feature `forced-colors`.

## Development only

1. **The widget:** `…/react` has a `"production"` export condition. Vite and webpack (including Next.js) pick it in production builds, so even an unguarded `<PersonaDevtools />` ships as a component that renders nothing.
2. **The Vite plugin** only runs on the dev server (`apply: "serve"`).
3. **The routes** answer 404 when `NODE_ENV` is `production` (or when `enabled` returns false), and on any host but `localhost`, `*.localhost`, `127.x.x.x`, `[::1]` and `allowedHosts`. Writes must be JSON from this machine. Sign-in links from other sites can sign in but never reset data.
4. **`npx persona-devtools check dist`** fails when the widget is in a build. Run it in CI after the production build.

Without `auth`, roles and permissions are an interface simulation, not a security control. With `auth`, Persona DevTools never grants anything itself: it signs in as a real user, and the backend decides what that user may do.

## The CLI

```bash
persona-devtools init                         # set up a project
persona-devtools check dist                   # no widget in the production build
persona-devtools personas                     # list them
persona-devtools open amanda /cart            # sign in as amanda on /cart, in the browser
persona-devtools run overdue 4 --as busy
```

- `--url` defaults to `PERSONA_DEVTOOLS_URL`, then `http://localhost:5173`.
- `--as` defaults to `PERSONA_DEVTOOLS_PERSONA`.

## Develop this repo

```bash
nvm use            # Node 22
pnpm install
pnpm test          # handler and validation
pnpm typecheck
pnpm dev           # builds the package, runs examples/shop on Vite
```

`examples/shop` is Kraftlauget Shop, a merch store for demonstrating the package:
- **Six role personas:** developer, administrator, staff with 30 % off, family with 15 % off, and two guests.
- **All twelve accessibility personas.** Eleven are stored copies in `personas.json`, with their icons in `public/avatars`; Tia comes built in.
- **No backend:** the Vite plugin serves the routes, and `src/persona.ts` maps the persona to the shop's roles and permissions.

**Publishing:** bump `version` in `packages/persona-devtools/package.json`, commit, and push a matching tag (`git tag v0.2.0 && git push --tags`). The Publish workflow builds, tests, checks the shop's production bundle and publishes to GitHub Packages with the workflow's own token. Only people with access to the repository can install it.

Not covered yet:
- A widget for frameworks other than React. The core, routes, CLI and accessibility layer don't depend on React.
- Saving a hand-built account as a new persona.
- Ready-made auth adapters (there are recipes).

## Licence

Persona DevTools is based on persona tooling by Kateryna Porshnieva and is licensed under her terms, the [Functional Source License 1.1, MIT Future License](LICENSE) (FSL-1.1-MIT). Elise Fiskeseth's changes and additions are under the same terms.

- **Allowed:** using it for your own work and inside your organisation, changing it, and sharing it, as long as the licence and the copyright notices come along.
- **Not allowed:** offering it, or something substantially similar, to others as a commercial product or service.
- **After two years:** each version may also be used under the MIT licence, two years after its original release.

`LICENSE` has the full terms.
