import { Denied, Hint, StatusBadge } from "../components";
import { ORDER_STATUSES, formatDate, formatPrice, orderDiscount, orderSubtotal, orderTotal, type OrderStatus } from "../data";
import { ROLE_LABELS, usePersona } from "../persona";
import { ProductArt } from "../ProductArt";
import { Link, navigate, useLocation } from "../router";
import { setOrderStatus, useShop } from "../store";

export function OrdersPage() {
  const { persona, can } = usePersona();
  if (can.viewAllOrders) return <OrderLookup />;
  if (can.account) return <OwnOrders customerId={persona.customerId} />;
  return (
    <Denied title="Ordrehistorikk krev ein konto">
      Som gjest kan du bestille, og kvitteringa kjem på e-post. Det finst ingen innlogging eller registrering i
      butikken.
    </Denied>
  );
}

function OwnOrders({ customerId }: { customerId: string | null }) {
  const { orders } = useShop();
  const mine = orders.filter((o) => o.customerId !== null && o.customerId === customerId);
  return (
    <div className="orders">
      <h1>Mine bestillingar</h1>
      {mine.length === 0 ? (
        <p className="empty">Du har ikkje bestilt noko enno.</p>
      ) : (
        <ul className="order-cards">
          {mine.map((order) => (
            <li key={order.id}>
              <Link to={`/orders/${order.id}`} className="order-card">
                <div className="order-card-head">
                  <strong>Bestilling #{order.id}</strong>
                  <StatusBadge status={order.status} />
                </div>
                <span className="muted">{formatDate(order.date)} · {formatPrice(orderTotal(order))}</span>
                <span className="order-card-items">{order.lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OrderLookup() {
  const { persona, can } = usePersona();
  const { orders } = useShop();
  const url = useLocation();
  const query = url.searchParams.get("q") ?? "";
  const status = (url.searchParams.get("status") ?? "Alle") as OrderStatus | "Alle";

  function setParams(next: { q?: string; status?: string }) {
    const params = new URLSearchParams({ q: query, status, ...next });
    if (!params.get("q")) params.delete("q");
    if (params.get("status") === "Alle") params.delete("status");
    window.history.replaceState(null, "", `/orders${params.toString() ? `?${params}` : ""}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  const q = query.trim().toLowerCase().replace(/^#/, "");
  const shown = orders.filter(
    (o) =>
      (status === "Alle" || o.status === status) &&
      (!q || `${o.id} ${o.customerName} ${o.email}`.toLowerCase().includes(q)),
  );

  return (
    <div className="orders">
      <div className="page-head">
        <h1>Bestillingar</h1>
        <span className={`access-pill role-${persona.role}`}>
          {can.changeOrderStatus ? "Kan endre status" : "Berre lesetilgang"} · {ROLE_LABELS[persona.role]}
        </span>
      </div>
      <div className="lookup-bar">
        <input
          className="search"
          type="search"
          value={query}
          onChange={(e) => setParams({ q: e.target.value })}
          placeholder="Ordrenummer, namn eller e-post"
          aria-label="Søk i bestillingar"
          autoFocus
        />
        <div className="chips">
          {(["Alle", ...ORDER_STATUSES] as const).map((s) => (
            <button key={s} className={`chip ${status === s ? "selected" : ""}`} onClick={() => setParams({ status: s })}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <Hint>Trykk på ei rad for å sjå heile bestillinga, kunden og kva som vart kjøpt.</Hint>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Ordre</th>
              <th>Kunde</th>
              <th>Dato</th>
              <th className="num">Sum</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((order) => (
              <tr key={order.id} onClick={() => navigate(`/orders/${order.id}`)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && navigate(`/orders/${order.id}`)}>
                <td><strong>#{order.id}</strong></td>
                <td>
                  {order.customerName}
                  <span className="muted block">{order.customerId ? order.email : "Gjestebestilling"}</span>
                </td>
                <td>{formatDate(order.date)}</td>
                <td className="num">{formatPrice(orderTotal(order))}</td>
                <td><StatusBadge status={order.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="empty">Ingen bestillingar passar.</p>}
      </div>
    </div>
  );
}

export function OrderDetailPage({ id }: { id: number }) {
  const { persona, can } = usePersona();
  const { orders, products, customers } = useShop();
  const order = orders.find((o) => o.id === id);
  const allowed = order && (can.viewAllOrders || (can.account && order.customerId !== null && order.customerId === persona.customerId));

  if (!order || !allowed) {
    return (
      <Denied title={`Bestilling #${id} er ikkje tilgjengeleg`}>
        {can.account
          ? "Du kan berre sjå dine eigne bestillingar."
          : "Ordredetaljar er berre for kunden som bestilte, og for administratorar."}
      </Denied>
    );
  }
  const customer = customers.find((c) => c.id === order.customerId);

  return (
    <div className="order-detail">
      <Link to="/orders" className="back">← {can.viewAllOrders ? "Bestillingar" : "Mine bestillingar"}</Link>
      <div className="page-head">
        <div>
          <h1>Bestilling #{order.id}</h1>
          <p className="muted">Bestilt {formatDate(order.date)}</p>
        </div>
        {can.changeOrderStatus ? (
          <label className="status-select">
            Status
            <select value={order.status} onChange={(e) => setOrderStatus(order.id, e.target.value as OrderStatus)}>
              {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        ) : (
          <StatusBadge status={order.status} />
        )}
      </div>

      <div className="order-layout">
        <ul className="cart-lines">
          {order.lines.map((line) => {
            const product = products.find((p) => p.id === line.productId);
            return (
              <li key={`${line.productId}-${line.variant}`} className="cart-line">
                {product ? <ProductArt art={product.art} swatch={line.swatch ?? product.colours[0] ?? "svart"} className="thumb" /> : <div className="thumb art" />}
                <div className="cart-line-info">
                  <span className="cart-line-name">{line.name}</span>
                  <span className="muted">{[line.variant, `${line.quantity} × ${formatPrice(line.price)}`].filter(Boolean).join(" · ")}</span>
                </div>
                <span className="cart-line-total">{formatPrice(line.price * line.quantity)}</span>
              </li>
            );
          })}
        </ul>
        <aside className="summary">
          <h2>{can.viewAllOrders ? "Kunde" : "Levering"}</h2>
          <div className="saved-details">
            <strong>{order.customerName}</strong>
            <span>{order.email}</span>
            <span>{order.address}</span>
            {can.viewAllOrders && <span className="muted">{customer ? `Kunde sidan ${customer.memberSince}` : "Gjestebestilling"}</span>}
          </div>
          {can.viewAllOrders && order.customerId && (
            <Link to={`/orders?q=${encodeURIComponent(order.email)}`}>Alle bestillingar frå {order.customerName.split(" ")[0]} →</Link>
          )}
          <dl>
            <div><dt>Ordinær pris</dt><dd>{formatPrice(orderSubtotal(order))}</dd></div>
            {order.discount > 0 && (
              <div className="summary-discount"><dt>Rabatt – {order.discount} %</dt><dd>−{formatPrice(orderDiscount(order))}</dd></div>
            )}
            <div><dt>Frakt</dt><dd>{order.shipping ? formatPrice(order.shipping) : "Gratis"}</dd></div>
            <div className="summary-total"><dt>Totalt</dt><dd>{formatPrice(orderTotal(order))}</dd></div>
          </dl>

        </aside>
      </div>
    </div>
  );
}
