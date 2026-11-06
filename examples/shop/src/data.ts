/**
 * Kraftlauget Shop's mock data. Everything lives in the browser and resets on reload: there is
 * no database, no payment and no real account. Dates are offsets from today, so the order
 * history always looks recent.
 */

/** The starting categories, in display order. Admins can add more by typing a new one. */
export const CATEGORIES = ["Klede", "Tilbehøyr", "Kvardag"];
export type Category = string;

export const ART_KINDS = [
  "hoodie",
  "tee",
  "oversized",
  "crewneck",
  "jacket",
  "cap",
  "beanie",
  "tote",
  "socks",
  "sleeve",
  "mug",
  "bottle",
  "tumbler",
  "notebook",
] as const;
export type ArtKind = (typeof ART_KINDS)[number];

/** Product colours. `ink` is the colour details and the logo badge are drawn in on top of it. */
export const SWATCHES = {
  svart: { name: "Svart", color: "#1e1e1e", ink: "#f8f5ec" },
  kol: { name: "Kol", color: "#3b3b3a", ink: "#f8f5ec" },
  kremkvit: { name: "Kremkvit", color: "#f4efe3", ink: "#1e1e1e" },
  sand: { name: "Sand", color: "#d5c8b8", ink: "#1e1e1e" },
  skog: { name: "Skog", color: "#3f4b3b", ink: "#f8f5ec" },
  gul: { name: "Kraftgul", color: "#ffb700", ink: "#1e1e1e" },
  stal: { name: "Stål", color: "#b9bbbb", ink: "#1e1e1e" },
} as const;
export type Swatch = keyof typeof SWATCHES;

export const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

export interface Product {
  id: number;
  name: string;
  category: Category;
  price: number;
  description: string;
  /** Material, fit and care, shown as a short list on the product page. */
  details: string[];
  art: ArtKind;
  /** Colours it comes in. The first is the one shown in the catalogue. */
  colours: Swatch[];
  /** Sizes to pick from, or empty for one size. */
  sizes: string[];
  /** Units in stock. 0 means sold out. */
  stock: number;
  badge?: string;
}

