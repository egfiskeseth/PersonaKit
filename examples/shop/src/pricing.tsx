import { discounted, formatPrice } from "./data";
import { usePersona, type Role } from "./persona";
import { discountFor, useShop } from "./store";

export function discountLabel(role: Role, percent: number): string {
  if (role === "staff") return `Tilsettrabatt – ${percent} %`;
  if (role === "family") return `Familierabatt – ${percent} %`;
  return `Rabatt – ${percent} %`;
}

/** The active persona's discount. Re-renders when the persona or an admin's discount rates change. */
export function useDiscount(): { percent: number; label: string | null; role: Role } {
  const { persona } = usePersona();
  useShop();
  const percent = discountFor(persona);
  return { percent, label: percent > 0 ? discountLabel(persona.role, percent) : null, role: persona.role };
}

/** A price as the active persona pays it. With a discount, the regular price stays visible, struck through. */
export function Price({ amount, className = "" }: { amount: number; className?: string }) {
  const { percent } = useDiscount();
  if (!percent) return <span className={`price ${className}`}>{formatPrice(amount)}</span>;
  return (
    <span className={`price has-discount ${className}`}>
      <span className="price-now">{formatPrice(discounted(amount, percent))}</span>
      <s className="price-was" aria-label={`Ordinær pris ${formatPrice(amount)}`}>{formatPrice(amount)}</s>
    </span>
  );
}

export function DiscountBadge({ className = "" }: { className?: string }) {
  const { label, role } = useDiscount();
  if (!label) return null;
  return <span className={`discount-badge discount-${role} ${className}`}>{label}</span>;
}
