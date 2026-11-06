import { useEffect, useRef, useState, type ReactNode } from "react";
import { STATUS_KEYS, formatPrice, type OrderStatus } from "./data";
import { ROLE_LABELS, usePersona, type ShopPersona } from "./persona";
import { LOGO, MARK } from "./ProductArt";
import { DiscountBadge } from "./pricing";
import { Link, useLocation } from "./router";
import { cartOf, useShop } from "./store";

export function Avatar({ persona, size = 32 }: { persona: ShopPersona; size?: number }) {
  const { avatar, name } = persona;
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (avatar && /^(https?:|\/|data:)/.test(avatar)) return <img className="avatar" style={style} src={avatar} alt="" />;
  const text = avatar || name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className={`avatar role-${persona.role}`} style={{ ...style, fontSize: avatar ? size * 0.55 : style.fontSize }}>
      {text}
    </span>
  );
}

export function Header() {
  const { persona, can } = usePersona();
  useShop();
  const { pathname } = useLocation();
  const count = cartOf(persona.id).reduce((sum, line) => sum + line.quantity, 0);
  const backOffice = persona.role === "developer" || persona.role === "admin";
  const navClass = (prefix: string) => (pathname === prefix || (prefix !== "/" && pathname.startsWith(prefix)) ? "active" : "");

  return (
    <>
      {backOffice && (
        <div className={`staff-bar role-${persona.role}`}>
          <span className="staff-bar-label">{persona.role === "developer" ? "Utviklarvisning" : "Adminvisning"}</span>
          <span>{ROLE_LABELS[persona.role]}</span>
          <span className="staff-bar-note">
            {persona.role === "developer"
              ? "Full tilgang, også utviklarverktøy og innstillingar."
              : "Full tilgang til produkt, bestillingar og rabattar."}
          </span>
        </div>
      )}
      <header className="header">
        <div className="header-inner">
          <Link to="/" className="logo" aria-label="Kraftlauget Shop, til framsida">
            <img src={LOGO} alt="Kraftlauget" width="157" height="32" />
            <span className="logo-shop">Shop</span>
          </Link>
          <nav className="nav">
            <Link to="/" className={navClass("/")}>Butikk</Link>
            {can.account && <Link to="/orders" className={navClass("/orders")}>Mine bestillingar</Link>}
            {can.account && <Link to="/profile" className={navClass("/profile")}>Min profil</Link>}
            {can.viewAllOrders && <Link to="/orders" className={navClass("/orders")}>Bestillingar</Link>}
            {can.manageProducts && <Link to="/admin" className={navClass("/admin")}>Admin</Link>}
            {can.developerTools && <Link to="/developer" className={`nav-dev ${navClass("/developer")}`}>Utviklar</Link>}
          </nav>
          <div className="header-right">
            <DiscountBadge className="header-discount" />
            {can.addToCart && (
              <Link to="/cart" className={`cart-link ${navClass("/cart")}`} aria-label={`Handlekorg, ${count} varer`}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M6 7h12l-1.2 11.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8Z M9 7V6a3 3 0 0 1 6 0v1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
                <span className="cart-label">Handlekorg</span>
                {count > 0 && <span className="cart-count">{count}</span>}
              </Link>
            )}
            <AccountChip persona={persona} />
          </div>
        </div>
      </header>
      <Ticker />
    </>
  );
}

/**
 * A scrolling news ticker. It moves constantly, which is exactly what people with vestibular
 * disorders turn off: with prefers-reduced-motion it stands still and wraps. The pause button
 * meets WCAG 2.2.2 (moving content needs a way to stop it).
 */
function Ticker() {
  const { settings } = useShop();
  const [paused, setPaused] = useState(false);
  const items = [
    "Skikkeleg merch for skikkelege folk",
    `Fri frakt over ${formatPrice(settings.freeShippingFrom)}`,
    "Nyheit: Oversized T-skjorte og notatbok",
    "30 dagars opent kjøp",
    "Brodert, ikkje berre trykt",
  ];
  const group = (hidden: boolean) => (
    <ul className="ticker-group" aria-hidden={hidden || undefined}>
      {items.map((item) => (
        <li key={item}>
          <img src={MARK} alt="" width="16" height="16" />
          {item}
        </li>
      ))}
    </ul>
  );
  return (
    <div className={`ticker ${paused ? "paused" : ""}`}>
      <div className="ticker-viewport">
        <div className="ticker-track">
          {group(false)}
          {group(true)}
        </div>
      </div>
      <button className="ticker-toggle" onClick={() => setPaused(!paused)} aria-pressed={paused}>
        {paused ? "Spel av" : "Pause"}
      </button>
    </div>
  );
}

/** Who is signed in. Guests are anonymous: no name, nothing from an account. */
function AccountChip({ persona }: { persona: ShopPersona }) {
  if (persona.role === "guest") {
    return (
      <div className="account account-guest">
        <span className="avatar role-guest" style={{ width: 32, height: 32 }} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </span>
        <div className="account-text">
          <span className="account-name">Gjest</span>
          <span className="account-role">Ikkje innlogga</span>
        </div>
      </div>
    );
  }
  return (
    <div className="account">
      <Avatar persona={persona} />
      <div className="account-text">
        <span className="account-name">{persona.name}</span>
        <span className="account-role">{ROLE_LABELS[persona.role]}</span>
      </div>
    </div>
  );
}

/** Announces a persona change, so the switch is obvious during a demo. The app never switches persona itself. */
export function PersonaToast() {
  const { persona, ready } = usePersona();
  const previous = useRef<string | null>(null);
  const [shown, setShown] = useState<ShopPersona | null>(null);

  useEffect(() => {
    if (!ready) return;
    const key = `${persona.id}:${persona.role}:${persona.experience}:${persona.customerId}:${persona.discountOverride}`;
    if (previous.current !== null && previous.current !== key) setShown(persona);
    previous.current = key;
  }, [persona, ready]);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), 2800);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <div className="toast" role="status" key={shown.id + shown.role}>
      <Avatar persona={shown} size={28} />
      <span>
        No ser du butikken som <strong>{shown.name}</strong> · {ROLE_LABELS[shown.role]}
      </span>
    </div>
  );
}

/** Shown in place of a page the active persona can't use, rather than redirecting away. */
export function Denied({ title, children }: { title: string; children: ReactNode }) {
  const { persona } = usePersona();
  return (
    <div className="denied">
      <div className="denied-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28">
          <rect x="5" y="11" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </div>
      <h1>{title}</h1>
      <p>{children}</p>
      <p className="denied-who">
        <Avatar persona={persona} size={22} /> Du ser sida som {persona.name} · {ROLE_LABELS[persona.role]}
      </p>
      <Link to="/" className="button">Tilbake til butikken</Link>
    </div>
  );
}

/** Guidance for personas with `experience: "new"`. Hidden for everyone else. */
export function Hint({ children }: { children: ReactNode }) {
  const { persona } = usePersona();
  if (persona.experience !== "new") return null;
  return (
    <p className="hint">
      <span className="hint-icon" aria-hidden="true">i</span>
      <span>{children}</span>
    </p>
  );
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`status status-${STATUS_KEYS[status] ?? "processing"}`}>{status}</span>;
}
