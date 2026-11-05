import { createPersonaKit } from "@persona-kit/core";
import { nodeMiddleware } from "@persona-kit/core/node";
import express from "express";
import { userIdFromCookie, users } from "./db";
import personas from "./personas.config";

const app = express();

// Mounted first; it answers only under /api/persona-kit, only on localhost, and never in production.
app.use(nodeMiddleware(createPersonaKit(personas)));

app.get("/api/me", (req, res) => {
  const user = users.get(userIdFromCookie(req.headers.cookie) ?? "");
  if (!user) {
    res.status(401).json({ error: "Not signed in." });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  res.json({
    name: user.name,
    email: user.email,
    open: user.tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due)),
    doneCount: user.tasks.filter((t) => t.done).length,
    today,
  });
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`tasks API on http://localhost:${port}`));
