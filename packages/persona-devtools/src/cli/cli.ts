#!/usr/bin/env node
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { check } from "./check";
import { init } from "./init";

const HELP = `persona-devtools: test personas in your own app, while you develop.

Set up
  persona-devtools init [--force]               config, starter personas and the setup guide for AI assistants
  persona-devtools check [dir]                  fail if the widget is in a production build (default dir: dist)

Drive a running app
  persona-devtools personas                      what each persona starts with
  persona-devtools url <persona> [path]          the sign-in URL for a persona and a screen
  persona-devtools open <persona> [path]         the same, opened in the default browser
  persona-devtools state --as <persona>          sign in and show who you are
  persona-devtools commands --as <persona>       what the palette can do to this account
  persona-devtools run <command> [count] --as <persona>
  persona-devtools reseed --as <persona>         back to the persona's starting data

Options
  --as <persona>   defaults to PERSONA_DEVTOOLS_PERSONA
  --url <origin>   defaults to PERSONA_DEVTOOLS_URL, then http://localhost:5173
  --base <path>    defaults to PERSONA_DEVTOOLS_BASE, then /api/persona-devtools
  --reset          with url or open: reseed on sign-in
`;

class CliError extends Error {}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    as: { type: "string" },
    url: { type: "string" },
    base: { type: "string" },
    reset: { type: "boolean" },
    force: { type: "boolean" },
    help: { type: "boolean", short: "h" },
  },
});

const origin = (values.url ?? process.env.PERSONA_DEVTOOLS_URL ?? "http://localhost:5173").replace(/\/+$/, "");
const base = (values.base ?? process.env.PERSONA_DEVTOOLS_BASE ?? "/api/persona-devtools").replace(/\/+$/, "");
const api = `${origin}${base}`;

async function call<T>(method: string, path: string, cookie = "", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${api}${path}`, {
      method,
      headers: { cookie, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new CliError(`Nothing answers at ${origin}. Start the app, or pass --url.`);
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON.
  }
  if (!response.ok) {
    throw new CliError(
      (data as { error?: string } | null)?.error ??
        (response.status === 404 ? `persona-devtools does not answer at ${api}. Check --base.` : `${method} ${path}: ${response.status}`),
    );
  }
  return data as T;
}

function signInUrl(persona: string, path?: string, reset?: boolean): string {
  const params = new URLSearchParams({ as: persona });
  if (path) params.set("returnTo", path.startsWith("/") ? path : `/${path}`);
  if (reset) params.set("reset", "1");
  return `${api}/sign-in?${params}`;
}

/** Signs in the way a browser would and returns the cookies to send next. */
async function signIn(persona: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(signInUrl(persona), { redirect: "manual" });
  } catch {
    throw new CliError(`Nothing answers at ${origin}. Start the app, or pass --url.`);
  }
  if (response.status !== 303) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new CliError(data?.error ?? `Sign-in as ${persona} failed with ${response.status}.`);
  }
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function persona(): string {
  const id = values.as ?? process.env.PERSONA_DEVTOOLS_PERSONA;
  if (!id) throw new CliError("Name a persona with --as <persona> or PERSONA_DEVTOOLS_PERSONA.");
  return id;
}

function openInBrowser(url: string) {
  const [command, args] =
    process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  spawn(command as string, args as string[], { stdio: "ignore", detached: true }).unref();
}

interface PersonaRow {
  id: string;
  name: string;
  group?: string;
  description?: string;
  templateTitle: string;
}
interface CommandRow {
  id: string;
  title: string;
  group: string;
  count?: { default: number; max: number };
  blocked: string | null;
}

function table(rows: string[][]) {
  const widths = rows[0]?.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? "").length))) ?? [];
  for (const row of rows) console.log(row.map((cell, i) => (i === row.length - 1 ? cell : cell.padEnd(widths[i] ?? 0))).join("  "));
}

async function main() {
  const [command, ...rest] = positionals;
  if (values.help || !command) {
    console.log(HELP);
    return;
  }

  switch (command) {
    case "init":
      await init({ force: values.force === true });
      return;
    case "check":
      process.exitCode = await check(rest[0]);
      return;
    case "personas": {
      const { personas } = await call<{ personas: PersonaRow[] }>("GET", "/personas");
      if (personas.length === 0) return console.log("No personas yet. Add one from the palette, or to the store file.");
      table([["id", "name", "group", "starts with"], ...personas.map((p) => [p.id, p.name, p.group ?? "", p.description ?? p.templateTitle])]);
      return;
    }
    case "url":
    case "open": {
      const id = rest[0] ?? values.as ?? process.env.PERSONA_DEVTOOLS_PERSONA;
      if (!id) throw new CliError(`Usage: persona-devtools ${command} <persona> [path]`);
      const url = signInUrl(id, rest[1], values.reset);
      console.log(url);
      if (command === "open") openInBrowser(url);
      return;
    }
    case "state": {
      const cookie = await signIn(persona());
      const state = await call<{ userId: string; persona: PersonaRow | null }>("GET", "/state", cookie);
      console.log(`${state.persona?.name ?? "No persona"} (${state.persona?.id ?? "-"}), user ${state.userId}`);
      if (state.persona?.description) console.log(state.persona.description);
      return;
    }
    case "commands": {
      const cookie = await signIn(persona());
      const { commands } = await call<{ commands: CommandRow[] }>("GET", "/commands", cookie);
      table([
        ["id", "group", "title", "status"],
        ...commands.map((c) => [
          c.id,
          c.group,
          c.title.replace("{count}", c.count ? `<count=${c.count.default}, max ${c.count.max}>` : ""),
          c.blocked ? `blocked: ${c.blocked}` : "ready",
        ]),
      ]);
      return;
    }
    case "reseed":
    case "run": {
      const id = command === "reseed" ? "reseed" : rest[0];
      if (!id) throw new CliError("Usage: persona-devtools run <command> [count] --as <persona>");
      const countArg = command === "reseed" ? undefined : rest[1];
      let count: number | undefined;
      if (countArg !== undefined) {
        count = Number(countArg);
        if (!Number.isInteger(count) || count < 1) throw new CliError("count must be a whole number, 1 or more.");
      }
      const cookie = await signIn(persona());
      const result = await call<{ message: string }>("POST", `/commands/${encodeURIComponent(id)}`, cookie, count ? { count } : {});
      console.log(result.message);
      return;
    }
    default:
      throw new CliError(`Unknown command ${command}. Run persona-devtools --help.`);
  }
}

main().catch((error) => {
  console.error(error instanceof CliError ? error.message : error);
  process.exitCode = 1;
});
