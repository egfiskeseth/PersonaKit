import type { CommandsResponse, Persona, PersonaSummary, PersonasResponse, StateResponse } from "./types";

export class PersonaDevtoolsError extends Error {}

export function createClient(basePath: string) {
  const base = basePath.replace(/\/+$/, "");

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${base}${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // Not JSON: a 404 from a server without persona-devtools mounted, most often.
    }
    if (!response.ok) {
      const message =
        (data as { error?: string } | null)?.error ??
        (response.status === 404
          ? `Nothing answers at ${base}. Is persona-devtools mounted there, and is this localhost?`
          : `${method} ${path} failed with ${response.status}.`);
      throw new PersonaDevtoolsError(message);
    }
    return data as T;
  }

  return {
    personas: () => request<PersonasResponse>("GET", "/personas"),
    state: () => request<StateResponse>("GET", "/state"),
    /** Signs in as a persona without leaving the page. */
    session: (id: string, options: { reset?: boolean } = {}) =>
      request<StateResponse>("POST", "/session", { persona: id, reset: options.reset === true }),
    commands: () => request<CommandsResponse>("GET", "/commands"),
    run: (id: string, count?: number) =>
      request<{ message: string; count: number }>("POST", `/commands/${encodeURIComponent(id)}`, count ? { count } : {}),
    savePersona: (persona: Persona, options: { create?: boolean; renameFrom?: string } = {}) =>
      request<{ persona: PersonaSummary }>("PUT", `/personas/${encodeURIComponent(persona.id)}`, { persona, ...options }),
    deletePersona: (id: string) => request<{ deleted: string }>("DELETE", `/personas/${encodeURIComponent(id)}`, {}),
    signInUrl: (id: string, options: { returnTo?: string; reset?: boolean } = {}) => {
      const params = new URLSearchParams({ as: id });
      if (options.returnTo) params.set("returnTo", options.returnTo);
      if (options.reset) params.set("reset", "1");
      return `${base}/sign-in?${params}`;
    },
  };
}

export type PersonaDevtoolsClient = ReturnType<typeof createClient>;
