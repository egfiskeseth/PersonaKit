---
name: setup-persona-devtools
description: Add persona-devtools to a project, so developers sign in locally as ready-made test personas and change their state from a palette. Use when asked to set up personas, test accounts, seeded dev logins or a dev palette in a web project. Skip projects with no user accounts.
---

# Set up persona-devtools

The goal is one URL, `/api/persona-devtools/sign-in?as=<persona>`, that signs a developer in to a seeded local account, plus the palette on every screen. The [README](../../README.md) is the reference for every option; this is the order of work.

## 1. Read the project before writing anything

Find and read:

- **Auth.** How a user is created, how a session is made and stored, and how the server reads the session from a request. Look for the login or signup route, a session or auth library (Better Auth, Auth.js, Lucia, Supabase, Clerk, Passport, iron-session) and its cookie name.
- **Data.** The ORM or query layer and the two or three tables a user owns that make the app look lived in.
- **Server.** Express, Hono, Fastify, Next.js App Router, Remix or something else, and where routes are registered.
- **Client.** The React root, and how the app refreshes data (TanStack Query, SWR, a store, or reloads).

If the project has no user accounts, stop and say so: persona-devtools has nothing to sign in to.

## 2. Write the adapter

Create `personas.config.ts` beside the server code, with `auth`, `templates`, `commands` and `store: fileStore(...)` (see the README's "Configure it").

- `ensureUser`: key the account on the persona id, for example `<id>@personas.local`, and create it the way the app's own signup does, already verified, so no email stands in the way. Return `created: true` only on creation.
- `signIn`: create a real session through the app's auth library and return its `Set-Cookie`. Never fake the cookie format by hand when the library has a function for it.
- `currentUser`: read the session the same way the app's own middleware does.
- `resetUser`: delete what the user owns, but never the user row itself.

Write two templates: an empty account, and a typical one with params for the two or three counts that change how screens look. Keep seeds deterministic: derive everything from the index and today's date, never from chance.

Add one or two commands for states that are slow to reach by hand, such as "make N items due" or "finish onboarding".

## 3. Mount it and add the palette

Mount the routes before the app's own routes (README "Mount the routes"). Add the palette behind `import.meta.env.DEV`, or the framework's equivalent, with `lazy`, and pass `onCommandDone` that refreshes the app's data layer.

Write `personas.json` with three personas: `fresh` (empty), a typical one, and a heavy one.

## 4. Prove it

Start the app, then:

1. `persona-devtools personas --url <origin>` lists the three personas.
2. Open `<origin>/api/persona-devtools/sign-in?as=<typical>` and confirm the app shows that persona's data.
3. Press backtick, run a command, and confirm the screen updates.
4. Request `/api/persona-devtools/personas` with `Host: example.com` and confirm a 404.
5. Run the project's own tests and build, and confirm the production bundle doesn't contain `persona-devtools`.

Report what each step showed. Don't claim a step you didn't run.
