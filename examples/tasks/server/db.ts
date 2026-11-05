import { randomUUID } from "node:crypto";

/** The example's whole "database": in memory, gone on restart. A real app has its own. */
export interface Task {
  id: number;
  title: string;
  due: string;
  done: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  tasks: Task[];
}

export const users = new Map<string, User>();
const sessions = new Map<string, string>();
let nextTaskId = 1;

export function newTask(title: string, due: Date, done = false): Task {
  return { id: nextTaskId++, title, due: due.toISOString().slice(0, 10), done };
}

export function createSession(userId: string): string {
  const sid = randomUUID();
  sessions.set(sid, userId);
  return sid;
}

export function userIdFromCookie(cookieHeader: string | null | undefined): string | null {
  const sid = /(?:^|;\s*)sid=([^;]+)/.exec(cookieHeader ?? "")?.[1];
  return (sid && sessions.get(sid)) || null;
}
