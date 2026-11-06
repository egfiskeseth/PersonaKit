import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { PersonaDevtools } from "./handler";
import type { Persona, PersonaStore } from "./types";

/**
 * Personas kept in a JSON file in the repo, so the editor's changes go through code review
 * and the whole team shares them. The file holds `{ "personas": [...] }`.
 *
 * Pass `new URL("./personas.json", import.meta.url)` to put it beside the config file; a
 * relative string is resolved from the working directory.
 */
export function fileStore(location: string | URL): PersonaStore {
  const path = location instanceof URL ? fileURLToPath(location) : location;
  return {
    async load() {
      let text: string;
      try {
        text = await readFile(path, "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw error;
      }
      const data = JSON.parse(text) as { personas?: Persona[] } | Persona[];
      return Array.isArray(data) ? data : (data.personas ?? []);
    },
    async save(personas) {
      await mkdir(dirname(path), { recursive: true });
      // Write then rename, so a crash mid-write never leaves half a file in the repo.
      const temp = `${path}.${process.pid}.tmp`;
      await writeFile(temp, `${JSON.stringify({ personas }, null, 2)}\n`);
      await rename(temp, path);
    },
  };
}

type Next = (error?: unknown) => void;

async function toRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host ?? "localhost";
  // Express strips a mount path from `url` but keeps it on `originalUrl`.
  const path = (req as IncomingMessage & { originalUrl?: string }).originalUrl ?? req.url ?? "/";
  const url = new URL(path, `http://${host}`);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) for (const v of value) headers.append(key, v);
    else if (value !== undefined) headers.set(key, value);
  }
  const method = req.method ?? "GET";
  let body: string | undefined;
  if (method !== "GET" && method !== "HEAD") {
    const parsed = (req as IncomingMessage & { body?: unknown }).body;
    if (parsed !== undefined && !req.readable) {
      // A body parser already read the stream.
      body = typeof parsed === "string" ? parsed : Buffer.isBuffer(parsed) ? parsed.toString("utf8") : JSON.stringify(parsed);
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
      body = Buffer.concat(chunks).toString("utf8");
    }
  }
  return new Request(url, { method, headers, body });
}

async function send(res: ServerResponse, response: Response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (key !== "set-cookie") res.setHeader(key, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) res.setHeader("Set-Cookie", cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

/**
 * Connect-style middleware for Express, Fastify's middie, Vite's dev server and plain `node:http`.
 * Mount it before the app's routes; requests outside the base path go to `next`.
 */
export function nodeMiddleware(kit: PersonaDevtools) {
  return async (req: IncomingMessage, res: ServerResponse, next?: Next) => {
    const path = (req as IncomingMessage & { originalUrl?: string }).originalUrl ?? req.url ?? "/";
    const pathname = path.split("?")[0] ?? "/";
    if (pathname !== kit.basePath && !pathname.startsWith(`${kit.basePath}/`)) {
      if (next) next();
      else {
        res.statusCode = 404;
        res.end();
      }
      return;
    }
    try {
      const response = await kit.fetch(await toRequest(req));
      await send(res, response);
    } catch (error) {
      if (next) next(error);
      else {
        res.statusCode = 500;
        res.end();
      }
    }
  };
}
