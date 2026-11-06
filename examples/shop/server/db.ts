import { randomUUID } from "node:crypto";

/**
 * The example's only server state: who exists and who is signed in, in memory.
 * The shop's products, orders and carts are mock data in the browser (src/data.ts).
 */
export interface User {
  id: string;
  name: string;
  email: string;
}

export const users = new Map<string, User>();
const sessions = new Map<string, string>();

export function createSession(userId: string): string {
  const sid = randomUUID();
  sessions.set(sid, userId);
  return sid;
}

export function userIdFromCookie(cookieHeader: string | null | undefined): string | null {
  const sid = /(?:^|;\s*)sid=([^;]+)/.exec(cookieHeader ?? "")?.[1];
  return (sid && sessions.get(sid)) || null;
}
