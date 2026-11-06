# Recipes

These are starting points. Check each library's current docs for exact function names: they change between major versions. The rules stay the same: sign in through the library's own session API, and never hand-craft its cookie.

## Auth adapters

### Your own session table or cookie (express-session, iron-session, custom)

```ts
auth: {
  async ensureUser(persona) {
    const email = `${persona.id}@personas.local`;
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) return { userId: existing.id, created: false };
    const user = await db.user.create({ data: { email, name: persona.name, role: persona.role ?? "member", emailVerified: true } });
    return { userId: user.id, created: true };
  },
  async signIn(userId) {
    const session = await sessions.create(userId);          // the app's own function
    return { "Set-Cookie": sessions.serializeCookie(session) };
  },
  async currentUser(request) {
    return (await sessions.fromRequest(request))?.userId ?? null;
  },
  async resetUser(userId) {
    await db.project.deleteMany({ where: { ownerId: userId } });
  },
},
```

- **iron-session:** look for a helper the app already uses to seal a session, and return the sealed cookie with the session's cookie name and options.

### Auth.js (next-auth) with a database adapter

- **Database sessions:** create a row in the sessions table through the adapter (`adapter.createSession({ sessionToken, userId, expires })`). Return the session cookie under the name Auth.js uses: `authjs.session-token`, or `next-auth.session-token` in v4. Over http on localhost it has no `__Secure-` prefix.
- **JWT sessions:** encode with Auth.js's own `encode` from `next-auth/jwt` (or `@auth/core/jwt`), with the same secret and salt.

### Better Auth

- Create the user through Better Auth's server API, with the email marked verified.
- Create the session with its internal adapter (`(await auth.$context).internalAdapter.createSession(userId)`).
- Return the session token cookie, signed with Better Auth's own cookie helpers, not by hand.

### Supabase Auth

- **Users:** `supabase.auth.admin.createUser({ email, email_confirm: true, user_metadata: { role } })`, using the service-role key, only on the dev server.
- **Sign-in:** the session is a client-side token. Instead of a cookie, sign in on the client in `onSwitch`. Give each persona the same known dev password, from an env var, and call `supabase.auth.signInWithPassword` as that user. Then return no cookie from `signIn`: return `{}`.

### Hosted auth (Clerk, Firebase, Auth0)

The provider owns the session, so a server can't set its cookie. Split the work:

- **Server (`auth.signIn`):** return `{}`. Create the user in `ensureUser` through the provider's admin API.
- **Client (`onSwitch`):** ask a small dev-only endpoint for a one-time sign-in token, then sign in with the provider's SDK:
  - **Firebase:** `admin.auth().createCustomToken(uid)` on the server, then `signInWithCustomToken(auth, token)` on the client.
  - **Clerk:** a sign-in token from the backend API, then `signIn.create({ strategy: "ticket", ticket })`.

## onSwitch: let the app catch up without a reload

| The app learns who is signed in through | `onSwitch` |
|---|---|
| TanStack Query | `() => queryClient.invalidateQueries()` |
| SWR | `() => mutate(() => true)` |
| Apollo Client | `() => apolloClient.resetStore()` |
| RTK Query | `() => store.dispatch(api.util.resetApiState())` |
| A Zustand or Redux auth store | the store's own "load current user" action |
| Auth.js `useSession` | `() => update()` from `useSession()`, or `getSession()` |
| Only on page load | leave it out: the widget reloads the page |

## Frontend-only mode (no backend)

```ts
// persona-devtools.config.ts: no `auth`
export default defineConfig({
  store: fileStore(new URL("./personas.json", import.meta.url)),
  roles: { admin: { label: "Admin" }, customer: { label: "Customer" }, guest: { label: "Guest" } },
  templates: { shopper: defineTemplate({ title: "Shopper", params: { customer: { type: "select", default: "none", options: ["none", "c1", "c2"] } }, seed: () => {} }) },
});
```

```tsx
// src/persona.ts: the one place the app maps a persona to its own terms
import { usePersona as usePersonaDevtools } from "@egfiskeseth/persona-devtools/react";

const PERMISSIONS = { admin: { manage: true }, customer: { manage: false }, guest: { manage: false } } as const;

export function useCurrentUser() {
  const { persona, ready } = usePersonaDevtools<{ customer: string }>();
  const role = (persona?.role ?? "guest") as keyof typeof PERMISSIONS;
  return { ready, name: persona?.name ?? "Guest", role, can: PERMISSIONS[role], customerId: persona?.params.customer };
}
```

This is a simulation for development. It decides what the interface shows, not what anyone may do.
