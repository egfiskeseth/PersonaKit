import { useState, type FormEvent } from "react";
import { Denied } from "../components";
import { ART_KINDS, CATEGORIES, CLOTHING_SIZES, SWATCHES, formatPrice, type Product, type Swatch } from "../data";
import { usePersona } from "../persona";
import { ProductArt } from "../ProductArt";
import { Link, useLocation } from "../router";
import { deleteProduct, saveProduct, setDiscount, useShop } from "../store";

type Draft = Omit<Product, "id"> & { id?: number };

const EMPTY: Draft = {
  name: "",
  category: "Klede",
  price: 0,
  description: "",
  details: [],
  art: "tee",
  colours: ["svart"],
  sizes: CLOTHING_SIZES,
  stock: 20,
  badge: "",
};

const ART_LABELS: Record<Product["art"], string> = {
  hoodie: "Hettegenser",
  tee: "T-skjorte",
  oversized: "Oversized T-skjorte",
  crewneck: "Collegegenser",
  jacket: "Jakke",
  cap: "Caps",
  beanie: "Lue",
  tote: "Totebag",
  socks: "Sokkar",
  sleeve: "Laptophylse",
  mug: "Kopp",
  bottle: "Flaske",
  tumbler: "Termokopp",
  notebook: "Notatbok",
};

