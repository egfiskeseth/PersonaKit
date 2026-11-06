import { useState } from "react";
import { Hint, StatusBadge } from "../components";
import { CATEGORIES, SWATCHES, formatDate, formatPrice, orderTotal, type Category, type Product } from "../data";
import { usePersona, type ShopPersona } from "../persona";
import { DiscountBadge, Price, useDiscount } from "../pricing";
import { ProductArt } from "../ProductArt";
import { Link, navigate } from "../router";
import { addToCart, useShop } from "../store";

export function HomePage() {
  const { persona } = usePersona();
  return (
    <>
      {persona.role === "guest" && <Onboarding showSteps={persona.experience === "new"} />}
      {(persona.role === "staff" || persona.role === "family") && <WelcomeBack persona={persona} />}
      {(persona.role === "admin" || persona.role === "developer") && <AdminOverview persona={persona} />}
      <Featured />
      <Catalogue />
    </>
  );
}

const firstName = (persona: ShopPersona) => persona.name.split(" ")[0];
const scrollToCatalogue = () => document.getElementById("kolleksjonen")?.scrollIntoView({ behavior: "smooth" });

/** Four products in the 2×2 grid kraftlauget.no uses for its photos. */
function Collage() {
  const tiles: [Product["art"], keyof typeof SWATCHES][] = [["crewneck", "skog"], ["cap", "sand"], ["mug", "kremkvit"], ["notebook", "gul"]];
  return (
    <div className="collage" aria-hidden="true">
      {tiles.map(([art, swatch]) => <ProductArt key={art} art={art} swatch={swatch} />)}
    </div>
  );
}

function Onboarding({ showSteps }: { showSteps: boolean }) {
  const { settings } = useShop();
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Skikkeleg merch for skikkelege folk</span>
          <h1>Velkomen til Kraftlauget Shop</h1>
          <p>
            Her finn du favorittane frå Kraftlauget-kolleksjonen. Skikkeleg kvalitet, gjennomtenkt design og litt ekstra
            Kraftlauget-identitet.
          </p>
          <div className="hero-actions">
            <button className="button" onClick={scrollToCatalogue}>Sjå kolleksjonen</button>
          </div>
        </div>
        <Collage />
      </section>
      {showSteps && <section className="steps-band" aria-label="Slik handlar du">
        <span className="steps-title">Første gong her? Slik gjer du det:</span>
        <ol className="steps">
          <li>
            <span className="step-number">1</span>
            <span><strong>Finn noko du likar.</strong> Søk, vel ein kategori og trykk på eit produkt for detaljar.</span>
          </li>
          <li>
            <span className="step-number">2</span>
            <span><strong>Vel farge og storleik.</strong> Legg det i handlekorga. Du kan endre talet før du betaler.</span>
          </li>
          <li>
            <span className="step-number">3</span>
            <span><strong>Bestill som gjest.</strong> Namn, e-post og adresse er nok. Fri frakt over {formatPrice(settings.freeShippingFrom)}.</span>
          </li>
        </ol>
      </section>}
    </>
  );
}

