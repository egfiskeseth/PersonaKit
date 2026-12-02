import { compactNeeds, parseNeeds } from "./a11y/needs";
import type { AnyTemplate, ParamSchema, ParamSpec, ParamValue, Persona, RoleSpec } from "./types";

const PERSONA_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function coerceParam(spec: ParamSpec, raw: unknown): Result<ParamValue> {
  if (raw === undefined || raw === null || raw === "") return { ok: true, value: spec.default };
  switch (spec.type) {
    case "number": {
      const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : Number.NaN;
      if (!Number.isFinite(n)) return { ok: false, error: "must be a number" };
      if (spec.min !== undefined && n < spec.min) return { ok: false, error: `must be at least ${spec.min}` };
      if (spec.max !== undefined && n > spec.max) return { ok: false, error: `must be at most ${spec.max}` };
      return { ok: true, value: n };
    }
    case "boolean":
      if (typeof raw === "boolean") return { ok: true, value: raw };
      if (raw === "true" || raw === "false") return { ok: true, value: raw === "true" };
      return { ok: false, error: "must be true or false" };
    case "string":
      if (typeof raw !== "string") return { ok: false, error: "must be text" };
      if (raw.length > 500) return { ok: false, error: "must be 500 characters or fewer" };
      return { ok: true, value: raw };
    case "select":
      if (typeof raw !== "string" || !spec.options.includes(raw)) {
        return { ok: false, error: `must be one of ${spec.options.join(", ")}` };
      }
      return { ok: true, value: raw };
  }
}

/** The params a seed sees: every key the template declares, defaults for anything missing or invalid. */
export function resolveParams(
  schema: ParamSchema = {},
  given: Record<string, ParamValue> = {},
): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, spec] of Object.entries(schema)) {
    const result = coerceParam(spec, given[key]);
    out[key] = result.ok ? result.value : spec.default;
  }
  return out;
}

/** True for a path on this origin: `/x`, never `//host` or `/\host`. */
export function isSafePath(path: unknown): path is string {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
}

function optionalText(input: Record<string, unknown>, key: string, max: number): Result<string | undefined> {
  const value = input[key];
  if (value === undefined || value === null || value === "") return { ok: true, value: undefined };
  if (typeof value !== "string") return { ok: false, error: `${key} must be text` };
  const trimmed = value.trim();
  if (trimmed.length > max) return { ok: false, error: `${key} must be ${max} characters or fewer` };
  return { ok: true, value: trimmed || undefined };
}

/** Checks a persona from the editor before it is written to the store. */
export function validatePersona(
  input: unknown,
  templates: Record<string, AnyTemplate>,
  roles: Record<string, RoleSpec> = {},
): Result<Persona> {
  if (typeof input !== "object" || input === null) return { ok: false, error: "Send a persona object." };
  const raw = input as Record<string, unknown>;

  const id = raw.id;
  if (typeof id !== "string" || !PERSONA_ID.test(id)) {
    return { ok: false, error: "id must be 1–40 lowercase letters, digits or dashes, starting with a letter or digit." };
  }
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name || name.length > 60) return { ok: false, error: "name must be 1–60 characters." };

  const templateId = raw.template;
  if (typeof templateId !== "string" || !Object.hasOwn(templates, templateId)) {
    return { ok: false, error: `template must be one of ${Object.keys(templates).join(", ")}.` };
  }
  const template = templates[templateId] as AnyTemplate;

  const persona: Persona = { id, name, template: templateId };
  for (const [key, max] of [
    ["description", 200],
    ["group", 40],
    // An inlined image (data:image/…) may be longer than an emoji or a URL.
    ["avatar", typeof raw.avatar === "string" && raw.avatar.startsWith("data:image/") ? 20_000 : 300],
  ] as const) {
    const result = optionalText(raw, key, max);
    if (!result.ok) return result;
    if (result.value !== undefined) persona[key] = result.value;
  }

  if (raw.landing !== undefined && raw.landing !== null && raw.landing !== "") {
    if (!isSafePath(raw.landing)) return { ok: false, error: "landing must be a path on this site, starting with /." };
    persona.landing = raw.landing;
  }

  const givenParams = raw.params ?? {};
  if (typeof givenParams !== "object" || givenParams === null) return { ok: false, error: "params must be an object." };
  const params: Record<string, ParamValue> = {};
  for (const [key, spec] of Object.entries(template.params ?? {})) {
    const value = (givenParams as Record<string, unknown>)[key];
    if (value === undefined) continue;
    const result = coerceParam(spec, value);
    if (!result.ok) return { ok: false, error: `${spec.label ?? key} ${result.error}.` };
    params[key] = result.value;
  }
  if (Object.keys(params).length > 0) persona.params = params;

  if (raw.role !== undefined && raw.role !== null && raw.role !== "") {
    const roleIds = Object.keys(roles);
    if (typeof raw.role !== "string" || (roleIds.length > 0 && !Object.hasOwn(roles, raw.role))) {
      return { ok: false, error: roleIds.length ? `role must be one of ${roleIds.join(", ")}.` : "role must be text." };
    }
    persona.role = raw.role;
  }

  if (raw.accessibility !== undefined && raw.accessibility !== null) {
    if (typeof raw.accessibility !== "object") return { ok: false, error: "accessibility must be an object." };
    const needs = compactNeeds(parseNeeds(raw.accessibility));
    if (Object.keys(needs).length > 0) persona.accessibility = needs;
  }

  return { ok: true, value: persona };
}
