/** `due 12` → text "due", count 12. A trailing number is only a count when it follows words. */
export function parseQuery(query: string): { text: string; count: number | null } {
  const trimmed = query.trim();
  const match = /^(.*\S)\s+(\d{1,6})$/.exec(trimmed);
  if (match?.[1] && match[2]) return { text: match[1], count: Number(match[2]) };
  return { text: trimmed, count: null };
}

function normalize(text: string): string {
  return text
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "");
}

/** Every word of the query appears somewhere in the haystack. */
export function matches(query: string, haystack: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const target = normalize(haystack);
  return words.every((word) => target.includes(word));
}

/**
 * Keeps the items that match and orders them: titles that start with the query, then titles that
 * contain every word, then matches found only in the extra text. Ties keep the original order.
 */
export function rank<T>(items: T[], query: string, text: (item: T) => { title: string; extra?: string }): T[] {
  const q = normalize(query.trim());
  return items
    .map((item, index) => ({ item, index, ...text(item) }))
    .filter(({ title, extra }) => matches(query, `${title} ${extra ?? ""}`))
    .map((entry) => ({
      ...entry,
      tier: normalize(entry.title).startsWith(q) ? 0 : matches(query, entry.title) ? 1 : 2,
    }))
    .sort((a, b) => a.tier - b.tier || a.index - b.index)
    .map(({ item }) => item);
}

/** `Kari Nordmann` → `KN`, `fresh` → `F`. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return (first + last).toLocaleUpperCase();
}

export function slugify(name: string): string {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** A stable hue for a persona id, so the same persona always gets the same colour. */
export function hueOf(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 360;
}
