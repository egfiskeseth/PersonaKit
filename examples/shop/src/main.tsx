import { StrictMode } from "react";
import { PersonaDevtools } from "@egfiskeseth/persona-devtools/react";
import { createRoot } from "react-dom/client";
import { Header } from "./components";
import { AdminPage } from "./pages/Admin";
import { CartPage } from "./pages/Cart";
import { DeveloperPage } from "./pages/Developer";
import { HomePage } from "./pages/Home";
import { OrderDetailPage, OrdersPage } from "./pages/Orders";
import { ProductPage } from "./pages/Product";
import { ProfilePage } from "./pages/Profile";
import { MARK } from "./ProductArt";
import { usePersona } from "./persona";
import { Link, useLocation } from "./router";
import "./styles.css";

function Page() {
  const { pathname } = useLocation();
  let match: RegExpExecArray | null;
  if (pathname === "/") return <HomePage />;
  if ((match = /^\/products\/(\d+)$/.exec(pathname))) return <ProductPage key={match[1]} id={Number(match[1])} />;
  if (pathname === "/cart") return <CartPage />;
  if (pathname === "/orders") return <OrdersPage />;
  if ((match = /^\/orders\/(\d+)$/.exec(pathname))) return <OrderDetailPage id={Number(match[1])} />;
  if (pathname === "/admin") return <AdminPage />;
  if (pathname === "/profile") return <ProfilePage />;
  if (pathname === "/developer") return <DeveloperPage />;
  return (
    <div className="empty-page">
      <h1>Fann ikkje sida</h1>
      <Link to="/" className="button">Tilbake til butikken</Link>
    </div>
  );
}

function App() {
  const { persona, ready } = usePersona();
  return (
    <>
      <Header />
      {/* Keyed on the persona, so a switch re-renders the page with a short fade and fresh local state. */}
      <main className="main" key={`${persona.id}:${persona.role}`}>
        {ready ? <Page /> : <div className="loading" aria-busy="true" />}
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <img src={MARK} alt="" width="40" height="40" />
          <div>
            <strong>Skikkeleg merch for skikkelege folk.</strong>
            <p>Kraftlauget Shop er ein demo for persona-kit. Produkt, kundar og bestillingar er testdata, og ingenting blir trekt.</p>
          </div>
        </div>
      </footer>
      {/* Persona DevTools: the tab on the right edge, or press backtick. In production builds this renders nothing. */}
      <PersonaDevtools />
    </>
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
