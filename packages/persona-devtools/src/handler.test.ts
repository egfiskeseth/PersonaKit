import { describe, expect, it } from "vitest";
import { createPersonaDevtools, defineTemplate, memoryStore, type PersonaDevtoolsConfig } from "./index";

function setup(overrides: Partial<PersonaDevtoolsConfig> = {}) {
  const accounts = new Map<string, { items: number }>();
  const sessions = new Map<string, string>();
  const seeds: string[] = [];
  let next = 0;

  const config: PersonaDevtoolsConfig = {
    enabled: true,
    // Most tests are about the project's own personas; the built-in ones have their own tests.
    accessibilityPersonas: false,
    store: memoryStore([
      { id: "fresh", name: "Fresh", template: "empty" },
      { id: "busy", name: "Kari", template: "items", params: { items: 7 } },
    ]),
    templates: {
      empty: defineTemplate({ title: "Empty", seed: () => {} }),
      items: defineTemplate({
        title: "Has items",
        params: { items: { type: "number", default: 3, min: 0, max: 100 } },
        seed: ({ userId, params }) => {
          seeds.push(userId);
          const account = accounts.get(userId);
          if (account) account.items = params.items;
        },
      }),
    },
    auth: {
      ensureUser: (persona) => {
        const userId = `user-${persona.id}`;
        const created = !accounts.has(userId);
        if (created) accounts.set(userId, { items: 0 });
        return { userId, created };
      },
      signIn: (userId) => {
        const sid = `s${next++}`;
        sessions.set(sid, userId);
        return { "Set-Cookie": `sid=${sid}; Path=/; HttpOnly` };
      },
      currentUser: (request) => {
        const sid = /(?:^|;\s*)sid=([^;]+)/.exec(request.headers.get("cookie") ?? "")?.[1];
        return (sid && sessions.get(sid)) || null;
      },
      resetUser: (userId) => {
        const account = accounts.get(userId);
        if (account) account.items = 0;
      },
    },
    commands: {
      add: {
        title: "Add {count} items",
        count: { default: 5, max: 20 },
        run: ({ userId, count }) => {
          const account = accounts.get(userId);
          if (account) account.items += count;
          return `Added ${count}.`;
        },
      },
    },
    ...overrides,
  };
  const kit = createPersonaDevtools(config);
  return { kit, accounts, seeds };
}

const BASE = "http://localhost:5173/api/persona-devtools";

/** Signs in and returns the cookies a browser would send next. */
async function signIn(kit: ReturnType<typeof setup>["kit"], query: string) {
  const response = await kit.fetch(new Request(`${BASE}/sign-in?${query}`));
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return { response, cookie };
}

function post(path: string, cookie: string, body: unknown = {}, headers: Record<string, string> = {}) {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json", origin: "http://localhost:5173", ...headers },
    body: JSON.stringify(body),
  });
}

describe("routing and the localhost guard", () => {
  it("leaves requests outside the base path to the app", async () => {
    const { kit } = setup();
    expect(await kit.handle(new Request("http://localhost:5173/api/tasks"))).toBeNull();
    expect(await kit.handle(new Request("http://localhost:5173/api/persona-devtoolschen"))).toBeNull();
  });

  it("answers 404 on a host that is not this machine", async () => {
    const { kit } = setup();
    const response = await kit.fetch(new Request("https://app.example.com/api/persona-devtools/personas"));
    expect(response.status).toBe(404);
  });

  it("answers 404 when disabled, as in production", async () => {
    const { kit } = setup({ enabled: false });
    expect((await kit.fetch(new Request(`${BASE}/personas`))).status).toBe(404);
  });

  it("accepts 127.0.0.1 and an explicitly allowed host", async () => {
    const { kit } = setup({ allowedHosts: ["web"] });
    expect((await kit.fetch(new Request("http://127.0.0.1:3000/api/persona-devtools/personas"))).status).toBe(200);
    expect((await kit.fetch(new Request("http://web:3000/api/persona-devtools/personas"))).status).toBe(200);
  });
});

