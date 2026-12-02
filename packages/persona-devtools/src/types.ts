import type { AccessibilityNeeds } from "./a11y/needs";

export type ParamValue = string | number | boolean;

/** One knob a persona can turn on its template, shown as a field in the persona editor. */
/** Shown in the widget's persona editor. */
interface ParamText {
  label?: string;
  /** One short line under the field: what the setting changes in the account. */
  hint?: string;
}

export type ParamSpec =
  | (ParamText & { type: "number"; default: number; min?: number; max?: number })
  | (ParamText & { type: "boolean"; default: boolean })
  | (ParamText & { type: "string"; default: string })
  | (ParamText & { type: "select"; default: string; options: readonly string[] });

export type ParamSchema = Record<string, ParamSpec>;

export type ParamsOf<S extends ParamSchema> = {
  [K in keyof S]: S[K] extends { type: "number" }
    ? number
    : S[K] extends { type: "boolean" }
      ? boolean
      : string;
};

/**
 * A test account worth signing in as. Personas are data: they live in the store
 * (usually `personas.json` in the repo) and the palette edits them. How an account
 * is filled lives in code, on the persona's template.
 */
export interface Persona {
  /** Lowercase letters, digits and dashes. Used in `?as=<id>` and usually in the account's email. */
  id: string;
  name: string;
  /** The key of a template in `config.templates`. */
  template: string;
  /** What the account holds, in one line. */
  description?: string;
  /** Heading the palette lists the persona under. */
  group?: string;
  /** An emoji or short text, or an image URL. Initials are used when it is empty. */
  avatar?: string;
  /** Where sign-in lands when no `returnTo` is given. A path on this origin. */
  landing?: string;
  /** Values for the template's params. Missing ones take the template default. */
  params?: Record<string, ParamValue>;
  /** A key of `config.roles`. What the role means is up to the app; the widget shows its label. */
  role?: string;
  /** Accessibility needs the widget simulates while this persona is active. Only the ones that are on. */
  accessibility?: Partial<AccessibilityNeeds>;
}

/** How the widget shows a role. The app decides what the role may do. */
export interface RoleSpec {
  label: string;
  /** A CSS colour for the role's badge in the widget. */
  color?: string;
  /** What the role may do, in words, for the widget's persona list. Not enforced by the widget. */
  description?: string;
}

export interface SeedContext<P> {
  userId: string;
  persona: Persona;
  params: P;
  request: Request;
}

/** Code that fills an empty account. Many personas can share one template with different params. */
export interface Template<S extends ParamSchema = ParamSchema> {
  title: string;
  description?: string;
  params?: S;
  seed: (ctx: SeedContext<ParamsOf<S>>) => void | Promise<void>;
}

/**
 * A template with its param types erased, so templates of different shapes can sit in one
 * record. Write templates with `defineTemplate` to keep the seed's params typed.
 */
export interface AnyTemplate {
  title: string;
  description?: string;
  params?: ParamSchema;
  seed: (ctx: SeedContext<never>) => void | Promise<void>;
}

export interface Account {
  userId: string;
  /** True when this call created the account, so it gets seeded. */
  created: boolean;
}

type MaybePromise<T> = T | Promise<T>;

/**
 * The four things persona-devtools needs from the app's own auth and database. Leave `auth`
 * out of the config for an app without a backend: the persona is then only known to the
 * frontend, through `usePersona()`.
 */
export interface AuthAdapter {
  /** Find the persona's account, creating it the first time. */
  ensureUser(persona: Persona, request: Request): MaybePromise<Account>;
  /** Headers (usually `Set-Cookie`) that sign the browser in as this user. */
  signIn(userId: string, request: Request): MaybePromise<HeadersInit>;
  /** Remove everything the account holds, before a reseed or on "Empty this account". */
  resetUser(userId: string, request: Request): MaybePromise<void>;
  /**
   * The user the request is signed in as, from the app's own session. When omitted,
   * persona-devtools trusts its own `pd_persona` cookie, set at sign-in.
   */
  currentUser?(request: Request): MaybePromise<string | null>;
}

export interface CommandContext {
  userId: string;
  /** The persona this session signed in as, or null for an account signed in some other way. */
  persona: Persona | null;
  request: Request;
}

/** A state change that is slow or impossible to reach by hand. */
export interface Command {
  /** `{count}` is replaced by the count the palette or the CLI passes. */
  title: string;
  /** Heading in the palette. Defaults to "Simulate". */
  group?: string;
  /** Further words a search should find it by. */
  keywords?: string;
  count?: { default: number; max: number };
  /** Throws data away: the palette asks twice and never lists it under Recent. */
  confirm?: boolean;
  /** Why it can do nothing for this account right now, or null. */
  blocked?: (ctx: CommandContext) => MaybePromise<string | null>;
  /** Does it and returns what happened, in one sentence. */
  run: (ctx: CommandContext & { count: number }) => MaybePromise<string | void>;
}

export interface PersonaStore {
  load(): Promise<Persona[]>;
  save(personas: Persona[]): Promise<void>;
  /** The palette shows personas but offers no editing. */
  readonly?: boolean;
}

export interface PersonaDevtoolsConfig {
  templates: Record<string, AnyTemplate>;
  store: PersonaStore;
  /**
   * Signs the app in as the persona's own user, so its backend enforces its real rules.
   * Without it, switching persona only changes what `usePersona()` returns in the browser.
   */
  auth?: AuthAdapter;
  /** The roles personas can have, keyed by id. Optional. */
  roles?: Record<string, RoleSpec>;
  /**
   * Built-in accessibility personas (no colours, colour blindness, 200 % text, 400 % zoom, screen
   * reader, keyboard only and more), listed after the project's own. On by default. They use the
   * first template and, when `roles` has one called "guest", that role; set either here. A
   * persona with the same id in the store replaces the built-in one.
   */
  accessibilityPersonas?: boolean | { template?: string; role?: string; group?: string };
  commands?: Record<string, Command>;
  /** Where the routes are mounted. Defaults to `/api/persona-devtools`. */
  basePath?: string;
  /** Where sign-in lands when neither `returnTo` nor the persona's landing is set. Defaults to `/`. */
  defaultLanding?: string;
  /**
   * Whether the routes answer at all. Defaults to `NODE_ENV !== "production"`.
   * Requests must also arrive on a loopback host whatever this says.
   */
  enabled?: boolean | ((request: Request) => boolean);
  /** Further hostnames to accept besides loopback, such as a Docker service name. */
  allowedHosts?: string[];
}

/** What `GET /personas` returns for each persona. */
export interface PersonaSummary extends Persona {
  params: Record<string, ParamValue>;
  templateTitle: string;
  /** One of the built-in accessibility personas, not stored in the project. */
  builtIn?: boolean;
}

export interface TemplateSummary {
  id: string;
  title: string;
  description?: string;
  params: ParamSchema;
}

export interface PersonasResponse {
  personas: PersonaSummary[];
  templates: TemplateSummary[];
  roles: Record<string, RoleSpec>;
  readonly: boolean;
}

export interface StateResponse {
  userId: string | null;
  persona: PersonaSummary | null;
}

export interface CommandSummary {
  id: string;
  title: string;
  group: string;
  keywords?: string;
  count?: { default: number; max: number };
  confirm: boolean;
  blocked: string | null;
}

export interface CommandsResponse {
  commands: CommandSummary[];
}
