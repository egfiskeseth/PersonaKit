import type {
  CommandSummary,
  ParamSpec,
  ParamValue,
  Persona,
  PersonaSummary,
  PersonasResponse,
} from "../types";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { NEED_FIELDS, NO_NEEDS, compactNeeds, parseNeeds, type AccessibilityNeeds } from "../a11y/needs";
import { createClient, type PersonaDevtoolsClient } from "../client";
import * as runtime from "../runtime";
import { hueOf, initials, matches, parseQuery, rank, slugify } from "./search";
import { injectStyles } from "./styles";

/** Present in every build of the widget, so `persona-devtools check` can find it in a bundle. */
export const WIDGET_MARKER = "persona-devtools-widget";

export interface PersonaDevtoolsProps {
  /** Where the server mounted persona-devtools. Defaults to `/api/persona-devtools`. */
  basePath?: string;
  /** The key that opens and closes the palette. Defaults to backtick. */
  hotkey?: string;
  /** Show the small tab on the screen's edge, for touch screens and the mouse. Defaults to true. */
  tab?: boolean;
  /**
   * Called after a command changes the account, to refresh what the screen shows; for example
   * `() => queryClient.invalidateQueries()`. Without it the page reloads.
   */
  onCommandDone?: (result: { id: string; message: string }) => void | Promise<void>;
  /**
   * Called after switching persona, once the browser is signed in as the new one, so the app
   * can catch up without a reload: `() => queryClient.invalidateQueries()`, `() => refetchSession()`.
   * Without it, apps that read `usePersona()` re-render by themselves and others reload.
   */
  onSwitch?: (persona: PersonaSummary | null) => void | Promise<void>;
}

type View = { name: "home" } | { name: "personas" } | { name: "edit"; persona: PersonaSummary | null };

interface RecentEntry {
  id: string;
  count: number | null;
}

const RECENT_KEY = "persona-devtools:recent";
const TOAST_KEY = "persona-devtools:toast";

// Storage can be missing or throw (private windows, blocked site data); none of it is essential.
function readStorage(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}
function writeStorage(storage: () => Storage, key: string, value: string | null) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
    // Not essential.
  }
}

function loadRecent(): RecentEntry[] {
  try {
    const parsed = JSON.parse(readStorage(() => localStorage, RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? (parsed as RecentEntry[]).filter((r) => typeof r?.id === "string").slice(0, 3) : [];
  } catch {
    return [];
  }
}

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")
  );
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Keeps Tab inside the open dialog. */
function trapTab(event: ReactKeyboardEvent<HTMLDivElement>) {
  if (event.key !== "Tab") return;
  const focusables = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]",
    ),
  );
  const first = focusables[0];
  const last = focusables.at(-1);
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function Avatar({ persona }: { persona: Pick<Persona, "id" | "name" | "avatar"> | null }) {
  if (!persona) {
    return (
      <span className="pd-avatar pd-avatar-emoji" aria-hidden="true">
        ·
      </span>
    );
  }
  const avatar = persona.avatar?.trim();
  if (avatar && /^(https?:\/\/|\/|data:image\/)/.test(avatar)) {
    return (
      <span className="pd-avatar" aria-hidden="true">
        <img src={avatar} alt="" />
      </span>
    );
  }
  if (avatar) {
    return (
      <span className="pd-avatar pd-avatar-emoji" aria-hidden="true">
        {avatar}
      </span>
    );
  }
  return (
    <span className="pd-avatar" style={{ background: `hsl(${hueOf(persona.id)} 65% 72%)` }} aria-hidden="true">
      {initials(persona.name)}
    </span>
  );
}

/**
 * Switch persona, run the server's dev commands and edit personas from any screen. Render it
 * only in development, for example `{import.meta.env.DEV && <PersonaPalette />}`.
 */