export function AdminPage() {
  const { persona, can } = usePersona();
  const { products, discounts } = useShop();
  const editId = Number(useLocation().searchParams.get("edit")) || null;
  const [draft, setDraft] = useState<Draft | null>(() => products.find((p) => p.id === editId) ?? null);
  const [confirming, setConfirming] = useState<number | null>(null);

  if (!can.manageProducts) {
    return (
      <Denied title="Administrasjon er berre for administratorar">
        {persona.role === "staff" || persona.role === "family"
          ? "Kundekontoar kan handle og sjå eigne bestillingar, men ikkje endre produkt, rabattar eller andre kundar."
          : "Denne delen av butikken krev ein administratorkonto."}
      </Denied>
    );
  }

  return (
    <div className="admin">
      <div className="page-head">
        <div>
          <h1>Administrasjon</h1>
          <p className="muted">{products.length} produkt i butikken. Endringar syner med ein gong, for alle personas.</p>
        </div>
        <button className="button" onClick={() => setDraft({ ...EMPTY })}>Nytt produkt</button>
      </div>

      <section className="admin-discounts" aria-label="Rabattar">
        <div>
          <h2>Rabattar</h2>
          <p className="muted small">Gjeld alle produkt. Prisane og handlekorgene oppdaterer seg med ein gong.</p>
        </div>
        <label>
          Tilsette
          <span className="percent-input">
            <input type="number" min={0} max={100} value={discounts.staff} onChange={(e) => setDiscount("staff", Number(e.target.value))} aria-label="Tilsettrabatt i prosent" />%
          </span>
        </label>
        <label>
          Familie
          <span className="percent-input">
            <input type="number" min={0} max={100} value={discounts.family} onChange={(e) => setDiscount("family", Number(e.target.value))} aria-label="Familierabatt i prosent" />%
          </span>
        </label>
      </section>

      <div className="section-head admin-products-head">
        <h2>Produkt og lager</h2>
      </div>

      {draft && <ProductForm key={draft.id ?? "new"} initial={draft} onDone={() => setDraft(null)} />}

      <ul className="admin-list">
        {products.map((product) => (
          <li key={product.id} className="admin-row">
            <ProductArt art={product.art} swatch={product.colours[0] ?? "svart"} className="thumb" />
            <div className="admin-row-info">
              <Link to={`/products/${product.id}`} className="cart-line-name">{product.name}</Link>
              <span className="muted">
                {[
                  product.category,
                  product.colours.map((c) => SWATCHES[c]?.name).join(", "),
                  product.sizes.length ? `${product.sizes[0]}–${product.sizes.at(-1)}` : "Éin storleik",
                  product.stock === 0 ? "Utseld" : `${product.stock} på lager`,
                  product.badge,
                ].filter(Boolean).join(" · ")}
              </span>
            </div>
            <span className="admin-row-price">{formatPrice(product.price)}</span>
            <div className="admin-row-actions">
              <button className="button secondary small" onClick={() => setDraft(product)}>Rediger</button>
              {confirming === product.id ? (
                <button
                  className="button danger small"
                  onClick={() => {
                    deleteProduct(product.id);
                    setConfirming(null);
                    if (draft?.id === product.id) setDraft(null);
                  }}
                  onBlur={() => setConfirming(null)}
                  autoFocus
                >
                  Stadfest
                </button>
              ) : (
                <button className="button ghost small" onClick={() => setConfirming(product.id)}>Fjern</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProductForm({ initial, onDone }: { initial: Draft; onDone: () => void }) {
  const { products } = useShop();
  const categories = [...new Set([...CATEGORIES, ...products.map((p) => p.category)])];
  const [draft, setDraft] = useState(initial);
  const [sizes, setSizes] = useState(initial.sizes.join(", "));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft({ ...draft, [key]: value });

  function toggleColour(swatch: Swatch) {
    const has = draft.colours.includes(swatch);
    // Keep at least one colour, so the product always has an image.
    if (has && draft.colours.length === 1) return;
    set("colours", has ? draft.colours.filter((c) => c !== swatch) : [...draft.colours, swatch]);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    saveProduct({
      ...draft,
      name: draft.name.trim(),
      category: draft.category.trim() || "Anna",
      badge: draft.badge?.trim() || undefined,
      sizes: sizes.split(",").map((s) => s.trim()).filter(Boolean),
    });
    onDone();
  }

  return (
    <form className="product-form" onSubmit={submit}>
      <ProductArt art={draft.art} swatch={draft.colours[0] ?? "svart"} className="product-form-art" />
      <div className="product-form-fields">
        <h2>{draft.id ? `Rediger ${initial.name}` : "Nytt produkt"}</h2>
        <label className="span-2">Namn<input value={draft.name} onChange={(e) => set("name", e.target.value)} required /></label>
        <label>
          Kategori
          <input list="categories" value={draft.category} onChange={(e) => set("category", e.target.value)} required placeholder="Vel eller skriv ein ny" />
          <datalist id="categories">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </label>
        <label>Pris (kr)<input type="number" min={0} step={1} value={draft.price} onChange={(e) => set("price", Number(e.target.value))} required /></label>
        <label>Lager<input type="number" min={0} step={1} value={draft.stock} onChange={(e) => set("stock", Number(e.target.value))} required /></label>
        <label className="span-2">Skildring<textarea rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} /></label>
        <label>
          Bilete
          <select value={draft.art} onChange={(e) => set("art", e.target.value as Draft["art"])}>
            {ART_KINDS.map((a) => <option key={a} value={a}>{ART_LABELS[a]}</option>)}
          </select>
        </label>
        <label>Merke<input value={draft.badge ?? ""} onChange={(e) => set("badge", e.target.value)} placeholder="Til dømes Nyheit" /></label>
        <label className="span-2">
          Storleikar, skilde med komma
          <input value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="Tomt for éin storleik" />
        </label>
        <fieldset className="span-2 swatches">
          <legend>Fargar (den første er hovudbiletet)</legend>
          {(Object.keys(SWATCHES) as Swatch[]).map((s) => (
            <button
              type="button"
              key={s}
              className={`swatch ${draft.colours.includes(s) ? "selected" : ""}`}
              style={{ background: SWATCHES[s].color }}
              onClick={() => toggleColour(s)}
              aria-label={SWATCHES[s].name}
              title={SWATCHES[s].name}
              aria-pressed={draft.colours.includes(s)}
            />
          ))}
        </fieldset>
        <div className="span-2 form-actions">
          <button className="button">{draft.id ? "Lagre endringar" : "Legg til produkt"}</button>
          <button type="button" className="button ghost" onClick={onDone}>Avbryt</button>
        </div>
      </div>
    </form>
  );
}
