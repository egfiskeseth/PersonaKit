import { useSyncExternalStore } from "react";
import {
  CUSTOMERS,
  FREE_SHIPPING_FROM,
  ORDERS,
  PRODUCTS,
  SHIPPING,
  discounted,
  variantLabel,
  type Customer,
  type Order,
  type OrderStatus,
  type Product,
  type Swatch,
} from "./data";
import { DEFAULT_DISCOUNTS, setDiscountSource, type Role, type ShopPersona } from "./persona";

export interface ShopSettings {
  freeShippingFrom: number;
  shipping: number;
}

/**
 * Products, orders, customers, discounts and carts, in memory. Shared by every persona, so an
 * admin's edit shows up for everyone.
 */
interface ShopState {
  products: Product[];
  orders: Order[];
  customers: Customer[];
  /** Discount per role, in percent. Admins can change these. */
  discounts: Record<Role, number>;
  settings: ShopSettings;
  /** One cart per persona id, so switching persona never mixes carts or carries a discount over. */
  carts: Record<string, CartLine[]>;
}

const initialState = (): ShopState => ({
  products: PRODUCTS,
  orders: ORDERS,
  customers: CUSTOMERS,
  discounts: { ...DEFAULT_DISCOUNTS },
  settings: { freeShippingFrom: FREE_SHIPPING_FROM, shipping: SHIPPING },
  carts: {},
});

let state: ShopState = initialState();
const listeners = new Set<() => void>();

function update(next: Partial<ShopState>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

/** The discount a persona gets right now, in percent. */
export function discountFor(persona: ShopPersona): number {
  return persona.discountOverride ?? state.discounts[persona.role] ?? 0;
}
setDiscountSource(discountFor);

export function shippingFor(subtotal: number): number {
  const { freeShippingFrom, shipping } = state.settings;
  return subtotal === 0 || subtotal >= freeShippingFrom ? 0 : shipping;
}

export function useShop(): ShopState {
  return useSyncExternalStore(
    (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    () => state,
  );
}

export interface CartLine {
  productId: number;
  swatch: Swatch;
  /** Empty for one-size products. */
  size: string;
  quantity: number;
}

/** One line per product, colour and size. */
export const lineKey = (line: Pick<CartLine, "productId" | "swatch" | "size">) => `${line.productId}|${line.swatch}|${line.size}`;

export function cartOf(personaId: string): CartLine[] {
  return state.carts[personaId] ?? [];
}

export function setQuantity(personaId: string, key: string, quantity: number) {
  const lines = cartOf(personaId)
    .map((line) => (lineKey(line) === key ? { ...line, quantity } : line))
    .filter((line) => line.quantity > 0);
  update({ carts: { ...state.carts, [personaId]: lines } });
}

/** Adds one, in the product's first colour and no size unless given. */
export function addToCart(personaId: string, productId: number, variant: { swatch?: Swatch; size?: string } = {}) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return;
  const line = { productId, swatch: variant.swatch ?? product.colours[0] ?? "svart", size: variant.size ?? "" };
  const existing = cartOf(personaId).find((l) => lineKey(l) === lineKey(line));
  const lines = existing
    ? cartOf(personaId).map((l) => (l === existing ? { ...l, quantity: l.quantity + 1 } : l))
    : [...cartOf(personaId), { ...line, quantity: 1 }];
  update({ carts: { ...state.carts, [personaId]: lines } });
}

export function placeOrder(
  personaId: string,
  discount: number,
  customer: { customerId: string | null; name: string; email: string; address: string },
): Order {
  const lines = cartOf(personaId).flatMap(({ productId, swatch, size, quantity }) => {
    const product = state.products.find((p) => p.id === productId);
    return product
      ? [{ productId, name: product.name, variant: variantLabel(product, swatch, size), swatch, price: product.price, quantity }]
      : [];
  });
  const subtotal = lines.reduce((sum, l) => sum + discounted(l.price, discount) * l.quantity, 0);
  const order: Order = {
    id: Math.max(...state.orders.map((o) => o.id)) + 1,
    customerId: customer.customerId,
    customerName: customer.name,
    email: customer.email,
    address: customer.address,
    date: new Date().toISOString().slice(0, 10),
    status: "Under behandling",
    lines,
    discount,
    shipping: shippingFor(subtotal),
  };
  update({ orders: [order, ...state.orders], carts: { ...state.carts, [personaId]: [] } });
  return order;
}

export function setOrderStatus(orderId: number, status: OrderStatus) {
  update({ orders: state.orders.map((o) => (o.id === orderId ? { ...o, status } : o)) });
}

export function saveProduct(product: Omit<Product, "id"> & { id?: number }) {
  if (product.id) {
    update({ products: state.products.map((p) => (p.id === product.id ? { ...p, ...product, id: p.id } : p)) });
  } else {
    const id = Math.max(0, ...state.products.map((p) => p.id)) + 1;
    update({ products: [...state.products, { ...product, id }] });
  }
}

export function deleteProduct(productId: number) {
  const carts = Object.fromEntries(
    Object.entries(state.carts).map(([id, lines]) => [id, lines.filter((l) => l.productId !== productId)]),
  );
  update({ products: state.products.filter((p) => p.id !== productId), carts });
}

export function setDiscount(role: Role, percent: number) {
  update({ discounts: { ...state.discounts, [role]: Math.min(100, Math.max(0, Math.round(percent) || 0)) } });
}

export function setSettings(settings: Partial<ShopSettings>) {
  update({ settings: { ...state.settings, ...settings } });
}

export function updateCustomer(customer: Customer) {
  update({ customers: state.customers.map((c) => (c.id === customer.id ? customer : c)) });
}

export function removeCustomer(customerId: string) {
  update({ customers: state.customers.filter((c) => c.id !== customerId) });
}

/** Back to the starting products, orders, customers, discounts and settings, with empty carts. */
export function resetDemoData() {
  state = initialState();
  for (const listener of listeners) listener();
}