export function PersonaDevtools({
  basePath = "/api/persona-devtools",
  hotkey = "`",
  tab = true,
  onCommandDone,
  onSwitch,
}: PersonaDevtoolsProps) {
  const client = useMemo(() => createClient(basePath), [basePath]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>({ name: "home" });
  const [data, setData] = useState<PersonasResponse | null>(null);
  const active = useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot);
  const [commands, setCommands] = useState<CommandSummary[]>([]);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    runtime.configure({ basePath, onSwitch: onSwitch ?? null });
  }, [basePath, onSwitch]);

  useEffect(() => {
    runtime.start();
    injectStyles();
    setRecent(loadRecent());
    const pending = readStorage(() => sessionStorage, TOAST_KEY);
    if (pending) {
      writeStorage(() => sessionStorage, TOAST_KEY, null);
      setToast(pending);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refresh = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([client.personas(), client.commands(), runtime.refresh()]);
      setData(p);
      setCommands(c.commands);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const show = useCallback(() => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setView({ name: "home" });
    setOpen(true);
    void refresh();
  }, [refresh]);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== hotkey || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      const isSearch = target instanceof HTMLElement && target.dataset.pdSearch !== undefined;
      // Typing the key into a field, the app's or the editor's, types it.
      if (isEditable(target) && !isSearch) return;
      event.preventDefault();
      if (open) close();
      else show();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey, open, show, close]);

  const switchTo = useCallback(
    async (persona: Persona, options: { reset?: boolean } = {}) => {
      const message = `Now ${persona.name}${options.reset ? ", from a fresh start" : ""}.`;
      // Kept for after a reload, in case the switch has to reload the page.
      writeStorage(() => sessionStorage, TOAST_KEY, message);
      try {
        const stayed = await runtime.switchPersona(persona.id, options);
        if (!stayed) return;
        writeStorage(() => sessionStorage, TOAST_KEY, null);
        setOpen(false);
        setView({ name: "home" });
        setToast(message);
        void refresh();
      } catch (e) {
        writeStorage(() => sessionStorage, TOAST_KEY, null);
        setError(errorText(e));
      }
    },
    [refresh],
  );

  const run = useCallback(
    async (command: CommandSummary, count: number | null) => {
      try {
        const result = await client.run(command.id, count ?? undefined);
        if (!command.confirm) {
          const next = [{ id: command.id, count }, ...recent.filter((r) => r.id !== command.id)].slice(0, 3);
          setRecent(next);
          writeStorage(() => localStorage, RECENT_KEY, JSON.stringify(next));
        }
        setOpen(false);
        if (onCommandDone) {
          setToast(result.message);
          await onCommandDone({ id: command.id, message: result.message });
          void refresh();
        } else {
          writeStorage(() => sessionStorage, TOAST_KEY, result.message);
          window.location.reload();
        }
      } catch (e) {
        setError(errorText(e));
        void refresh();
      }
    },
    [client, onCommandDone, recent, refresh],
  );

  const current = active.persona;

  return (
    <div className={`pd-root ${WIDGET_MARKER}`} ref={rootRef}>
      {tab && (
        <button
          type="button"
          className="pd-tab"
          onClick={show}
          aria-label={current ? `Signed in as ${current.name}. Open the persona palette` : "Open the persona palette"}
          title={current ? `${current.name} — persona palette (${hotkey})` : `Persona palette (${hotkey})`}
        >
          <Avatar persona={current} />
        </button>
      )}
      {open && (
        <div
          className="pd-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="pd-dialog" role="dialog" aria-modal="true" aria-label="Persona palette" onKeyDown={trapTab}>
            {view.name === "home" && (
              <Home
                data={data}
                commands={commands}
                current={current}
                recent={recent}
                error={error}
                onSwitch={(persona) => void switchTo(persona)}
                onRun={run}
                onManage={() => setView({ name: "personas" })}
                onClose={close}
              />
            )}
            {view.name === "personas" && (
              <PersonaList
                data={data}
                current={current}
                error={error}
                onBack={() => setView({ name: "home" })}
                onEdit={(persona) => setView({ name: "edit", persona })}
              />
            )}
            {view.name === "edit" && data && (
              <PersonaEditor
                key={view.persona?.id ?? "new"}
                client={client}
                data={data}
                persona={view.persona}
                onBack={() => setView({ name: "personas" })}
                onSaved={async (message) => {
                  await refresh();
                  setToast(message);
                  setView({ name: "personas" });
                }}
                onSignIn={(persona) => void switchTo(persona, { reset: true })}
              />
            )}
          </div>
        </div>
      )}
      {toast && (
        <div className="pd-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

type Item = { key: string; section: string; title: string; subtitle?: string; meta?: string; search: string } & (
  | { kind: "persona"; persona: PersonaSummary }
  | { kind: "command"; command: CommandSummary; count: number | null }
  | { kind: "page" }
);

function commandTitle(command: CommandSummary, count: number | null): string {
  const n = command.count ? Math.min(count ?? command.count.default, command.count.max) : null;
  return command.title.replace("{count}", String(n ?? ""));
}

function Home({
  data,
  commands,
  current,
  recent,
  error,
  onSwitch,
  onRun,
  onManage,
  onClose,
}: {
  data: PersonasResponse | null;
  commands: CommandSummary[];
  current: PersonaSummary | null;
  recent: RecentEntry[];
  error: string | null;
  onSwitch: (persona: Persona) => void;
  onRun: (command: CommandSummary, count: number | null) => Promise<void>;
  onManage: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [armed, setArmed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => inputRef.current?.focus(), []);

  const items = useMemo<Item[]>(() => {
    const { text, count } = parseQuery(query);
    const personaItems: Item[] = (data?.personas ?? []).map((persona) => ({
      key: `persona:${persona.id}`,
      kind: "persona",
      persona,
      section: persona.group ?? "Personas",
      title: persona.name,
      subtitle: persona.description ?? persona.templateTitle,
      meta: persona.id,
      search: `${persona.id} ${persona.description ?? ""} ${persona.group ?? ""} ${persona.templateTitle} persona switch`,
    }));
    const commandItem = (command: CommandSummary, n: number | null, key = `command:${command.id}`, section = command.group): Item => ({
      key,
      kind: "command",
      command,
      count: n,
      section,
      title: commandTitle(command, n),
      subtitle: command.blocked ?? undefined,
      meta: command.id,
      search: `${command.id} ${command.keywords ?? ""}`,
    });
    const manage: Item = {
      key: "page:personas",
      kind: "page",
      section: "Manage",
      title: "Edit personas",
      subtitle: data?.readonly ? "Read-only in this project" : "Add, change or remove personas",
      search: "new create add persona editor setup manage",
    };

    if (!query.trim()) {
      const recentItems = recent.flatMap((entry) => {
        const command = commands.find((c) => c.id === entry.id && !c.confirm);
        return command ? [commandItem(command, entry.count, `recent:${command.id}`, "Recent")] : [];
      });
      return [...recentItems, ...personaItems, ...commands.map((c) => commandItem(c, null)), manage];
    }

    // A trailing number is a count only for commands that take one; elsewhere it is part of the text.
    const queryFor = (item: Item) => (item.kind === "command" && item.command.count && count !== null ? text : query);
    const all = [...personaItems, ...commands.map((c) => commandItem(c, c.count && count !== null ? count : null)), manage];
    return rank(
      all.filter((item) => {
        const title = item.kind === "command" ? item.command.title.replace("{count}", "") : item.title;
        return matches(queryFor(item), `${title} ${item.search}`);
      }),
      text,
      // Everything that matched the query also matches `text`, its words minus the count.
      (item) => ({
        title: item.kind === "command" ? item.command.title.replace("{count} ", "") : item.title,
        extra: `${item.title} ${item.search}`,
      }),
    );
  }, [query, data, commands, recent]);

  const selected = Math.min(active, Math.max(items.length - 1, 0));

  async function activate(item: Item | undefined) {
    if (!item || busy) return;
    if (item.kind === "persona") return onSwitch(item.persona);
    if (item.kind === "page") return onManage();
    if (item.command.blocked) return;
    if (item.command.confirm && armed !== item.key) {
      setArmed(item.key);
      return;
    }
    setBusy(true);
    await onRun(item.command, item.count);
    setBusy(false);
    setArmed(null);
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((selected + step + items.length) % Math.max(items.length, 1));
      setArmed(null);
    } else if (event.key === "Enter") {
      event.preventDefault();
      void activate(items[selected]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  useEffect(() => {
    document.getElementById(`${listId}-${selected}`)?.scrollIntoView({ block: "nearest" });
  }, [listId, selected]);

  let lastSection = "";
  const searching = query.trim() !== "";

  return (
    <>
      <div className="pd-head">
        <input
          ref={inputRef}
          data-pd-search=""
          className="pd-search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setArmed(null);
          }}
          onKeyDown={onKeyDown}
          placeholder="Switch persona or run a command…"
          aria-label="Search personas and commands"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={items[selected] ? `${listId}-${selected}` : undefined}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      {error && (
        <div className="pd-error" role="alert">
          {error}
        </div>
      )}
      <div className="pd-body">
        <div id={listId} role="listbox" aria-label="Personas and commands">
          {items.length === 0 && <div className="pd-empty">Nothing matches “{query.trim()}”.</div>}
          {items.map((item, index) => {
            const header = !searching && item.section !== lastSection ? item.section : null;
            lastSection = item.section;
            const disabled = item.kind === "command" && !!item.command.blocked;
            const isArmed = armed === item.key;
            const isCurrent = item.kind === "persona" && current?.id === item.persona.id;
            return (
              <div key={item.key}>
                {header && (
                  <div className="pd-section" role="presentation">
                    {header}
                  </div>
                )}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={index === selected}
                  aria-disabled={disabled || undefined}
                  className="pd-item"
                  onMouseMove={() => index !== selected && setActive(index)}
                  onClick={() => void activate(item)}
                >
                  {item.kind === "persona" && <Avatar persona={item.persona} />}
                  <span className="pd-item-text">
                    <span className="pd-item-title">
                      {isArmed ? (
                        <span className="pd-warn">Press Enter again to {item.title.toLocaleLowerCase()}</span>
                      ) : (
                        item.title
                      )}
                    </span>
                    {item.subtitle && <span className="pd-item-sub">{item.subtitle}</span>}
                  </span>
                  {isCurrent ? <span className="pd-current">Signed in</span> : item.meta && <span className="pd-item-meta">{item.meta}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="pd-foot">
        <span>
          <span className="pd-kbd">↑↓</span> move
        </span>
        <span>
          <span className="pd-kbd">Enter</span> {busy ? "running…" : "run"}
        </span>
        <span>
          <span className="pd-kbd">Esc</span> close
        </span>
        <span>
          a number after a space sets a count: <span className="pd-kbd">due 12</span>
        </span>
      </div>
    </>
  );
}

function PersonaList({
  data,
  current,
  error,
  onBack,
  onEdit,
}: {
  data: PersonasResponse | null;
  current: PersonaSummary | null;
  error: string | null;
  onBack: () => void;
  onEdit: (persona: PersonaSummary | null) => void;
}) {
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => backRef.current?.focus(), []);
  const readonly = data?.readonly ?? true;

  return (
    <div
      style={{ display: "contents" }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onBack();
        }
      }}
    >
      <div className="pd-head">
        <button ref={backRef} type="button" className="pd-button pd-button-ghost" onClick={onBack}>
          ‹ Back
        </button>
        <span className="pd-title">Personas</span>
        <button type="button" className="pd-button pd-button-primary" disabled={readonly} onClick={() => onEdit(null)}>
          New persona
        </button>
      </div>
      {error && (
        <div className="pd-error" role="alert">
          {error}
        </div>
      )}
      <div className="pd-body">
        {readonly && <div className="pd-note">This project keeps its personas read-only, so they can be viewed but not edited here.</div>}
        {data?.personas.length === 0 && <div className="pd-empty">No personas yet. Make the first one.</div>}
        {data?.personas.map((persona) => (
          <button key={persona.id} type="button" className="pd-item" onClick={() => onEdit(persona)}>
            <Avatar persona={persona} />
            <span className="pd-item-text">
              <span className="pd-item-title">{persona.name}</span>
              <span className="pd-item-sub">
                {persona.description ?? persona.templateTitle}
              </span>
            </span>
            {persona.role && <RoleBadge role={persona.role} roles={data?.roles ?? {}} />}
            {current?.id === persona.id ? <span className="pd-current">Signed in</span> : <span className="pd-item-meta">{persona.id}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

type Draft = {
  id: string;
  name: string;
  avatar: string;
  group: string;
  description: string;
  landing: string;
  template: string;
  role: string;
  params: Record<string, string | boolean>;
  accessibility: AccessibilityNeeds;
};

function paramDraft(spec: ParamSpec | undefined, value: ParamValue | undefined): string | boolean {
  if (spec?.type === "boolean") return Boolean(value ?? spec.default);
  return String(value ?? spec?.default ?? "");
}

function PersonaEditor({
  client,
  data,
  persona,
  onBack,
  onSaved,
  onSignIn,
}: {
  client: PersonaDevtoolsClient;
  data: PersonasResponse;
  persona: PersonaSummary | null;
  onBack: () => void;
  onSaved: (message: string) => Promise<void>;
  onSignIn: (persona: Persona) => void;
}) {
  const isNew = persona === null;
  const firstTemplate = data.templates[0];
  const [draft, setDraft] = useState<Draft>(() => {
    const templateId = persona?.template ?? firstTemplate?.id ?? "";
    const schema = data.templates.find((t) => t.id === templateId)?.params ?? {};
    return {
      id: persona?.id ?? "",
      name: persona?.name ?? "",
      avatar: persona?.avatar ?? "",
      group: persona?.group ?? "",
      description: persona?.description ?? "",
      landing: persona?.landing ?? "",
      template: templateId,
      role: persona?.role ?? "",
      params: Object.fromEntries(Object.entries(schema).map(([k, spec]) => [k, paramDraft(spec, persona?.params[k])])),
      accessibility: parseNeeds(persona?.accessibility),
    };
  });
  const [idTouched, setIdTouched] = useState(!isNew);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  useEffect(() => nameRef.current?.focus(), []);

  const template = data.templates.find((t) => t.id === draft.template);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  function chooseTemplate(id: string) {
    const schema = data.templates.find((t) => t.id === id)?.params ?? {};
    setDraft((d) => ({
      ...d,
      template: id,
      params: Object.fromEntries(Object.entries(schema).map(([k, spec]) => [k, paramDraft(spec, undefined)])),
    }));
  }

  function toPersona(): Persona {
    const out: Persona = { id: draft.id.trim(), name: draft.name.trim(), template: draft.template };
    for (const key of ["avatar", "group", "description", "landing"] as const) {
      const value = draft[key].trim();
      if (value) out[key] = value;
    }
    // Only values that differ from the template's defaults are stored, so a changed default reaches every persona that kept it.
    const params: Record<string, ParamValue> = {};
    for (const [key, spec] of Object.entries(template?.params ?? {})) {
      const raw = draft.params[key];
      const value = spec.type === "number" ? (raw === "" ? spec.default : Number(raw)) : raw;
      if (value !== undefined && value !== spec.default) params[key] = value as ParamValue;
    }
    if (Object.keys(params).length > 0) out.params = params;
    if (draft.role) out.role = draft.role;
    const needs = compactNeeds(draft.accessibility);
    if (Object.keys(needs).length > 0) out.accessibility = needs;
    return out;
  }

  async function save(thenSignIn: boolean) {
    setBusy(true);
    setError(null);
    try {
      const next = toPersona();
      await client.savePersona(next, {
        // A built-in persona isn't in the store yet: saving creates the project's own copy.
        create: isNew || persona?.builtIn === true,
        renameFrom: !isNew && persona.id !== next.id ? persona.id : undefined,
      });
      if (thenSignIn) onSignIn(next);
      else await onSaved(`Saved ${next.name}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!persona) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await client.deletePersona(persona.id);
      await onSaved(`Deleted ${persona.name}. Their account is left as it was.`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <div
      style={{ display: "contents" }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onBack();
        }
      }}
    >
      <div className="pd-head">
        <button type="button" className="pd-button pd-button-ghost" onClick={onBack}>
          ‹ Personas
        </button>
        <span className="pd-title">{isNew ? "New persona" : `Edit ${persona.name}`}</span>
        <Avatar persona={{ id: draft.id || "new", name: draft.name || "?", avatar: draft.avatar }} />
      </div>
      <form
        id={formId}
        className="pd-body"
        onSubmit={(event) => {
          event.preventDefault();
          void save(false);
        }}
      >
        {error && (
          <div className="pd-error" role="alert">
            {error}
          </div>
        )}
        <div className="pd-form">
          <div className="pd-row">
            <label className="pd-field">
              <span>Name</span>
              <input
                ref={nameRef}
                required
                maxLength={60}
                value={draft.name}
                onChange={(event) => {
                  const name = event.target.value;
                  setDraft((d) => ({ ...d, name, id: idTouched ? d.id : slugify(name) }));
                }}
              />
            </label>
            <label className="pd-field">
              <span>Id</span>
              <input
                required
                pattern="[a-z0-9][a-z0-9\-]{0,39}"
                maxLength={40}
                value={draft.id}
                onChange={(event) => {
                  setIdTouched(true);
                  set("id", event.target.value.toLowerCase());
                }}
                aria-describedby={`${formId}-id`}
              />
              <span id={`${formId}-id`} className="pd-hint">
                {isNew ? "Used in ?as=<id>." : "Changing it signs in as a new, separate account."}
              </span>
            </label>
          </div>
          <div className="pd-row">
            <label className="pd-field">
              <span>Avatar</span>
              <input value={draft.avatar} maxLength={300} placeholder="Initials" onChange={(event) => set("avatar", event.target.value)} aria-describedby={`${formId}-avatar`} />
              <span id={`${formId}-avatar`} className="pd-hint">
                An emoji, or an image URL.
              </span>
            </label>
            <label className="pd-field">
              <span>Group</span>
              <input value={draft.group} maxLength={40} placeholder="Personas" onChange={(event) => set("group", event.target.value)} list={`${formId}-groups`} />
              <datalist id={`${formId}-groups`}>
                {[...new Set(data.personas.map((p) => p.group).filter(Boolean))].map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </label>
          </div>
          <label className="pd-field">
            <span>Description</span>
            <textarea value={draft.description} maxLength={200} placeholder="What the account holds, in one line" onChange={(event) => set("description", event.target.value)} />
          </label>
          <div className="pd-row">
            <label className="pd-field">
              <span>Template</span>
              <select value={draft.template} onChange={(event) => chooseTemplate(event.target.value)} aria-describedby={`${formId}-template`}>
                {data.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              {template?.description && (
                <span id={`${formId}-template`} className="pd-hint">
                  {template.description}
                </span>
              )}
            </label>
            <label className="pd-field">
              <span>Lands on</span>
              <input value={draft.landing} placeholder="/" onChange={(event) => set("landing", event.target.value)} />
            </label>
          </div>
          {Object.keys(data.roles).length > 0 && (
            <label className="pd-field">
              <span>Role</span>
              <select value={draft.role} onChange={(event) => set("role", event.target.value)} aria-describedby={`${formId}-role`}>
                <option value="">No role</option>
                {Object.entries(data.roles).map(([id, role]) => (
                  <option key={id} value={id}>
                    {role.label}
                  </option>
                ))}
              </select>
              {draft.role && data.roles[draft.role]?.description && (
                <span id={`${formId}-role`} className="pd-hint">
                  {data.roles[draft.role]?.description}
                </span>
              )}
            </label>
          )}
          {template && Object.keys(template.params).length > 0 && (
            <fieldset className="pd-fieldset">
              <legend>{template.title}</legend>
              {Object.entries(template.params).map(([key, spec]) => (
                <ParamField key={key} name={key} spec={spec} value={draft.params[key]} onChange={(value) => setDraft((d) => ({ ...d, params: { ...d.params, [key]: value } }))} />
              ))}
            </fieldset>
          )}
          <fieldset className="pd-fieldset">
            <legend>Accessibility needs</legend>
            {NEED_FIELDS.map((field) =>
              field.type === "boolean" ? (
                <label key={field.key} className="pd-check">
                  <input
                    type="checkbox"
                    checked={draft.accessibility[field.key] === true}
                    onChange={(event) => set("accessibility", { ...draft.accessibility, [field.key]: event.target.checked })}
                  />
                  <span>{field.label}</span>
                </label>
              ) : (
                <label key={field.key} className="pd-field">
                  <span>{field.label}</span>
                  <select
                    value={String(draft.accessibility[field.key] ?? NO_NEEDS[field.key])}
                    onChange={(event) => set("accessibility", parseNeeds({ ...draft.accessibility, [field.key]: event.target.value }))}
                  >
                    {field.options.map((option) => (
                      <option key={option} value={option}>
                        {field.optionLabels[option] ?? option}
                      </option>
                    ))}
                  </select>
                </label>
              ),
            )}
            <span className="pd-hint">Simulations for finding problems. Test with a real screen reader and real users too.</span>
          </fieldset>
          {persona?.builtIn && (
            <p className="pd-note">Built in. Saving stores your version in this project's personas, where it replaces the built-in one.</p>
          )}
          {!isNew && <p className="pd-hint">Saving changes the persona's starting data. The account keeps what it has until it is reseeded.</p>}
        </div>
      </form>
      <div className="pd-actions">
        {!isNew && !persona.builtIn && (
          <button type="button" className="pd-button pd-button-danger pd-actions-start" disabled={busy} onClick={() => void remove()}>
            {confirmDelete ? "Press again to delete" : "Delete"}
          </button>
        )}
        <button type="button" className="pd-button" disabled={busy} onClick={() => void save(true)}>
          Save and sign in fresh
        </button>
        <button type="submit" form={formId} className="pd-button pd-button-primary" disabled={busy}>
          Save
        </button>
      </div>
    </div>
  );
}

function ParamField({
  name,
  spec,
  value,
  onChange,
}: {
  name: string;
  spec: ParamSpec;
  value: string | boolean | undefined;
  onChange: (value: string | boolean) => void;
}) {
  const label = spec.label ?? name;
  if (spec.type === "boolean") {
    return (
      <label className="pd-check">
        <input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
        <span>{label}</span>
      </label>
    );
  }
  if (spec.type === "select") {
    return (
      <label className="pd-field">
        <span>{label}</span>
        <select value={String(value ?? spec.default)} onChange={(event) => onChange(event.target.value)}>
          {spec.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <label className="pd-field">
      <span>
        {label}
        {spec.type === "number" && (spec.min !== undefined || spec.max !== undefined)
          ? ` (${spec.min ?? "…"}–${spec.max ?? "…"})`
          : ""}
      </span>
      <input
        type={spec.type === "number" ? "number" : "text"}
        inputMode={spec.type === "number" ? "numeric" : undefined}
        min={spec.type === "number" ? spec.min : undefined}
        max={spec.type === "number" ? spec.max : undefined}
        value={String(value ?? "")}
        placeholder={String(spec.default)}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function RoleBadge({ role, roles }: { role: string; roles: PersonasResponse["roles"] }) {
  const spec = roles[role];
  return (
    <span className="pd-role" style={spec?.color ? { borderColor: spec.color, color: spec.color } : undefined}>
      {spec?.label ?? role}
    </span>
  );
}
