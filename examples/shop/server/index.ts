import { createPersonaKit } from "@persona-kit/core";
import { nodeMiddleware } from "@persona-kit/core/node";
import express from "express";
import personas from "./personas.config";

const app = express();

// Answers only under /api/persona-kit, only on localhost, and never in production.
// The shop itself needs no API: its data is mock data in the browser.
app.use(nodeMiddleware(createPersonaKit(personas)));

// Anything else on this port is someone opening the API port by mistake: point them to the shop.
app.use((_req, res) => {
  res
    .status(404)
    .type("text/plain")
    .send("This port only serves the persona-kit API (/api/persona-kit/*).\nOpen the shop at the URL Vite printed, usually http://localhost:5173.\n");
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`persona-kit API listening on port ${port} (API only; open the shop at the Vite URL)`));
