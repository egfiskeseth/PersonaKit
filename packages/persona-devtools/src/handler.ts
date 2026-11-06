import type {
  AnyTemplate,
  Command,
  CommandContext,
  CommandSummary,
  Persona,
  PersonaDevtoolsConfig,
  PersonaSummary,
} from "./types";
import { BUILT_IN_ACCESSIBILITY_PERSONAS } from "./a11y/personas";
import { isSafePath, resolveParams, validatePersona } from "./validate";

import { DEFAULT_BASE_PATH } from "./constants";

export { DEFAULT_BASE_PATH };
const PERSONA_COOKIE = "pd_persona";

export interface PersonaDevtools {
  basePath: string;
  /** Answers a persona-devtools route, or returns null so the app handles the request. */
  handle(request: Request): Promise<Response | null>;
  /** Like `handle`, but answers 404 for anything outside the base path. */
  fetch(request: Request): Promise<Response>;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function json(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { ...init, headers });
}

export function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "[::1]" ||
    host === "::1" ||
    /^127(\.\d{1,3}){3}$/.test(host)
  );
}

function defaultEnabled(): boolean {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.NODE_ENV !== "production";
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    out[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return out;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Serve sign-in, personas and commands for one app. Mount `handle` in front of the app's own routes. */
export function createPersonaDevtools(config: PersonaDevtoolsConfig): PersonaDevtools {
  const basePath = (config.basePath ?? DEFAULT_BASE_PATH).replace(/\/+$/, "");
  const { auth, store, templates } = config;

  function templateOf(persona: Persona): AnyTemplate {
    const template = templates[persona.template];
    if (!template) throw new HttpError(500, `Persona ${persona.id} uses template ${persona.template}, which the config does not define.`);
    return template;
  }

  /** The built-in accessibility personas, in this project's template and guest role. */
  function builtInPersonas(): Persona[] {
    const option = config.accessibilityPersonas ?? true;
    if (option === false) return [];
    const settings = option === true ? {} : option;
    const template = settings.template ?? Object.keys(templates)[0];
    if (!template) return [];
    const role = settings.role ?? (config.roles && Object.hasOwn(config.roles, "guest") ? "guest" : undefined);
    return BUILT_IN_ACCESSIBILITY_PERSONAS.map((p) => ({ ...p, template, group: settings.group ?? "Accessibility", ...(role ? { role } : {}) }));
  }
  const builtInIds = new Set(BUILT_IN_ACCESSIBILITY_PERSONAS.map((p) => p.id));

  /** The project's personas, then the built-in ones it hasn't replaced. */
  async function allPersonas(): Promise<Persona[]> {
    const stored = await store.load();
    const ids = new Set(stored.map((p) => p.id));
    return [...stored, ...builtInPersonas().filter((p) => !ids.has(p.id))];
  }

  function summarize(persona: Persona, builtIn = false): PersonaSummary {
    const template = templates[persona.template];
    return {
      ...(builtIn ? { builtIn: true } : {}),
      ...persona,
      params: resolveParams(template?.params, persona.params),
      templateTitle: template?.title ?? `Missing template: ${persona.template}`,
    };
  }

  async function seed(persona: Persona, userId: string, request: Request) {
    const template = templateOf(persona);
    // The template typed its own params; resolveParams fills every key it declares.
    const params = resolveParams(template.params, persona.params) as never;
    await template.seed({ userId, persona, params, request });
  }

  async function reseed(persona: Persona, userId: string, request: Request) {
    templateOf(persona);
    if (!auth) return;
    await auth.resetUser(userId, request);
    await seed(persona, userId, request);
  }

  // Without auth there is no account on a server to reseed or empty.
  const builtIns: Record<string, Command> = !auth ? {} : {
    reseed: {
      title: "Reseed this account",
      group: "Account",
      keywords: "reset restore start over persona data",
      confirm: true,
      blocked: ({ persona }) =>
        persona ? null : "This account did not sign in as a persona, so there is nothing to reseed it to.",
      run: async ({ userId, persona, request }) => {
        if (!persona) throw new HttpError(409, "This account has no persona.");
        await reseed(persona, userId, request);
        return `${persona.name} is back to their starting data.`;
      },
    },
    empty: {
      title: "Empty this account",
      group: "Account",
      keywords: "clear delete wipe remove everything",
      confirm: true,
      run: async ({ userId, request }) => {
        await auth.resetUser(userId, request);
        return "Removed everything from this account.";
      },
    },
  };
  const commands: Record<string, Command> = { ...builtIns, ...config.commands };

  function isEnabled(request: Request, url: URL): boolean {
    const enabled = config.enabled ?? defaultEnabled();
    if (!(typeof enabled === "function" ? enabled(request) : enabled)) return false;
    return isLoopbackHost(url.hostname) || (config.allowedHosts ?? []).includes(url.hostname);
  }

  /** Writes must be JSON from this machine, so a page on another site cannot post a form here. */
  function assertWritable(request: Request) {
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
      throw new HttpError(415, "Send JSON with Content-Type: application/json.");
    }
    const origin = request.headers.get("origin");
    if (origin && origin !== "null") {
      let host: string;
      try {
        host = new URL(origin).hostname;
      } catch {
        throw new HttpError(403, "Unreadable Origin header.");
      }
      if (!isLoopbackHost(host) && !(config.allowedHosts ?? []).includes(host)) {
        throw new HttpError(403, "persona-devtools only accepts writes from this machine.");
      }
    }
  }

  async function readBody(request: Request): Promise<Record<string, unknown>> {
    const text = await request.text();
    if (!text) return {};
    try {
      const body = JSON.parse(text) as unknown;
      if (typeof body === "object" && body !== null && !Array.isArray(body)) return body as Record<string, unknown>;
    } catch {
      // Falls through to the error below.
    }
    throw new HttpError(400, "The body must be a JSON object.");
  }

  async function current(request: Request): Promise<{ userId: string | null; persona: Persona | null }> {
    const cookie = parseCookies(request.headers.get("cookie"))[PERSONA_COOKIE];
    let cookiePersona: string | null = null;
    let cookieUser: string | null = null;
    if (cookie) {
      const index = cookie.indexOf(":");
      if (index > 0) {
        cookiePersona = safeDecode(cookie.slice(0, index));
        cookieUser = safeDecode(cookie.slice(index + 1));
      }
    }
    const userId = auth?.currentUser ? await auth.currentUser(request) : cookieUser;
    if (!userId || userId !== cookieUser) return { userId: userId ?? null, persona: null };
    const persona = (await allPersonas()).find((p) => p.id === cookiePersona) ?? null;
    return { userId, persona };
  }

  /**
   * Signs the browser in as a persona: through the app's own auth when there is one, and with
   * persona-devtools' own cookie either way. Returns the headers that do it.
   */
  async function startSession(request: Request, persona: Persona, options: { reset: boolean; seed: boolean }) {
    templateOf(persona);
    let userId = `persona:${persona.id}`;
    const headers = new Headers();
    if (auth) {
      const account = await auth.ensureUser(persona, request);
      userId = account.userId;
      if (options.reset && !account.created) await auth.resetUser(account.userId, request);
      if ((account.created || options.reset) && options.seed) await seed(persona, account.userId, request);
      new Headers(await auth.signIn(account.userId, request)).forEach((value, key) => headers.append(key, value));
    }
    headers.append(
      "Set-Cookie",
      `${PERSONA_COOKIE}=${encodeURIComponent(persona.id)}:${encodeURIComponent(userId)}; Path=/; SameSite=Lax`,
    );
    headers.set("Cache-Control", "no-store");
    return { headers, userId };
  }

  async function findPersona(id: unknown): Promise<Persona> {
    if (typeof id !== "string" || !id) throw new HttpError(400, "Name a persona.");
    const persona = (await allPersonas()).find((p) => p.id === id);
    if (!persona) throw new HttpError(404, `No persona called ${id}.`);
    return persona;
  }

  /** `GET /sign-in?as=<id>`: for links, the CLI and a first visit. Redirects back into the app. */
  async function signIn(request: Request, url: URL): Promise<Response> {
    const id = url.searchParams.get("as");
    if (!id) throw new HttpError(400, "Name a persona: ?as=<id>.");
    const persona = await findPersona(id);
    // A link from another site (a chat, a pull request) may sign in, but never throws data away.
    const crossSite = request.headers.get("sec-fetch-site") === "cross-site";
    const { headers } = await startSession(request, persona, {
      reset: url.searchParams.get("reset") === "1" && !crossSite,
      seed: url.searchParams.get("seed") !== "0",
    });
    const returnTo = url.searchParams.get("returnTo");
    headers.set("Location", isSafePath(returnTo) ? returnTo : (persona.landing ?? config.defaultLanding ?? "/"));
    return new Response(null, { status: 303, headers });
  }

  /** `POST /session { persona, reset? }`: what the widget uses to switch without a reload. */
  async function switchSession(request: Request): Promise<Response> {
    assertWritable(request);
    const body = await readBody(request);
    const persona = await findPersona(body.persona);
    const { headers, userId } = await startSession(request, persona, { reset: body.reset === true, seed: true });
    return json({ userId, persona: summarize(persona) }, { headers });
  }

  async function listCommands(request: Request): Promise<CommandSummary[]> {
    const { userId, persona } = await current(request);
    return Promise.all(
      Object.entries(commands).map(async ([id, command]) => ({
        id,
        title: command.title,
        group: command.group ?? "Simulate",
        keywords: command.keywords,
        count: command.count,
        confirm: command.confirm ?? false,
        blocked: userId
          ? ((await command.blocked?.({ userId, persona, request })) ?? null)
          : "Sign in as a persona first.",
      })),
    );
  }

  async function runCommand(request: Request, id: string): Promise<Response> {
    assertWritable(request);
    const command = Object.hasOwn(commands, id) ? commands[id] : undefined;
    if (!command) throw new HttpError(404, `No command called ${id}.`);
    const { userId, persona } = await current(request);
    if (!userId) throw new HttpError(401, "Sign in as a persona first.");
    const ctx: CommandContext = { userId, persona, request };
    const blocked = (await command.blocked?.(ctx)) ?? null;
    if (blocked) throw new HttpError(409, blocked);

    const body = await readBody(request);
    let count = command.count?.default ?? 1;
    if (body.count !== undefined) {
      const n = Number(body.count);
      if (!Number.isInteger(n) || n < 1) throw new HttpError(400, "count must be a whole number, 1 or more.");
      count = n;
    }
    if (command.count) count = Math.min(count, command.count.max);

    const message = await command.run({ ...ctx, count });
    return json({ message: message || `Done: ${command.title.replace("{count}", String(count))}.`, count });
  }

  async function savePersona(request: Request, id: string): Promise<Response> {
    assertWritable(request);
    if (store.readonly) throw new HttpError(405, "This project's personas are read-only.");
    const body = await readBody(request);
    const result = validatePersona(body.persona, templates, config.roles);
    if (!result.ok) throw new HttpError(400, result.error);
    const persona = result.value;
    if (persona.id !== id) throw new HttpError(400, "The persona's id must match the URL.");

    const personas = await store.load();
    const renameFrom = typeof body.renameFrom === "string" && body.renameFrom !== id ? body.renameFrom : null;
    const existing = personas.findIndex((p) => p.id === id);
    if (body.create === true || renameFrom) {
      if (existing >= 0) throw new HttpError(409, `There is already a persona called ${id}.`);
    }
    if (renameFrom) {
      const from = personas.findIndex((p) => p.id === renameFrom);
      if (from < 0) throw new HttpError(404, `No persona called ${renameFrom}.`);
      personas[from] = persona;
    } else if (existing >= 0) {
      personas[existing] = persona;
    } else {
      personas.push(persona);
    }
    await store.save(personas);
    return json({ persona: summarize(persona) });
  }

  async function deletePersona(request: Request, id: string): Promise<Response> {
    assertWritable(request);
    if (store.readonly) throw new HttpError(405, "This project's personas are read-only.");
    const personas = await store.load();
    const remaining = personas.filter((p) => p.id !== id);
    if (remaining.length === personas.length) {
      if (builtInIds.has(id) && builtInPersonas().length > 0) {
        throw new HttpError(409, `${id} is a built-in accessibility persona. Set accessibilityPersonas: false in the config to hide them.`);
      }
      throw new HttpError(404, `No persona called ${id}.`);
    }
    await store.save(remaining);
    return json({ deleted: id });
  }

  async function route(request: Request, url: URL, path: string): Promise<Response> {
    const method = request.method.toUpperCase();
    const segments = path.split("/").filter(Boolean).map((s) => safeDecode(s) ?? "");

    if (segments[0] === "sign-in" && segments.length === 1 && method === "GET") return signIn(request, url);
    if (segments[0] === "session" && segments.length === 1 && method === "POST") return switchSession(request);

    if (segments[0] === "personas") {
      if (segments.length === 1 && method === "GET") {
        return json({
          personas: await (async () => {
            const stored = await store.load();
            const ids = new Set(stored.map((p) => p.id));
            return [...stored.map((p) => summarize(p)), ...builtInPersonas().filter((p) => !ids.has(p.id)).map((p) => summarize(p, true))];
          })(),
          templates: Object.entries(templates).map(([templateId, t]) => ({
            id: templateId,
            title: t.title,
            description: t.description,
            params: t.params ?? {},
          })),
          roles: config.roles ?? {},
          readonly: store.readonly ?? false,
        });
      }
      const id = segments[1];
      if (segments.length === 2 && id) {
        if (method === "PUT") return savePersona(request, id);
        if (method === "DELETE") return deletePersona(request, id);
      }
    }

    if (segments[0] === "state" && segments.length === 1 && method === "GET") {
      const { userId, persona } = await current(request);
      return json({ userId, persona: persona ? summarize(persona) : null });
    }

    if (segments[0] === "commands") {
      if (segments.length === 1 && method === "GET") return json({ commands: await listCommands(request) });
      const id = segments[1];
      if (segments.length === 2 && id && method === "POST") return runCommand(request, id);
    }

    throw new HttpError(404, `No persona-devtools route for ${method} ${path}.`);
  }

  async function handle(request: Request): Promise<Response | null> {
    const url = new URL(request.url);
    if (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) return null;
    if (!isEnabled(request, url)) return new Response("Not found", { status: 404 });
    try {
      return await route(request, url, url.pathname.slice(basePath.length) || "/");
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, { status: error.status });
      console.error("[persona-devtools]", error);
      return json({ error: error instanceof Error ? error.message : "Something went wrong." }, { status: 500 });
    }
  }

  return {
    basePath,
    handle,
    fetch: async (request) => (await handle(request)) ?? new Response("Not found", { status: 404 }),
  };
}
