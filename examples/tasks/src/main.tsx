import { lazy, StrictMode, Suspense, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

// Loaded only in development, so the palette never reaches a production bundle.
const PersonaPalette = import.meta.env.DEV
  ? lazy(() => import("@persona-kit/react").then((m) => ({ default: m.PersonaPalette })))
  : null;

interface Task {
  id: number;
  title: string;
  due: string;
  done: boolean;
}
interface Me {
  name: string;
  email: string;
  open: Task[];
  doneCount: number;
  today: string;
}

function App() {
  const [me, setMe] = useState<Me | null | "signed-out">(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/me");
    setMe(response.ok ? ((await response.json()) as Me) : "signed-out");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "32px 16px", fontFamily: "system-ui, sans-serif" }}>
      {me === null && <p>Loading…</p>}
      {me === "signed-out" && (
        <>
          <h1>Tasks</h1>
          <p>
            You are signed out. Press <kbd>`</kbd> to pick a persona, or open{" "}
            <a href="/api/persona-kit/sign-in?as=busy">/api/persona-kit/sign-in?as=busy</a>.
          </p>
        </>
      )}
      {me && me !== "signed-out" && (
        <>
          <h1>{me.name}'s tasks</h1>
          <p style={{ color: "#555" }}>
            {me.open.length} open · {me.open.filter((t) => t.due < me.today).length} overdue · {me.doneCount} done
          </p>
          {me.open.length === 0 ? (
            <p>Nothing to do. Enjoy it.</p>
          ) : (
            <ul style={{ paddingLeft: 0, listStyle: "none" }}>
              {me.open.map((task) => (
                <li key={task.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #eee" }}>
                  <span>{task.title}</span>
                  <span style={{ color: task.due < me.today ? "#c0392b" : "#777", whiteSpace: "nowrap" }}>{task.due}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {PersonaPalette && (
        <Suspense fallback={null}>
          <PersonaPalette onCommandDone={load} />
        </Suspense>
      )}
    </main>
  );
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
