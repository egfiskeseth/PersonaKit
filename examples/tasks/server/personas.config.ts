import { fileURLToPath } from "node:url";
import { defineTemplate, definePersonaKit } from "@persona-kit/core";
import { fileStore } from "@persona-kit/core/node";
import { createSession, newTask, userIdFromCookie, users } from "./db";

const TITLES = [
  "Reply to the landlord",
  "Book the dentist",
  "Renew passport",
  "Pay the electricity bill",
  "Water the plants",
  "Return library books",
  "Fix the bike light",
  "Call grandma",
  "Send the invoice",
  "Plan the cabin trip",
];

function day(offset: number): Date {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
}

/** Same persona, same tasks: titles and dates come from the index, never from chance. */
function title(index: number): string {
  return `${TITLES[index % TITLES.length]}${index >= TITLES.length ? ` (${Math.floor(index / TITLES.length) + 1})` : ""}`;
}

export default definePersonaKit({
  // personas.json sits beside this file and is committed, so the editor's changes reach the whole team.
  store: fileStore(fileURLToPath(new URL("./personas.json", import.meta.url))),

  // The four places persona-kit meets this app's own auth and data.
  auth: {
    ensureUser(persona) {
      const userId = `persona-${persona.id}`;
      const existing = users.get(userId);
      if (existing) {
        existing.name = persona.name;
        return { userId, created: false };
      }
      users.set(userId, { id: userId, name: persona.name, email: `${persona.id}@personas.local`, tasks: [] });
      return { userId, created: true };
    },
    signIn(userId) {
      return { "Set-Cookie": `sid=${createSession(userId)}; Path=/; HttpOnly; SameSite=Lax` };
    },
    currentUser(request) {
      return userIdFromCookie(request.headers.get("cookie"));
    },
    resetUser(userId) {
      const user = users.get(userId);
      if (user) user.tasks = [];
    },
  },

  templates: {
    empty: defineTemplate({
      title: "Empty account",
      description: "Signs in with nothing in it.",
      seed: () => {},
    }),
    worker: defineTemplate({
      title: "Has tasks",
      description: "Open tasks due over the coming weeks, some overdue, and a history of done ones.",
      params: {
        open: { type: "number", label: "Open tasks", default: 12, min: 0, max: 500 },
        overdue: { type: "number", label: "Of those, overdue", default: 3, min: 0, max: 500 },
        done: { type: "number", label: "Completed", default: 10, min: 0, max: 2000 },
      },
      seed: ({ userId, params }) => {
        const user = users.get(userId);
        if (!user) return;
        const overdue = Math.min(params.overdue, params.open);
        for (let i = 0; i < params.open; i++) {
          user.tasks.push(newTask(title(i), day(i < overdue ? -1 - i : 1 + (i % 21))));
        }
        for (let i = 0; i < params.done; i++) {
          user.tasks.push(newTask(title(params.open + i), day(-1 - (i % 60)), true));
        }
      },
    }),
  },

  commands: {
    addTasks: {
      title: "Add {count} tasks",
      keywords: "new create",
      count: { default: 5, max: 200 },
      run: ({ userId, count }) => {
        const user = users.get(userId);
        if (!user) return "No account.";
        const start = user.tasks.length;
        for (let i = 0; i < count; i++) user.tasks.push(newTask(title(start + i), day(1 + (i % 14))));
        return `Added ${count} tasks due over the next two weeks.`;
      },
    },
    overdue: {
      title: "Make {count} tasks overdue",
      keywords: "late due past",
      count: { default: 3, max: 200 },
      blocked: ({ userId }) =>
        users.get(userId)?.tasks.some((t) => !t.done && new Date(t.due) >= day(0))
          ? null
          : "Every open task is already overdue, or there are none.",
      run: ({ userId, count }) => {
        const upcoming = (users.get(userId)?.tasks ?? []).filter((t) => !t.done && new Date(t.due) >= day(0));
        const changed = upcoming.slice(0, count);
        for (const [i, task] of changed.entries()) task.due = day(-1 - i).toISOString().slice(0, 10);
        return `${changed.length} ${changed.length === 1 ? "task is" : "tasks are"} now overdue.`;
      },
    },
    completeAll: {
      title: "Complete every task",
      keywords: "done finish inbox zero",
      blocked: ({ userId }) => (users.get(userId)?.tasks.some((t) => !t.done) ? null : "Nothing is open."),
      run: ({ userId }) => {
        const open = (users.get(userId)?.tasks ?? []).filter((t) => !t.done);
        for (const task of open) task.done = true;
        return `Completed ${open.length} tasks.`;
      },
    },
  },
});
