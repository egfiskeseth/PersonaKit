import { useState } from "react";
import { Hint } from "../components";
import { SWATCHES, formatPrice, type Swatch } from "../data";
import { usePersona } from "../persona";
import { DiscountBadge, Price } from "../pricing";
import { ProductArt } from "../ProductArt";
import { Link } from "../router";
import { addToCart, useShop } from "../store";

export function ProductPage({ id }: { id: number }) {
  const { persona, can } = usePersona();
  const { products, settings } = useShop();
  const product = products.find((p) => p.id === id);
  const [swatch, setSwatch] = useState<Swatch | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [missingSize, setMissingSize] = useState(false);

  if (!product) {
    return (
      <div className="empty-page">
        <h1>Dette produktet finst ikkje lenger</h1>
        <p>Det kan vere fjerna frå butikken.</p>
        <Link to="/" className="button">Tilbake til butikken</Link>
      </div>
    );
  }

  const colour = swatch && product.colours.includes(swatch) ? swatch : (product.colours[0] ?? "svart");
  const needsSize = product.sizes.length > 0;

  function add() {
    if (needsSize && !size) {
      setMissingSize(true);
      return;
    }
    addToCart(persona.id, product!.id, { swatch: colour, size: size ?? "" });
    setAdded(true);
  }

  return (
    <div className="product">
      <Link to="/" className="back">← Alle produkt</Link>
      <div className="product-layout">
        <ProductArt art={product.art} swatch={colour} className="product-art" />
        <div className="product-info">
          <span className="eyebrow">{product.category}{product.badge ? ` · ${product.badge}` : ""}</span>
          <h1>{product.name}</h1>
          <div className="product-price-row">
            <Price amount={product.price} className="product-price" />
            <DiscountBadge />
          </div>
          <span className={`stock ${product.stock === 0 ? "stock-out" : product.stock <= 5 ? "stock-low" : ""}`}>
            {product.stock === 0 ? "Utseld" : product.stock <= 5 ? `Berre ${product.stock} att på lager` : "På lager"}
          </span>
          <p className="product-description">{product.description}</p>

          {product.colours.length > 0 && (
            <div className="option">
              <span className="option-label">Farge: <strong>{SWATCHES[colour]?.name}</strong></span>
              <div className="option-swatches">
                {product.colours.map((c) => (
                  <button
                    key={c}
                    className={`swatch ${c === colour ? "selected" : ""}`}
                    style={{ background: SWATCHES[c]?.color }}
                    onClick={() => {
                      setSwatch(c);
                      setAdded(false);
                    }}
                    aria-label={SWATCHES[c]?.name}
                    aria-pressed={c === colour}
                  />
                ))}
              </div>
            </div>
          )}

          {needsSize && (
            <div className="option">
              <span className="option-label">
                Storleik{size ? <>: <strong>{size}</strong></> : ""}
                {missingSize && !size && <span className="option-error"> · Vel ein storleik først</span>}
              </span>
              <div className="sizes">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    className={`size ${s === size ? "selected" : ""}`}
                    onClick={() => {
                      setSize(s);
                      setAdded(false);
                    }}
                    aria-pressed={s === size}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <Hint>Usikker på storleiken? Byte er gratis innan 30 dagar.</Hint>
            </div>
          )}

          {can.addToCart && product.stock === 0 ? (
            <p className="staff-note">Utseld for no. Kom tilbake seinare.</p>
          ) : can.addToCart ? (
            <div className="product-actions">
              <button className="button large" onClick={add}>Legg i handlekorga</button>
              {added && (
                <span className="added-note">
                  Lagt til. <Link to="/cart">Til handlekorga →</Link>
                </span>
              )}
            </div>
          ) : (
            <p className="staff-note">Du kan ikkje bestille med denne kontoen.</p>
          )}
          {can.manageProducts && (
            <Link to={`/admin?edit=${product.id}`} className="button secondary">Rediger produktet</Link>
          )}

          <ul className="details">
            {product.details.map((d) => <li key={d}>{d}</li>)}
          </ul>
          <ul className="perks">
            <li>Fri frakt over {formatPrice(settings.freeShippingFrom)}</li>
            <li>Sendt innan 1–2 arbeidsdagar</li>
            <li>30 dagars opent kjøp</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
