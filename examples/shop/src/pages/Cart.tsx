import { useState, type FormEvent } from "react";
import { Denied, Hint } from "../components";
import { discounted, formatPrice, variantLabel, type Order } from "../data";
import { usePersona } from "../persona";
import { Price, useDiscount } from "../pricing";
import { ProductArt } from "../ProductArt";
import { Link } from "../router";
import { cartOf, lineKey, placeOrder, setQuantity, shippingFor, useShop } from "../store";

export function CartPage() {
  const { persona, can } = usePersona();
  const { products, settings } = useShop();
  // Prices come from the active persona on every render, so the totals follow a persona switch at once.
  const { percent, label } = useDiscount();
  const [placed, setPlaced] = useState<Order | null>(null);

  if (!can.addToCart) {
    return <Denied title="Du har inga handlekorg">Denne kontoen kan ikkje bestille.</Denied>;
  }

  if (placed) {
    return (
      <div className="empty-page confirmation">
        <div className="confirmation-check" aria-hidden="true">✓</div>
        <h1>Takk! Bestilling #{placed.id} er stadfesta.</h1>
        <p>Kvitteringa er på veg til {placed.email}. Vi seier frå når pakken er sendt.</p>
        <div className="hero-actions">
          {(can.account || can.viewAllOrders) && <Link to={`/orders/${placed.id}`} className="button">Sjå bestillinga</Link>}
          <Link to="/" className="button secondary">Handle meir</Link>
        </div>
      </div>
    );
  }

  const lines = cartOf(persona.id).flatMap((line) => {
    const product = products.find((p) => p.id === line.productId);
    return product ? [{ ...line, key: lineKey(line), product }] : [];
  });
  const regular = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const subtotal = lines.reduce((sum, l) => sum + discounted(l.product.price, percent) * l.quantity, 0);
  const shipping = shippingFor(subtotal);

  if (lines.length === 0) {
    return (
      <div className="empty-page">
        <h1>Handlekorga er tom</h1>
        <p>Finn noko du likar og trykk «Legg i handlekorga». Det ventar på deg her.</p>
        <Link to="/" className="button">Sjå kolleksjonen</Link>
      </div>
    );
  }

  return (
    <div className="cart">
      <h1>Handlekorga di</h1>
      <div className="cart-layout">
        <ul className="cart-lines">
          {lines.map(({ key, product, quantity, swatch, size }) => (
            <li key={key} className="cart-line">
              <Link to={`/products/${product.id}`}>
                <ProductArt art={product.art} swatch={swatch} className="thumb" />
              </Link>
              <div className="cart-line-info">
                <Link to={`/products/${product.id}`} className="cart-line-name">{product.name}</Link>
                <span className="muted">
                  {variantLabel(product, swatch, size) && <>{variantLabel(product, swatch, size)} · </>}
                  <Price amount={product.price} className="inline" />
                </span>
                <button className="link-button" onClick={() => setQuantity(persona.id, key, 0)}>Fjern</button>
              </div>
              <div className="stepper" aria-label={`Tal på ${product.name}`}>
                <button onClick={() => setQuantity(persona.id, key, quantity - 1)} aria-label="Ein færre">−</button>
                <span>{quantity}</span>
                <button onClick={() => setQuantity(persona.id, key, quantity + 1)} aria-label="Ein til">+</button>
              </div>
              <span className="cart-line-total">{formatPrice(discounted(product.price, percent) * quantity)}</span>
            </li>
          ))}
        </ul>

        <aside className="summary">
          <dl>
            <div><dt>Ordinær pris</dt><dd>{formatPrice(regular)}</dd></div>
            {percent > 0 && (
              <div className="summary-discount"><dt>{label}</dt><dd>−{formatPrice(regular - subtotal)}</dd></div>
            )}
            <div><dt>Frakt</dt><dd>{shipping ? formatPrice(shipping) : "Gratis"}</dd></div>
            <div className="summary-total"><dt>Totalt</dt><dd>{formatPrice(subtotal + shipping)}</dd></div>
          </dl>
          {percent > 0 && <p className="saving">Du sparar {formatPrice(regular - subtotal)} på denne bestillinga.</p>}
          {shipping > 0 && (
            <p className="muted small">Handle for {formatPrice(settings.freeShippingFrom - subtotal)} til, så er frakta gratis.</p>
          )}
          <Checkout percent={percent} onPlaced={setPlaced} />
        </aside>
      </div>
    </div>
  );
}

function Checkout({ percent, onPlaced }: { percent: number; onPlaced: (order: Order) => void }) {
  const { persona } = usePersona();
  const { customers } = useShop();
  const saved = customers.find((c) => c.id === persona.customerId);
  const [form, setForm] = useState({ name: "", email: "", address: "" });

  if (saved) {
    return (
      <div className="checkout">
        <div className="section-head">
          <h2>Lagra opplysningar</h2>
          <Link to="/profile">Endre</Link>
        </div>
        <div className="saved-details">
          <span><strong>{saved.name}</strong></span>
          <span>{saved.address}</span>
          <span>{saved.payment}</span>
        </div>
        <button
          className="button large full"
          onClick={() => onPlaced(placeOrder(persona.id, percent, { customerId: saved.id, name: saved.name, email: saved.email, address: saved.address }))}
        >
          Bestill
        </button>
        <p className="muted small">Dette er ein demo. Ingenting blir trekt.</p>
      </div>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onPlaced(placeOrder(persona.id, percent, { customerId: null, ...form }));
  }
  const field = (key: keyof typeof form) => ({
    value: form[key],
    required: true,
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });

  return (
    <form className="checkout" onSubmit={submit}>
      <h2>Bestill som gjest</h2>
      <Hint>Du treng ingen konto. E-posten brukar vi berre til kvittering og sporing.</Hint>
      <label>Fullt namn<input {...field("name")} autoComplete="name" /></label>
      <label>E-post<input {...field("email")} type="email" autoComplete="email" /></label>
      <label>Leveringsadresse<input {...field("address")} autoComplete="street-address" /></label>
      <button className="button large full">Bestill</button>
      <p className="muted small">Dette er ein demo. Ingenting blir trekt.</p>
    </form>
  );
}
