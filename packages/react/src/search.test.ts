import { describe, expect, it } from "vitest";
import { initials, matches, parseQuery, rank, slugify } from "./search";

describe("parseQuery", () => {
  it("splits a trailing count from words", () => {
    expect(parseQuery("due 12")).toEqual({ text: "due", count: 12 });
    expect(parseQuery("  make due   3 ")).toEqual({ text: "make due", count: 3 });
  });

  it("keeps a lone number or a number inside the text", () => {
    expect(parseQuery("12")).toEqual({ text: "12", count: null });
    expect(parseQuery("room 101 east")).toEqual({ text: "room 101 east", count: null });
  });
});

describe("matching and ranking", () => {
  it("needs every word, ignoring case and accents", () => {
    expect(matches("ola nor", "Øla Nordmann")).toBe(false);
    expect(matches("jose", "José García")).toBe(true);
    expect(matches("due make", "Make {count} tasks due")).toBe(true);
  });

  it("ranks a title match above a match in the description", () => {
    const items = [
      { title: "Kari", extra: "40 open tasks, 12 overdue" },
      { title: "Make tasks overdue", extra: "late" },
    ];
    expect(rank(items, "overdue", (i) => i).map((i) => i.title)).toEqual(["Make tasks overdue", "Kari"]);
  });

  it("puts title-prefix matches first and keeps order otherwise", () => {
    const items = ["Reseed this account", "Make tasks due", "Due soon"];
    expect(rank(items, "due", (title) => ({ title }))).toEqual(["Due soon", "Make tasks due"]);
  });
});

describe("names", () => {
  it("makes initials and ids", () => {
    expect(initials("Kari Nordmann")).toBe("KN");
    expect(initials("fresh")).toBe("F");
    expect(slugify("Kari — 3 weeks in!")).toBe("kari-3-weeks-in");
  });
});