describe("sign-in", () => {
  it("creates and seeds the account once, signs in and redirects", async () => {
    const { kit, accounts, seeds } = setup();
    const { response } = await signIn(kit, "as=busy&returnTo=/tasks");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/tasks");
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringMatching(/^sid=/),
      expect.stringMatching(/^pd_persona=busy:user-busy;/),
    ]);
    expect(accounts.get("user-busy")).toEqual({ items: 7 });

    await signIn(kit, "as=busy");
    expect(seeds).toEqual(["user-busy"]);
  });

  it("reseeds with reset=1 and leaves data alone with seed=0", async () => {
    const { kit, accounts, seeds } = setup();
    const first = await signIn(kit, "as=busy");
    await kit.fetch(post("/commands/add", first.cookie, { count: 3 }));
    expect(accounts.get("user-busy")).toEqual({ items: 10 });

    await signIn(kit, "as=busy&reset=1");
    expect(accounts.get("user-busy")).toEqual({ items: 7 });
    expect(seeds).toHaveLength(2);

    await signIn(kit, "as=busy&reset=1&seed=0");
    expect(accounts.get("user-busy")).toEqual({ items: 0 });
  });

  it("never redirects off this origin", async () => {
    const { kit } = setup();
    for (const returnTo of ["https://evil.example", "//evil.example", "/\\evil.example"]) {
      const { response } = await signIn(kit, `as=fresh&returnTo=${encodeURIComponent(returnTo)}`);
      expect(response.headers.get("location")).toBe("/");
    }
  });

  it("lets a link from another site sign in but not reset", async () => {
    const { kit, accounts } = setup();
    const first = await signIn(kit, "as=busy");
    await kit.fetch(post("/commands/add", first.cookie, { count: 3 }));
    const response = await kit.fetch(
      new Request(`${BASE}/sign-in?as=busy&reset=1`, { headers: { "sec-fetch-site": "cross-site" } }),
    );
    expect(response.status).toBe(303);
    expect(accounts.get("user-busy")).toEqual({ items: 10 });
  });

  it("names an unknown persona", async () => {
    const { kit } = setup();
    const { response } = await signIn(kit, "as=nobody");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "No persona called nobody." });
  });
});

describe("state and commands", () => {
  it("knows the signed-in persona", async () => {
    const { kit } = setup();
    const { cookie } = await signIn(kit, "as=busy");
    const state = await (await kit.fetch(new Request(`${BASE}/state`, { headers: { cookie } }))).json();
    expect(state).toMatchObject({ userId: "user-busy", persona: { id: "busy", params: { items: 7 } } });
  });

  it("forgets the persona when the app's session belongs to someone else", async () => {
    const { kit } = setup();
    const busy = await signIn(kit, "as=busy");
    const fresh = await signIn(kit, "as=fresh");
    const sid = fresh.cookie.split("; ")[0];
    const personaCookie = busy.cookie.split("; ")[1];
    const state = await (
      await kit.fetch(new Request(`${BASE}/state`, { headers: { cookie: `${sid}; ${personaCookie}` } }))
    ).json();
    expect(state).toEqual({ userId: "user-fresh", persona: null });
  });

  it("blocks every command until someone signs in", async () => {
    const { kit } = setup();
    const { commands } = await (await kit.fetch(new Request(`${BASE}/commands`))).json();
    expect(commands.map((c: { id: string }) => c.id)).toEqual(["reseed", "empty", "add"]);
    expect(commands.every((c: { blocked: string }) => c.blocked === "Sign in as a persona first.")).toBe(true);
    expect((await kit.fetch(post("/commands/add", ""))).status).toBe(401);
  });

  it("runs a command with its default count and caps a larger one", async () => {
    const { kit, accounts } = setup();
    const { cookie } = await signIn(kit, "as=fresh");
    expect(await (await kit.fetch(post("/commands/add", cookie))).json()).toEqual({ message: "Added 5.", count: 5 });
    expect(await (await kit.fetch(post("/commands/add", cookie, { count: 99 }))).json()).toMatchObject({ count: 20 });
    expect(accounts.get("user-fresh")).toEqual({ items: 25 });
    expect((await kit.fetch(post("/commands/add", cookie, { count: 0 }))).status).toBe(400);
  });

  it("reseeds through the built-in command", async () => {
    const { kit, accounts } = setup();
    const { cookie } = await signIn(kit, "as=busy");
    await kit.fetch(post("/commands/add", cookie, { count: 2 }));
    const response = await kit.fetch(post("/commands/reseed", cookie));
    expect(await response.json()).toMatchObject({ message: "Kari is back to their starting data." });
    expect(accounts.get("user-busy")).toEqual({ items: 7 });
  });

  it("refuses writes that are not JSON or come from another site", async () => {
    const { kit } = setup();
    const { cookie } = await signIn(kit, "as=fresh");
    const form = new Request(`${BASE}/commands/empty`, {
      method: "POST",
      headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
      body: "",
    });
    expect((await kit.fetch(form)).status).toBe(415);
    expect((await kit.fetch(post("/commands/empty", cookie, {}, { origin: "https://evil.example" }))).status).toBe(403);
  });
});