function WelcomeBack({ persona }: { persona: ShopPersona }) {
  const { orders, customers } = useShop();
  const { percent } = useDiscount();
  const customer = customers.find((c) => c.id === persona.customerId);
  const mine = orders.filter((o) => o.customerId !== null && o.customerId === persona.customerId);
  const active = mine.find((o) => o.status === "Under behandling" || o.status === "Sendt");
  return (
    <section className="hero hero-welcome">
      <div className="hero-copy">
        <span className="eyebrow">{persona.role === "staff" ? "Tilsett i Kraftlauget" : "Familie av ein Kraftlauget-tilsett"}</span>
        <h1>Hei, {firstName(persona)}!</h1>
        <DiscountBadge className="large" />
        <p>
          {percent > 0 ? `Du får ${percent} % rabatt på heile kolleksjonen. Prisane du ser, er allereie trekte frå. ` : ""}
          {active ? `Bestilling #${active.id} ${active.status === "Sendt" ? "er på veg til deg" : "blir pakka no"}.` : ""}
        </p>
        {customer && <p className="muted small">Innlogga som {customer.email}</p>}
      </div>
      {mine.length > 0 && (
        <div className="recent-orders">
          <div className="section-head">
            <h2>Dine tidlegare bestillingar</h2>
            <Link to="/orders">Sjå alle</Link>
          </div>
          {mine.slice(0, 3).map((order) => (
            <Link key={order.id} to={`/orders/${order.id}`} className="recent-order">
              <span className="recent-order-main">
                <strong>#{order.id}</strong>
                <span className="muted">{formatDate(order.date)} · {order.lines.map((l) => l.name).join(", ")}</span>
              </span>
              <span className="recent-order-side">
                <StatusBadge status={order.status} />
                <span>{formatPrice(orderTotal(order))}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function AdminOverview({ persona }: { persona: ShopPersona }) {
  const { orders, products, discounts } = useShop();
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const revenue = orders
    .filter((o) => o.status !== "Kansellert" && new Date(o.date) >= since)
    .reduce((sum, o) => sum + orderTotal(o), 0);
  return (
    <section className="hero hero-staff">
      <div className="hero-copy">
        <span className="eyebrow">{persona.role === "developer" ? "Utviklar" : "Administrator"}</span>
        <h1>Hei, {firstName(persona)}.</h1>
        <p>
          {persona.role === "developer"
            ? "Du har tilgang til alt: administrasjon, bestillingar, brukarar og utviklarverktøy."
            : "Du styrer butikken: produkt, lager, prisar, rabattar og alle bestillingar."}
        </p>
        <div className="hero-actions">
          {persona.role === "developer" && <Link to="/developer" className="button">Utviklarverktøy</Link>}
          <Link to="/admin" className={`button ${persona.role === "developer" ? "secondary" : ""}`}>Administrer butikken</Link>
          <Link to="/orders" className="button secondary">Alle bestillingar</Link>
        </div>
      </div>
      <div className="stats">
        <Stat value={orders.filter((o) => o.status === "Under behandling").length} label="Skal pakkast" />
        <Stat value={products.filter((p) => p.stock <= 5).length} label="Lite på lager" />
        <Stat value={formatPrice(revenue)} label="Siste 30 dagar" />
        <Stat value={products.length} label="Produkt" />
        <Stat value={`${discounts.staff} %`} label="Tilsettrabatt" />
        <Stat value={`${discounts.family} %`} label="Familierabatt" />
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

function Featured() {
  const { products } = useShop();
  const favourites = products.filter((p) => p.badge === "Favoritt").slice(0, 3);
  if (favourites.length === 0) return null;
  return (
    <section className="featured">
      <div className="featured-head">
        <h2>Favorittane våre</h2>
        <p>Det folk faktisk brukar, på kontoret og elles.</p>
      </div>
      <div className="featured-grid">
        {favourites.map((product) => (
          <Link key={product.id} to={`/products/${product.id}`} className="featured-card">
            <ProductArt art={product.art} swatch={product.colours[0] ?? "svart"} />
            <span className="featured-name">{product.name}</span>
            <Price amount={product.price} className="featured-price" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function Catalogue() {
  const { products } = useShop();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "Alle">("Alle");
  const categories = [...new Set([...CATEGORIES, ...products.map((p) => p.category)])].filter((c) => products.some((p) => p.category === c));
  const q = query.trim().toLowerCase();
  const shown = products.filter(
    (p) =>
      (category === "Alle" || p.category === category) &&
      (!q || `${p.name} ${p.category} ${p.description} ${p.colours.map((c) => SWATCHES[c]?.name).join(" ")}`.toLowerCase().includes(q)),
  );

  return (
    <section className="catalogue" id="kolleksjonen">
      <div className="catalogue-head">
        <h2>Heile kolleksjonen</h2>
        <input className="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Søk i produkta" aria-label="Søk i produkta" />
      </div>
      <div className="chips" role="group" aria-label="Kategori">
        {["Alle", ...categories].map((c) => (
          <button key={c} className={`chip ${category === c ? "selected" : ""}`} onClick={() => setCategory(c)}>
            {c === "Alle" ? "Alle produkt" : c}
          </button>
        ))}
      </div>
      <Hint>Trykk på eit produkt for å sjå fargar, storleikar og detaljar. Med + legg du det rett i handlekorga.</Hint>
      {shown.length === 0 ? (
        <p className="empty">Ingenting passar med «{query}». Prøv eit anna ord eller ein annan kategori.</p>
      ) : (
        <div className="grid">
          {shown.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}

function ProductCard({ product }: { product: Product }) {
  const { persona, can } = usePersona();
  const [added, setAdded] = useState(false);
  const needsSize = product.sizes.length > 0;
  function add() {
    // Products with sizes need one picked first, on the product page.
    if (needsSize) return navigate(`/products/${product.id}`);
    addToCart(persona.id, product.id);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }
  return (
    <article className="card">
      <Link to={`/products/${product.id}`} className="card-link">
        <ProductArt art={product.art} swatch={product.colours[0] ?? "svart"} />
        {product.stock === 0 ? (
          <span className="badge badge-soldout">Utseld</span>
        ) : (
          product.badge && <span className={`badge ${product.badge === "Nyheit" ? "badge-new" : ""}`}>{product.badge}</span>
        )}
        <span className="card-body">
          <span className="card-name">{product.name}</span>
          <Price amount={product.price} className="card-price" />
          {product.colours.length > 1 && (
            <span className="card-colours" aria-label={`${product.colours.length} fargar`}>
              {product.colours.map((c) => <span key={c} className="dot" style={{ background: SWATCHES[c]?.color }} />)}
            </span>
          )}
        </span>
      </Link>
      {can.addToCart && product.stock > 0 && (
        <button
          className={`quick-add ${added ? "added" : ""}`}
          onClick={add}
          aria-label={needsSize ? `Vel storleik for ${product.name}` : `Legg ${product.name} i handlekorga`}
          title={needsSize ? "Vel storleik" : "Legg i handlekorga"}
        >
          {added ? "✓" : "+"}
        </button>
      )}
    </article>
  );
}
