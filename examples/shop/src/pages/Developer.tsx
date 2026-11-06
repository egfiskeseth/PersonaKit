import { useState } from "react";
import { Denied } from "../components";
import { usePersona as usePersonaDevtools } from "@kraftlauget/persona-devtools/react";
import { PERMISSIONS, ROLE_LABELS, ROLES, permissionList, usePersona, type Permissions } from "../persona";
import { Link } from "../router";
import { discountFor, removeCustomer, resetDemoData, setSettings, useShop } from "../store";

const PERMISSION_LABELS: Record<keyof Permissions, string> = {
  addToCart: "Handlekorg og kasse",
  account: "Eigen profil og ordrehistorikk",
  viewAllOrders: "Alle bestillingar og kundedata",
  changeOrderStatus: "Endre ordrestatus",
  manageProducts: "Produkt, prisar og lager",
  manageDiscounts: "Rabattar",
  developerTools: "Utviklarverktøy",
};

/** Developer tools: only the developer role gets here. */
export function DeveloperPage() {
  const { persona, can } = usePersona();
  const devtools = usePersonaDevtools();
  const { customers, orders, settings, discounts } = useShop();
  const [confirm, setConfirm] = useState<string | null>(null);

  if (!can.developerTools) {
    return (
      <Denied title="Utviklarverktøya er berre for utviklarar">
        {can.manageProducts
          ? "Som administrator styrer du butikken, men tekniske innstillingar og testdata høyrer til utviklarane."
          : "Denne sida krev utviklartilgang."}
      </Denied>
    );
  }

  return (
    <div className="developer">
      <div className="page-head">
        <div>
          <h1>Utviklar</h1>
          <p className="muted">Konfigurasjon, brukarar og testdata. Alt ligg i nettlesaren og forsvinn ved omlasting.</p>
        </div>
      </div>

      <div className="dev-grid">
        <section className="dev-card">
          <h2>Aktiv persona</h2>
          <p className="muted small">
            Frå <code>usePersona()</code> i Persona DevTools, og korleis butikken tolkar han.
          </p>
          <pre className="code">
            {JSON.stringify(
              {
                devtools: devtools.persona && { id: devtools.persona.id, role: devtools.persona.role, params: devtools.persona.params, accessibility: devtools.persona.accessibility },
                shop: { ...persona, discountPercentage: discountFor(persona), permissions: permissionList(persona.role) },
              },
              null,
              2,
            )}
          </pre>
        </section>

        <section className="dev-card">
          <h2>Butikkinnstillingar</h2>
          <div className="dev-fields">
            <label>
              Fri frakt frå (kr)
              <input type="number" min={0} value={settings.freeShippingFrom} onChange={(e) => setSettings({ freeShippingFrom: Number(e.target.value) || 0 })} />
            </label>
            <label>
              Fraktpris (kr)
              <input type="number" min={0} value={settings.shipping} onChange={(e) => setSettings({ shipping: Number(e.target.value) || 0 })} />
            </label>
          </div>
          <p className="muted small">
            Rabattar: tilsette {discounts.staff} %, familie {discounts.family} %. <Link to="/admin">Endre i administrasjonen →</Link>
          </p>
          <h2 className="dev-subhead">Testdata</h2>
          <p className="muted small">Set produkt, bestillingar, kundar, rabattar og handlekorger tilbake til start.</p>
          {confirm === "reset" ? (
            <button className="button danger" autoFocus onBlur={() => setConfirm(null)} onClick={() => { resetDemoData(); setConfirm(null); }}>
              Stadfest tilbakestilling
            </button>
          ) : (
            <button className="button secondary" onClick={() => setConfirm("reset")}>Tilbakestill testdata</button>
          )}
        </section>
      </div>

      <section className="dev-card">
        <h2>Tilgangsmatrise</h2>
        <div className="table-wrap">
          <table className="table matrix">
            <thead>
              <tr>
                <th>Tilgang</th>
                {ROLES.map((r) => <th key={r} className={r === persona.role ? "current" : ""}>{ROLE_LABELS[r]}</th>)}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(PERMISSION_LABELS) as (keyof Permissions)[]).map((key) => (
                <tr key={key}>
                  <td>{PERMISSION_LABELS[key]}</td>
                  {ROLES.map((r) => (
                    <td key={r} className={r === persona.role ? "current" : ""}>{PERMISSIONS[r][key] ? "✓" : "–"}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <td>Rabatt</td>
                {ROLES.map((r) => <td key={r} className={r === persona.role ? "current" : ""}>{discounts[r]} %</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="dev-card">
        <h2>Brukarar</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Namn</th><th>E-post</th><th>Kunde sidan</th><th className="num">Bestillingar</th><th /></tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="static">
                  <td><strong>{c.name}</strong> <span className="muted">({c.id})</span></td>
                  <td>{c.email}</td>
                  <td>{c.memberSince}</td>
                  <td className="num"><Link to={`/orders?q=${encodeURIComponent(c.email)}`}>{orders.filter((o) => o.customerId === c.id).length}</Link></td>
                  <td className="num">
                    {confirm === c.id ? (
                      <button className="button danger small" autoFocus onBlur={() => setConfirm(null)} onClick={() => { removeCustomer(c.id); setConfirm(null); }}>Stadfest</button>
                    ) : (
                      <button className="button ghost small" onClick={() => setConfirm(c.id)}>Fjern</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dev-card">
        <h2>Byte av persona frå konsollen</h2>
        <pre className="code">{`await personaDevtools.switch("amanda")
personaDevtools.accessibility({ vision: "grayscale" })   // på toppen av personaen
personaDevtools.accessibility(null)                      // tilbake til personaen sine eigne
personaDevtools.get()`}</pre>
      </section>
    </div>
  );
}
