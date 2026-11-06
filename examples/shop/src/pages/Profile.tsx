import { useState, type FormEvent } from "react";
import { Denied } from "../components";
import { usePersona } from "../persona";
import { DiscountBadge } from "../pricing";
import { updateCustomer, useShop } from "../store";

/** The signed-in customer's own details. Only roles with an account get here. */
export function ProfilePage() {
  const { persona, can } = usePersona();
  const { customers, orders } = useShop();
  const customer = customers.find((c) => c.id === persona.customerId);

  if (!can.account || !customer) {
    return (
      <Denied title="Ingen kundeprofil">
        {can.account
          ? "Denne personaen er ikkje kopla til ein kundekonto."
          : "Profilen høyrer til innlogga kundar. Som gjest handlar du utan konto, og det finst inga registrering."}
      </Denied>
    );
  }
  return <ProfileForm key={customer.id} customer={customer} orderCount={orders.filter((o) => o.customerId === customer.id).length} />;
}

function ProfileForm({ customer, orderCount }: { customer: ReturnType<typeof useShop>["customers"][number]; orderCount: number }) {
  const [form, setForm] = useState(customer);
  const [saved, setSaved] = useState(false);
  const field = (key: "name" | "email" | "address" | "payment") => ({
    value: form[key],
    required: true,
    onChange: (e: { target: { value: string } }) => {
      setForm({ ...form, [key]: e.target.value });
      setSaved(false);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    updateCustomer(form);
    setSaved(true);
  }

  return (
    <div className="profile">
      <div className="page-head">
        <div>
          <h1>Min profil</h1>
          <p className="muted">Kunde sidan {customer.memberSince} · {orderCount} bestillingar</p>
        </div>
        <DiscountBadge />
      </div>
      <form className="profile-form" onSubmit={submit}>
        <label>Namn<input {...field("name")} autoComplete="name" /></label>
        <label>E-post<input {...field("email")} type="email" autoComplete="email" /></label>
        <label className="span-2">Leveringsadresse<input {...field("address")} autoComplete="street-address" /></label>
        <label className="span-2">Betaling<input {...field("payment")} /></label>
        <div className="span-2 form-actions">
          <button className="button">Lagre</button>
          {saved && <span className="added-note">Lagra. Kassa brukar dei nye opplysningane.</span>}
        </div>
      </form>
    </div>
  );
}