describe("editing personas", () => {
  function put(id: string, body: unknown) {
    return new Request(`${BASE}/personas/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("creates a persona from a template and lists it with resolved params", async () => {
    const { kit } = setup();
    const response = await kit.fetch(put("tidy", { create: true, persona: { id: "tidy", name: " Ola ", template: "items" } }));
    expect(response.status).toBe(200);
    const { personas } = await (await kit.fetch(new Request(`${BASE}/personas`))).json();
    expect(personas.at(-1)).toEqual({ id: "tidy", name: "Ola", template: "items", params: { items: 3 }, templateTitle: "Has items" });
  });

  it("rejects bad ids, unknown templates and out-of-range params", async () => {
    const { kit } = setup();
    const cases: [unknown, string][] = [
      [{ id: "Bad Id", name: "x", template: "items" }, "id must be"],
      [{ id: "x", name: "x", template: "nope" }, "template must be one of empty, items"],
      [{ id: "x", name: "x", template: "items", params: { items: 500 } }, "items must be at most 100"],
      [{ id: "x", name: "x", template: "items", landing: "https://evil.example" }, "landing must be a path"],
    ];
    for (const [persona, error] of cases) {
      const id = (persona as { id: string }).id;
      const response = await kit.fetch(put(encodeURIComponent(id), { persona }));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toContain(error);
    }
  });

  it("will not create over an existing persona, but renames in place", async () => {
    const { kit } = setup();
    expect((await kit.fetch(put("busy", { create: true, persona: { id: "busy", name: "x", template: "empty" } }))).status).toBe(409);
    await kit.fetch(put("kari", { renameFrom: "busy", persona: { id: "kari", name: "Kari", template: "items" } }));
    const { personas } = await (await kit.fetch(new Request(`${BASE}/personas`))).json();
    expect(personas.map((p: { id: string }) => p.id)).toEqual(["fresh", "kari"]);
  });

  it("deletes a persona", async () => {
    const { kit } = setup();
    const response = await kit.fetch(
      new Request(`${BASE}/personas/fresh`, { method: "DELETE", headers: { "content-type": "application/json" } }),
    );
    expect(response.status).toBe(200);
    const { personas } = await (await kit.fetch(new Request(`${BASE}/personas`))).json();
    expect(personas.map((p: { id: string }) => p.id)).toEqual(["busy"]);
  });

  it("offers no editing from a read-only store", async () => {
    const { kit } = setup({ store: memoryStore([], { readonly: true }) });
    const response = await kit.fetch(put("x", { persona: { id: "x", name: "x", template: "empty" } }));
    expect(response.status).toBe(405);
  });
});

describe("switching without a reload (POST /session)", () => {
  it("signs in through the app's auth and answers with the persona", async () => {
    const { kit, accounts } = setup();
    const response = await kit.fetch(post("/session", "", { persona: "busy" }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { userId: string; persona: { id: string; params: { items: number } } };
    expect(body.persona.id).toBe("busy");
    expect(body.persona.params.items).toBe(7);
    expect(accounts.get("user-busy")?.items).toBe(7);
    const cookies = response.headers.getSetCookie().join(" ");
    expect(cookies).toContain("sid=");
    expect(cookies).toContain("pd_persona=busy");
  });

  it("refuses a switch from another site", async () => {
    const { kit } = setup();
    const response = await kit.fetch(post("/session", "", { persona: "busy" }, { origin: "https://evil.example" }));
    expect(response.status).toBe(403);
  });

  it("refuses a form post, which needs no CORS preflight", async () => {
    const { kit } = setup();
    const response = await kit.fetch(post("/session", "", { persona: "busy" }, { "content-type": "application/x-www-form-urlencoded" }));
    expect(response.status).toBe(415);
  });
});

describe("without auth (frontend-only apps)", () => {
  it("switches with its own cookie, and /state reads it back", async () => {
    const { kit } = setup({ auth: undefined });
    const response = await kit.fetch(post("/session", "", { persona: "busy" }));
    expect(response.status).toBe(200);
    const cookie = response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    expect(cookie).toContain("pd_persona=busy");
    const state = (await (await kit.fetch(new Request(`${BASE}/state`, { headers: { cookie } }))).json()) as { persona: { id: string } | null };
    expect(state.persona?.id).toBe("busy");
  });

  it("offers no reseed or empty, since there is no account to change", async () => {
    const { kit } = setup({ auth: undefined });
    const { cookie } = await signIn(kit, "as=busy");
    const { commands } = (await (await kit.fetch(new Request(`${BASE}/commands`, { headers: { cookie } }))).json()) as { commands: { id: string }[] };
    expect(commands.map((c) => c.id)).toEqual(["add"]);
  });
});

describe("roles and accessibility on personas", () => {
  const roles = { admin: { label: "Administrator" }, guest: { label: "Guest" } };

  it("lists the roles with the personas", async () => {
    const { kit } = setup({ roles });
    const data = (await (await kit.fetch(new Request(`${BASE}/personas`))).json()) as { roles: typeof roles };
    expect(data.roles).toEqual(roles);
  });

  it("saves a known role and only the accessibility needs that are on", async () => {
    const { kit } = setup({ roles });
    const persona = {
      id: "mona",
      name: "Mona",
      template: "empty",
      role: "guest",
      accessibility: { vision: "grayscale", zoom: "100", keyboardOnly: false, screenReader: true, made: "up" },
    };
    const response = await kit.fetch(new Request(`${BASE}/personas/mona`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ persona, create: true }) }));
    expect(response.status).toBe(200);
    const { persona: saved } = (await response.json()) as { persona: { role: string; accessibility: Record<string, unknown> } };
    expect(saved.role).toBe("guest");
    expect(saved.accessibility).toEqual({ vision: "grayscale", screenReader: true });
  });

  it("refuses a role the config does not define", async () => {
    const { kit } = setup({ roles });
    const persona = { id: "x", name: "X", template: "empty", role: "superuser" };
    const response = await kit.fetch(new Request(`${BASE}/personas/x`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ persona, create: true }) }));
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toContain("admin, guest");
  });
});

describe("built-in accessibility personas", () => {
  it("lists them after the project's own, in its first template and guest role", async () => {
    const { kit } = setup({ accessibilityPersonas: true, roles: { admin: { label: "Admin" }, guest: { label: "Guest" } } });
    const { personas } = (await (await kit.fetch(new Request(`${BASE}/personas`))).json()) as {
      personas: { id: string; template: string; role?: string; builtIn?: boolean; accessibility?: Record<string, unknown> }[];
    };
    expect(personas.slice(0, 2).map((p) => p.id)).toEqual(["fresh", "busy"]);
    const mona = personas.find((p) => p.id === "mona");
    expect(mona).toMatchObject({ template: "empty", role: "guest", builtIn: true, accessibility: { vision: "grayscale" } });
    expect(personas.filter((p) => p.builtIn).length).toBe(12);
  });

  it("can be switched to", async () => {
    const { kit } = setup({ auth: undefined, accessibilityPersonas: true });
    const response = await kit.fetch(post("/session", "", { persona: "sigurd" }));
    expect(((await response.json()) as { persona: { accessibility: unknown } }).persona.accessibility).toEqual({ screenReader: true, keyboardOnly: true });
  });

  it("gives way to a project persona with the same id", async () => {
    const { kit } = setup({ accessibilityPersonas: true, store: memoryStore([{ id: "mona", name: "Our Mona", template: "empty" }]) });
    const { personas } = (await (await kit.fetch(new Request(`${BASE}/personas`))).json()) as { personas: { id: string; name: string }[] };
    expect(personas.filter((p) => p.id === "mona").map((p) => p.name)).toEqual(["Our Mona"]);
  });

  it("can be turned off, and can't be deleted", async () => {
    const off = setup({ accessibilityPersonas: false });
    const { personas } = (await (await off.kit.fetch(new Request(`${BASE}/personas`))).json()) as { personas: unknown[] };
    expect(personas.length).toBe(2);
    const { kit } = setup({ accessibilityPersonas: true });
    const response = await kit.fetch(new Request(`${BASE}/personas/mona`, { method: "DELETE", headers: { "content-type": "application/json" }, body: "{}" }));
    expect(response.status).toBe(409);
  });
});