export const PRODUCTS: Product[] = [
  {
    id: 1, name: "Kraftlauget Hoodie", category: "Klede", price: 749, art: "hoodie", colours: ["svart", "sand", "skog"], sizes: CLOTHING_SIZES, stock: 42, badge: "Favoritt",
    description: "Ein mjuk og komfortabel hoodie for lange arbeidsdagar, kaffipausar og alt imellom. Diskret Kraftlauget-broderi og ei avslappa passform.",
    details: ["80 % økologisk bomull, 20 % resirkulert polyester", "Brodert logo på brystet", "Avslappa passform, kenguru-lomme"],
  },
  {
    id: 2, name: "Logo T-skjorte", category: "Klede", price: 299, art: "tee", colours: ["kremkvit", "svart"], sizes: CLOTHING_SIZES, stock: 80,
    description: "Den klassiske. Tett, mjuk bomull og ein liten trykt logo der han høyrer heime. Går like fint under ein blazer som på hytta.",
    details: ["100 % økologisk bomull, 180 g/m²", "Trykt logo på brystet", "Normal passform"],
  },
  {
    id: 3, name: "Oversized T-skjorte", category: "Klede", price: 349, art: "oversized", colours: ["sand", "kol"], sizes: CLOTHING_SIZES, stock: 24, badge: "Nyheit",
    description: "Tung bomull, låge skuldrer og romsleg kropp. «Skikkeleg handverk» står brodert over ryggen, logoen sit diskret framme.",
    details: ["100 % bomull, 240 g/m²", "Brodert tekst over ryggen", "Romsleg passform, vel di vanlege storleik"],
  },
  {
    id: 4, name: "Crewneck Lauget", category: "Klede", price: 649, art: "crewneck", colours: ["skog", "kremkvit", "svart"], sizes: CLOTHING_SIZES, stock: 31,
    description: "Ein rein collegegenser med ribba kantar og tone-i-tone-broderi. Varm nok til morgonmøtet, lett nok til kontoret.",
    details: ["Børsta innside, 340 g/m²", "Tone-i-tone-broderi", "Normal passform"],
  },
  {
    id: 5, name: "Løpejakke", category: "Klede", price: 1190, art: "jacket", colours: ["svart", "gul"], sizes: CLOTHING_SIZES, stock: 6,
    description: "Lett og vindtett, for lunsjløpeturen eller sykkelturen til jobb. Refleksdetaljar og ein logo som skin når det er mørkt.",
    details: ["Vindtett og vassavstøytande", "Refleksdetaljar framme og bak", "Pakkast ned i eiga lomme"],
  },
  {
    id: 6, name: "Caps", category: "Tilbehøyr", price: 279, art: "cap", colours: ["svart", "sand"], sizes: [], stock: 55,
    description: "Ein låg, umetta caps i vaska bomullstwill med brodert tannhjul framme. Justerbar reim bak.",
    details: ["100 % bomullstwill", "Brodert logo", "Éin storleik, justerbar"],
  },
  {
    id: 7, name: "Beanie", category: "Tilbehøyr", price: 249, art: "beanie", colours: ["gul", "svart", "kremkvit"], sizes: [], stock: 38, badge: "Favoritt",
    description: "Ribbestrikka merinoull med ein vevd lapp på bretten. Varm, mjuk og utan å klø.",
    details: ["100 % merinoull", "Vevd logolapp", "Éin storleik"],
  },
  {
    id: 8, name: "Totebag", category: "Tilbehøyr", price: 199, art: "tote", colours: ["kremkvit", "svart"], sizes: [], stock: 120,
    description: "Kraftig canvas med lange handtak og innerlomme. Har plass til laptopen, matpakka og vel så det.",
    details: ["Tung bomullscanvas, 340 g/m²", "Innerlomme med glidelås", "38 × 42 cm"],
  },
  {
    id: 9, name: "Sokkar, 2-pakning", category: "Tilbehøyr", price: 149, art: "socks", colours: ["gul", "svart"], sizes: ["36–40", "41–46"], stock: 64,
    description: "Mjuke sokkar med ein liten logo på ankelen. Eitt par til kvardags, eitt par til fredagsfølelsen.",
    details: ["Kamma bomull med litt elastan", "Forsterka hæl og tå", "Eitt par svart, eitt par i fargen du vel"],
  },
  {
    id: 10, name: "Laptophylse", category: "Tilbehøyr", price: 449, art: "sleeve", colours: ["kol", "sand"], sizes: ['13"', '14"', '16"'], stock: 3,
    description: "Filt og vegansk skinn som tek vare på maskina mellom møta. Magnetlukking og ein preglogo.",
    details: ["Resirkulert ullfilt", "Magnetlukking", "Passar dei fleste 13–16\" maskiner"],
  },
  {
    id: 11, name: "Kaffikopp", category: "Kvardag", price: 179, art: "mug", colours: ["kremkvit", "svart"], sizes: [], stock: 48,
    description: "Handglasert steintøy som rommar ein skikkeleg kopp kaffi. For morgonmøte, kodegjennomgangar og alt imellom.",
    details: ["Steintøy, 350 ml", "Tåler oppvaskmaskin og mikro", "Kvar kopp er litt ulik"],
  },
  {
    id: 12, name: "Drikkeflaske", category: "Kvardag", price: 349, art: "bottle", colours: ["stal", "svart", "sand"], sizes: [], stock: 70, badge: "Favoritt",
    description: "Dobbeltvegga stål som held vatnet kaldt heile dagen og kaffien varm heile morgonen.",
    details: ["Rustfritt stål, 750 ml", "Kaldt i 24 t, varmt i 12 t", "Lekkasjesikker kork"],
  },
  {
    id: 13, name: "Termokopp", category: "Kvardag", price: 299, art: "tumbler", colours: ["svart", "gul"], sizes: [], stock: 0,
    description: "Kaffi på farten, utan søl i sekken. Passar i koppehaldaren og under dei fleste kaffimaskiner.",
    details: ["Rustfritt stål, 350 ml", "Lokk med glidelukking", "Passar i koppehaldarar"],
  },
  {
    id: 14, name: "Notatbok", category: "Kvardag", price: 159, art: "notebook", colours: ["svart", "gul", "sand"], sizes: [], stock: 90, badge: "Nyheit",
    description: "A5 med prikkark, for skisser, arkitektur og dei beste ideane frå lunsjen. Preglogo på permen.",
    details: ["A5, 160 sider med prikkar", "Liggjer flat når han er open", "Papir frå FSC-sertifisert skog"],
  },
];

export interface Customer {
  id: string;
  name: string;
  email: string;
  address: string;
  payment: string;
  memberSince: number;
}

/** Customer records. A persona's `customer` param picks which one is "theirs". */
export const CUSTOMERS: Customer[] = [
  { id: "amanda", name: "Amanda", email: "amanda@kraftlauget.example", address: "Eksempelvegen 4, 5003 Bergen", payment: "Visa som sluttar på 4242", memberSince: 2022 },
  { id: "svein", name: "Svein Fiskeseth", email: "svein.fiskeseth@example.com", address: "Testgata 11, 6100 Volda", payment: "Vipps", memberSince: 2024 },
  { id: "ingrid", name: "Ingrid Hansen", email: "ingrid.hansen@kraftlauget.example", address: "Bryggen 5, 5003 Bergen", payment: "Visa som sluttar på 1188", memberSince: 2023 },
  { id: "jonas", name: "Jonas Lie", email: "jonas.lie@example.com", address: "Torget 9, 4006 Stavanger", payment: "Vipps", memberSince: 2024 },
  { id: "maja", name: "Maja Bakke", email: "maja.bakke@example.com", address: "Strandvegen 21, 9008 Tromsø", payment: "Mastercard som sluttar på 0031", memberSince: 2021 },
];

