---
name: persona-devtools
description: Set up or change @kraftlauget/persona-devtools in a project, so developers switch between test personas (roles, permissions, seeded data, accessibility needs) from a widget in their own app during development. Use when asked to set up persona devtools, test personas, seeded dev logins, a persona switcher or accessibility personas.
---

# Set up Persona DevTools

The goal: the developer starts the app and sees the Persona DevTools tab on the right edge. They switch personas from the widget (or with the backtick key), and the app shows that persona at once, with no reload and no logging out. This works in development only. [recipes.md](recipes.md) has a section for each auth library and data-fetching setup.

Work in this order. Don't skip the proof at the end.

## 1. Read the project before writing anything

`persona-devtools init` has usually run already. It wrote `persona-devtools.config.ts`, `personas.json` with `TODO(persona-devtools)` comments, and this file. Find and read:

- **Auth.** How a user is created, how a session is made and stored, and how the server reads it: the login route, the auth library and its session cookie or token. No login at all means **frontend-only mode** (step 2b).
- **Users and roles.** The user model, where roles or permissions live (a column, a claims object, an org membership), and the role names the app really uses.
- **Data.** The two or three tables or stores a user owns that make the app look lived in.
- **Client.** The root component; how the app learns who is signed in (a `/me` call, a session hook, a store); how it refetches (TanStack Query, SWR, Apollo, Redux, a store, or reloads).
- **Dev server.** Vite, Next.js, or a separate Node server.

## 2a. With a backend: write the auth adapter

In `persona-devtools.config.ts`, add `auth`. Each persona becomes a real user, so the app's own backend enforces its real rules:

- `ensureUser(persona)`: find the persona's user by a stable key (`<persona.id>@personas.local`), or create it the way the app's signup does, already verified. Give it the persona's `role` in the app's own terms. Return `created: true` only when it was created.
- `signIn(userId)`: create a real session with the app's auth library and return its `Set-Cookie` header. Use the library's own function. Never hand-craft a session cookie the library would issue.
- `currentUser(request)`: read the session the same way the app's middleware does.
- `resetUser(userId)`: delete what the user owns, never the user itself.

Hosted auth (Clerk, Firebase, Auth0) can't be signed in with a server cookie. See "Hosted auth" in recipes.md.

## 2b. Without a backend: frontend-only mode

Leave `auth` out. The persona then exists only in the browser. The app reads it with `usePersona()` and decides what it means: which role, which mock data. Put that mapping in one file (for example `src/persona.ts`), not spread across components. Say plainly in the code that this is a simulation, not a security control.

## 3. Roles, templates and personas

- `roles`: the app's real role ids, with a `label` and optionally a `color` and `description`. Persona DevTools shows roles; it doesn't enforce them.
- `templates`: one per kind of starting data worth testing (empty, typical, heavy). `params` become fields in the widget's editor. Seeds must be deterministic: derive everything from the index and today's date, never from chance.
- `personas.json`: three to six personas that differ in ways the screens show: a new user, a typical one, an admin, a guest. Add accessibility personas with an `accessibility` object: `vision`, `textSize`, `zoom`, `textSpacing`, `keyboardOnly`, `targetSize`, `screenReader`, `reducedMotion`.
- `commands` (optional): one or two state changes that are slow to reach by hand, such as "make 3 invoices overdue".

## 4. Wire it in

- **Vite:** `plugins: [react(), personaDevtools()]` from `@kraftlauget/persona-devtools/vite`.
- **Next.js (App Router):** `app/api/persona-devtools/[...path]/route.ts`:
  ```ts
  import { createPersonaDevtools } from "@kraftlauget/persona-devtools";
  import config from "@/persona-devtools.config";
  const kit = createPersonaDevtools(config);
  export const GET = kit.fetch, POST = kit.fetch, PUT = kit.fetch, DELETE = kit.fetch;
  ```
- **Express or another Node server:** `app.use(nodeMiddleware(createPersonaDevtools(config)))` before the app's routes.
- **The widget:** render `<PersonaDevtools />` once, near the root, from `@kraftlauget/persona-devtools/react`. Pass `onSwitch` so the app refetches who is signed in without a reload. recipes.md has the call for each data library. Components that read `usePersona()` re-render by themselves. With neither, the widget reloads the page, which always works.

You don't need `import.meta.env.DEV` around the widget: production builds resolve `/react` to a stub that renders nothing.

## 5. Prove it works

Run each step and report what it showed. Never claim a step you didn't run.

1. Start the dev server. `npx persona-devtools personas --url <origin>` lists the personas.
2. Open the app, press backtick, switch to two different personas. The screen changes without a reload. With an auth adapter, the app's own `/me` (or equivalent) answers as the new user.
3. Request `<origin>/api/persona-devtools/personas` with `Host: example.com`. It must answer 404.
4. Build for production and run `npx persona-devtools check <build dir>`. It must say OK.
5. Run the project's own tests and typecheck.
