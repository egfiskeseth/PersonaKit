import { useId } from "react";
import { SWATCHES, type ArtKind, type Swatch } from "./data";

/**
 * Studio-style product renders: one backdrop, one light, one floor shadow for every product,
 * with Kraftlauget's real gear mark and logo (public/brand) placed where the branding sits.
 * Vector, so the shop needs no photos or network and every colour variant is exact.
 */
export const MARK = "/brand/kraftlauget-mark.webp";
export const LOGO = "/brand/kraftlauget-logo.webp";

interface Paint {
  c: string;
  /** Seams, ribs and stitching. */
  line: string;
  /** Lighting overlay, drawn on top of the main shapes. */
  light: string;
}

function Lit({ d, p }: { d: string; p: Paint }) {
  return (
    <>
      <path d={d} fill={p.c} />
      <path d={d} fill={p.light} />
    </>
  );
}

const Mark = ({ x, y, size, opacity = 1 }: { x: number; y: number; size: number; opacity?: number }) => (
  <image href={MARK} x={x} y={y} width={size} height={size} opacity={opacity} />
);

const seam = (p: Paint, width = 3) => ({ fill: "none", stroke: p.line, strokeWidth: width, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });
const darker = { fill: "#000", opacity: 0.14 };

function Drawing({ kind, p }: { kind: ArtKind; p: Paint }) {
  switch (kind) {
    case "hoodie":
      return (
        <>
          <Lit p={p} d="M140 92C120 98 96 104 84 116L44 300C42 312 50 318 62 318H86L108 176L112 330C112 338 118 344 126 344H274C282 344 288 338 288 330L292 176L314 318H338C350 318 358 312 356 300L316 116C304 104 280 98 260 92Z" />
          <Lit p={p} d="M140 96c0-40 26-60 60-60s60 20 60 60c-12 20-34 30-60 30s-48-10-60-30Z" />
          <path d="M160 92c2-26 18-38 40-38s38 12 40 38c-10 12-24 18-40 18s-30-6-40-18Z" {...darker} opacity={0.3} />
          <path d="M148 262h104l14 56H134Z" {...darker} opacity={0.08} />
          <path d="M148 262h104l14 56H134Z" {...seam(p, 2.5)} />
          <path d="M112 322h176M48 296l38 4M352 296l-38 4" {...seam(p)} />
          <path d="M186 112l-2 58M214 112l2 58" stroke={p.c === SWATCHES.svart.color ? "#d9d4c8" : "#1e1e1e"} strokeWidth="3.5" strokeLinecap="round" />
          <Mark x={222} y={146} size={30} />
        </>
      );
    case "tee":
      return (
        <>
          <Lit p={p} d="M146 70 96 88 56 150l44 26 18-22v180c0 6 4 10 10 10h144c6 0 10-4 10-10V154l18 22 44-26-40-62-50-18c-8 22-28 34-54 34s-46-12-54-34Z" />
          <path d="M146 70c8 22 28 34 54 34s46-12 54-34" {...seam(p, 6)} />
          <path d="M62 142l42 26M338 142l-42 26M118 334h164" {...seam(p)} />
          <Mark x={222} y={134} size={28} />
        </>
      );
    case "oversized":
      return (
        <>
          <Lit p={p} d="M130 74 76 96 40 196l56 16 16-42 2 166c0 6 4 10 10 10h152c6 0 10-4 10-10l2-166 16 42 56-16-36-100-54-22c-8 20-36 32-70 32s-62-12-70-32Z" />
          <path d="M130 74c8 20 36 32 70 32s62-12 70-32" {...seam(p, 6)} />
          <path d="M112 170l14-74M288 170l-14-74M44 186l54 16M356 186l-54 16" {...seam(p)} />
          <Mark x={186} y={128} size={28} />
        </>
      );
    case "crewneck":
      return (
        <>
          <Lit p={p} d="M146 76C124 82 100 90 88 102L46 296C44 308 52 314 64 314H88L108 168L110 316H290L292 168L312 314H336C348 314 356 308 354 296L312 102C300 90 276 82 254 76C244 96 224 106 200 106S156 96 146 76Z" />
          <rect x="110" y="310" width="180" height="32" rx="6" fill={p.c} />
          <rect x="110" y="310" width="180" height="32" rx="6" {...darker} opacity={0.12} />
          <path d="M140 316v20M170 316v20M200 316v20M230 316v20M260 316v20" {...seam(p, 2)} />
          <path d="M146 76c10 22 30 32 54 32s44-10 54-32" {...seam(p, 10)} stroke={p.c} />
          <path d="M146 76c10 22 30 32 54 32s44-10 54-32" {...seam(p, 2)} />
          <path d="M50 292l38 4M350 292l-38 4" {...seam(p)} />
          <Mark x={185} y={140} size={30} opacity={0.92} />
        </>
      );
    case "jacket":
      return (
        <>
          <Lit p={p} d="M146 78C124 84 100 92 88 104L46 296C44 308 52 314 64 314H88L108 168L112 330C112 338 118 344 126 344H274C282 344 288 338 288 330L292 168L312 314H336C348 314 356 308 354 296L312 104C300 92 276 84 254 78Z" />
          <Lit p={p} d="M158 56h84l10 36-52 18-52-18Z" />
          <path d="M200 108v236" stroke={p.line} strokeWidth="4" />
          <path d="M200 92v16" stroke={p.line} strokeWidth="4" />
          <path d="M54 262l36 6M346 262l-36 6M126 300h46M228 300h46" stroke="#f8f5ec" strokeOpacity=".75" strokeWidth="5" strokeLinecap="round" />
          <path d="M130 200l40-4M270 200l-40-4" {...seam(p)} />
          <Mark x={222} y={132} size={28} />
        </>
      );
    case "cap":
      // Side-on, peak to the left: the shape people read as a cap at a glance.
      return (
        <>
          <Lit p={p} d="M128 236C128 156 176 112 240 112C302 112 338 158 338 236Z" />
          <path d="M240 112C220 150 214 194 216 236M240 112C270 150 284 194 288 236" {...seam(p, 2.5)} />
          <circle cx="240" cy="113" r="7" fill={p.c} />
          <circle cx="240" cy="113" r="7" fill={p.line} />
          <path d="M150 228C112 226 74 232 46 246C42 254 50 260 64 260C102 258 138 252 168 244Z" fill={p.c} />
          <path d="M150 228C112 226 74 232 46 246C42 254 50 260 64 260C102 258 138 252 168 244Z" {...darker} opacity={0.2} />
          <path d="M128 236H338" {...seam(p, 3)} />
          <path d="M318 200c10 6 14 18 14 30" {...seam(p, 2.5)} />
          <Mark x={150} y={160} size={46} />
        </>
      );
    case "beanie":
      return (
        <>
          <Lit p={p} d="M100 250c0-100 46-154 100-154s100 54 100 154Z" />
          <path d="M130 238v-80M150 238V130M170 238V112M190 238V102M210 238V102M230 238V112M250 238V130M270 238v-80" {...seam(p, 4)} />
          <rect x="90" y="236" width="220" height="74" rx="16" fill={p.c} />
          <rect x="90" y="236" width="220" height="74" rx="16" fill={p.light} />
          <rect x="90" y="236" width="220" height="74" rx="16" {...darker} opacity={0.08} />
          <path d="M112 246v54M136 246v54M160 246v54M240 246v54M264 246v54M288 246v54" {...seam(p, 4)} />
          <rect x="174" y="250" width="52" height="46" rx="4" fill="#1e1e1e" />
          <Mark x={182} y={255} size={36} />
        </>
      );
    case "tote":
      return (
        <>
          <path d="M156 140c0-70 20-88 44-88s44 18 44 88" fill="none" stroke={p.c} strokeWidth="13" />
          <path d="M156 140c0-70 20-88 44-88s44 18 44 88" fill="none" stroke={p.line} strokeWidth="13" />
          <Lit p={p} d="M96 132h208l12 218H84Z" />
          <path d="M96 132h208l1 18H95Z" {...darker} opacity={0.1} />
          <image href={LOGO} x="124" y="226" width="152" height="31" />
        </>
      );
    case "socks": {
      const sock = "M150 60h60v170c0 20 10 32 30 42l40 20c20 10 24 38 8 50-12 10-30 8-48 0l-64-30c-18-8-26-22-26-42Z";
      return (
        <>
          <g transform="translate(58 -14)">
            <path d={sock} fill="#1e1e1e" />
            <path d="M150 60h60v28h-60Z" fill="#000" opacity=".2" />
          </g>
          <Lit p={p} d={sock} />
          <path d="M150 60h60v28h-60Z" {...darker} opacity={0.1} />
          <path d="M160 64v20M170 64v20M180 64v20M190 64v20M200 64v20" {...seam(p, 2.5)} />
          <path d="M240 272l40 20c20 10 24 38 8 50-12 10-30 8-48 0l-18-8c8-26 6-46 18-62Z" {...darker} opacity={0.14} />
          <Mark x={164} y={112} size={30} />
        </>
      );
    }
    case "sleeve":
      return (
        <>
          <Lit p={p} d="M84 110h232c8 0 14 6 14 14v162c0 8-6 14-14 14H84c-8 0-14-6-14-14V124c0-8 6-14 14-14Z" />
          <path d="M84 110h232c8 0 14 6 14 14v48H70v-48c0-8 6-14 14-14Z" {...darker} opacity={0.12} />
          <path d="M80 184h240M80 290h240" {...seam(p, 2)} strokeDasharray="6 6" />
          <rect x="186" y="160" width="28" height="24" rx="6" fill="#1e1e1e" opacity=".85" />
          <Mark x={180} y={214} size={40} opacity={0.9} />
        </>
      );
    case "mug":
      return (
        <>
          <path d="M268 158c52 0 52 104 0 106" fill="none" stroke={p.c} strokeWidth="20" />
          <path d="M268 158c52 0 52 104 0 106" fill="none" stroke="#000" strokeOpacity=".12" strokeWidth="20" />
          <Lit p={p} d="M120 122h150v160c0 10-8 18-18 18H138c-10 0-18-8-18-18Z" />
          <ellipse cx="195" cy="122" rx="75" ry="13" fill={p.c} />
          <ellipse cx="195" cy="123" rx="66" ry="9" fill="#000" opacity=".35" />
          <Mark x={170} y={184} size={50} />
        </>
      );
    case "bottle":
      return (
        <>
          <rect x="176" y="40" width="48" height="36" rx="9" fill="#1e1e1e" />
          <path d="M224 52c18 0 18 18 0 18" fill="none" stroke="#1e1e1e" strokeWidth="6" />
          <Lit p={p} d="M160 120c0-20 12-28 24-30V74h32v16c12 2 24 10 24 30v210c0 14-10 22-24 22h-32c-14 0-24-8-24-22Z" />
          <rect x="172" y="126" width="9" height="206" rx="4.5" fill="#fff" opacity=".28" />
          <Mark x={180} y={204} size={40} />
        </>
      );
    case "tumbler":
      return (
        <>
          <Lit p={p} d="M148 112h104l-12 226c0 8-6 14-14 14h-52c-8 0-14-6-14-14Z" />
          <path d="M140 92h120l-4 26H144Z" fill={p.c === SWATCHES.svart.color ? "#3b3b3a" : "#1e1e1e"} />
          <rect x="182" y="96" width="36" height="6" rx="3" fill="#000" opacity=".5" />
          <rect x="160" y="124" width="8" height="200" rx="4" fill="#fff" opacity=".22" />
          <Mark x={180} y={200} size={40} />
        </>
      );
    case "notebook":
      return (
        <>
          <rect x="114" y="74" width="190" height="260" rx="8" fill="#f4efe3" />
          <path d="M114 326h188" stroke="#000" strokeOpacity=".12" strokeWidth="2" />
          <Lit p={p} d="M118 68h178c6 0 10 4 10 10v244c0 6-4 10-10 10H118c-6 0-10-4-10-10V78c0-6 4-10 10-10Z" />
          <rect x="108" y="68" width="18" height="264" rx="6" {...darker} opacity={0.14} />
          <rect x="268" y="68" width="8" height="264" fill={p.c === SWATCHES.svart.color ? "#3b3b3a" : "#1e1e1e"} />
          <Mark x={177} y={168} size={52} opacity={0.92} />
        </>
      );
  }
}

export function ProductArt({ art, swatch, className }: { art: ArtKind; swatch: Swatch; className?: string }) {
  const id = useId().replace(/:/g, "");
  const { color, ink } = SWATCHES[swatch] ?? SWATCHES.svart;
  const dark = ink !== "#1e1e1e";
  const paint: Paint = {
    c: color,
    line: dark ? "rgb(255 255 255 / 0.14)" : "rgb(0 0 0 / 0.16)",
    light: `url(#${id})`,
  };
  return (
    <div className={`art ${className ?? ""}`}>
      <svg viewBox="0 0 400 400" role="img" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.12 : 0.28} />
            <stop offset=".55" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity={dark ? 0.22 : 0.12} />
          </linearGradient>
        </defs>
        <ellipse cx="200" cy="362" rx="128" ry="11" fill="#000" opacity=".09" />
        <Drawing kind={art} p={paint} />
      </svg>
    </div>
  );
}