/** Used by the persona-kit config, so the persona editor offers these as a dropdown. */
export const CUSTOMER_IDS = ["none", ...CUSTOMERS.map((c) => c.id)] as const;

/** Statuses are stored in Norwegian, as the shop shows them. */
export const ORDER_STATUSES = ["Under behandling", "Sendt", "Levert", "Kansellert"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** A short, stable class name per status for styling. */
export const STATUS_KEYS: Record<OrderStatus, string> = {
  "Under behandling": "processing",
  Sendt: "shipped",
  Levert: "delivered",
  Kansellert: "cancelled",
};

export interface OrderLine {
  productId: number;
  name: string;
  /** Colour and size, such as "Svart · M". Empty for one-size products in one colour. */
  variant: string;
  swatch?: Swatch;
  price: number;
  quantity: number;
}

export interface Order {
  id: number;
  /** The customer record, or null for a guest checkout. */
  customerId: string | null;
  customerName: string;
  email: string;
  address: string;
  date: string;
  status: OrderStatus;
  lines: OrderLine[];
  /** The discount the customer had when they ordered, in percent. Line prices are regular prices. */
  discount: number;
  shipping: number;
}

export const FREE_SHIPPING_FROM = 1000;
export const SHIPPING = 79;

export function shippingFor(subtotal: number): number {
  return subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING;
}

/** A price with a discount in percent, rounded to whole kroner. */
export const discounted = (price: number, percent: number) => Math.round((price * (100 - percent)) / 100);

export function orderSubtotal(order: Order): number {
  return order.lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

export function orderDiscount(order: Order): number {
  return order.lines.reduce((sum, line) => sum + (line.price - discounted(line.price, order.discount)) * line.quantity, 0);
}

export function orderTotal(order: Order): number {
  return orderSubtotal(order) - orderDiscount(order) + order.shipping;
}

/** "Svart · M" from a colour and a size, leaving out what the product doesn't vary by. */
export function variantLabel(product: Pick<Product, "colours" | "sizes">, swatch?: Swatch, size?: string): string {
  const colour = product.colours.length > 1 && swatch ? SWATCHES[swatch].name : "";
  return [colour, product.sizes.length > 0 ? size : ""].filter(Boolean).join(" · ");
}

function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

type MockItem = [productId: number, quantity: number, swatch?: Swatch, size?: string];

function mockOrder(id: number, customerId: string, discount: number, days: number, status: OrderStatus, items: MockItem[]): Order {
  const customer = CUSTOMERS.find((c) => c.id === customerId)!;
  const lines = items.map(([productId, quantity, swatch, size]) => {
    const product = PRODUCTS.find((p) => p.id === productId)!;
    const colour = swatch ?? product.colours[0];
    return { productId, name: product.name, variant: variantLabel(product, colour, size), swatch: colour, price: product.price, quantity };
  });
  const subtotal = lines.reduce((sum, l) => sum + discounted(l.price, discount) * l.quantity, 0);
  return {
    id,
    customerId,
    customerName: customer.name,
    email: customer.email,
    address: customer.address,
    date: daysAgo(days),
    status,
    lines,
    discount,
    shipping: shippingFor(subtotal),
  };
}

/** Amanda's orders carry the staff discount, Svein's the family discount. */
export const ORDERS: Order[] = [
  mockOrder(1048, "amanda", 30, 2, "Under behandling", [[5, 1, "svart", "M"], [9, 1, "gul", "36–40"]]),
  mockOrder(1047, "ingrid", 30, 3, "Under behandling", [[1, 1, "sand", "S"], [11, 2]]),
  mockOrder(1046, "jonas", 0, 4, "Sendt", [[12, 1, "stal"]]),
  mockOrder(1045, "svein", 15, 6, "Sendt", [[4, 1, "skog", "L"], [13, 1, "svart"]]),
  mockOrder(1044, "maja", 15, 7, "Sendt", [[4, 1, "skog", "M"], [7, 1, "gul"]]),
  mockOrder(1043, "ingrid", 30, 10, "Levert", [[14, 2, "gul"], [13, 1, "svart"]]),
  mockOrder(1041, "amanda", 30, 19, "Levert", [[1, 1, "svart", "S"], [6, 1, "sand"]]),
  mockOrder(1039, "jonas", 0, 23, "Kansellert", [[10, 1, "kol", '14"']]),
  mockOrder(1036, "svein", 15, 31, "Levert", [[6, 1, "svart"], [11, 2, "kremkvit"]]),
  mockOrder(1032, "amanda", 30, 47, "Levert", [[11, 2, "svart"], [12, 1, "svart"]]),
  mockOrder(1029, "maja", 15, 62, "Levert", [[2, 3, "kremkvit", "S"]]),
];

const money = new Intl.NumberFormat("nb-NO", { style: "currency", currency: "NOK", maximumFractionDigits: 0 });
export const formatPrice = (amount: number) => money.format(amount);

const dateFormat = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short", year: "numeric" });
export const formatDate = (iso: string) => dateFormat.format(new Date(`${iso}T12:00:00`));
