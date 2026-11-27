import { useId } from "react";

// ----------------------------------------------------------------------------- logo
// The Ugnay mark: two hands in the blue and red of the Philippine flag curve up from one point and
// reach toward each other, holding the flag's golden eight-rayed sun. It reads first as a heart (care),
// then as two people sharing the sun ("ugnay" means connection). Generator: scripts/brand/build_logo.py.

export const BRAND = { blue: "#1D4E89", red: "#C8372D", gold: "#F2B33D", ink: "#1F2430", cream: "#FBF7F0" };

const LEFT = "M50 88 C29 73 10 57 10 36 C10 21.5 20.5 12 33 12 C38.5 12 42 14.2 44.2 17.6";
const RIGHT = "M50 88 C71 73 90 57 90 36 C90 21.5 79.5 12 67 12 C61.5 12 58 14.2 55.8 17.6";

function rays(cx: number, cy: number, r1: number, r2: number, halfWidthDeg: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const w = (halfWidthDeg * Math.PI) / 180;
    const p = (r: number, ang: number) => `${(cx + r * Math.cos(ang)).toFixed(2)} ${(cy + r * Math.sin(ang)).toFixed(2)}`;
    out.push(`M${p(r1, a - w)} L${p(r2, a)} L${p(r1, a + w)} Z`);
  }
  return out;
}

const SUN_BIG = { core: 9.2, rays: rays(50, 47, 13, 22.5, 12.5) };
const SUN_SMALL = { core: 11, rays: rays(50, 47, 14.5, 22, 17) };

interface MarkProps {
  size?: number;
  /** "color" on light backgrounds, "white" on the brand blue, "mono" for one-ink use. */
  tone?: "color" | "white" | "mono";
  /** Thicker strokes and a simpler sun for sizes under about 32 px. */
  small?: boolean;
  /** Slowly turn the sun (decorative; stops when the visitor prefers reduced motion). */
  spin?: boolean;
  className?: string;
  title?: string;
}

export function LogoMark({ size = 40, tone = "color", small, spin, className, title }: MarkProps) {
  const id = useId().replace(/:/g, "");
  const blue = tone === "color" ? BRAND.blue : tone === "white" ? "#fff" : "currentColor";
  const red = tone === "color" ? BRAND.red : tone === "white" ? "#fff" : "currentColor";
  const gold = tone === "mono" ? "currentColor" : BRAND.gold;
  const sun = small ? SUN_SMALL : SUN_BIG;
  const sw = small ? 13 : 10.5;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="-4 -4 108 108"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <defs>
        <clipPath id={`${id}l`}>
          <rect x="-20" y="-20" width="70" height="140" />
        </clipPath>
        <clipPath id={`${id}r`}>
          <rect x="50" y="-20" width="70" height="140" />
        </clipPath>
      </defs>
      <path d={LEFT} fill="none" stroke={blue} strokeWidth={sw} strokeLinecap="round" clipPath={`url(#${id}l)`} />
      <path d={RIGHT} fill="none" stroke={red} strokeWidth={sw} strokeLinecap="round" clipPath={`url(#${id}r)`} />
      <g className={spin ? "sun-spin" : undefined} style={{ transformOrigin: "50px 47px" }}>
        <circle cx="50" cy="47" r={sun.core} fill={gold} />
        {sun.rays.map((d) => (
          <path key={d} d={d} fill={gold} stroke={gold} strokeWidth="2.2" strokeLinejoin="round" />
        ))}
      </g>
    </svg>
  );
}

// ----------------------------------------------------------------------------- flags
// Small, simplified flags for the site language switch and the Resources page. Drawn inline because
// Windows does not render flag emoji.

function star(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.42;
    const a = ((-90 + i * 36) * Math.PI) / 180;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

const PH_RAYS = rays(58, 100, 19, 38, 11);

export function FlagPH({ width = 24, className }: { width?: number; className?: string }) {
  return (
    <svg className={`flag ${className ?? ""}`} width={width} height={(width * 2) / 3} viewBox="0 0 300 200" aria-hidden="true" focusable="false">
      <rect width="300" height="100" fill="#0038A8" />
      <rect y="100" width="300" height="100" fill="#CE1126" />
      <path d="M0 0 L173 100 L0 200 Z" fill="#fff" />
      <circle cx="58" cy="100" r="16" fill="#FCD116" />
      {PH_RAYS.map((d) => (
        <path key={d} d={d} fill="#FCD116" />
      ))}
      <polygon points={star(16, 22, 11)} fill="#FCD116" />
      <polygon points={star(16, 178, 11)} fill="#FCD116" />
      <polygon points={star(146, 100, 11)} fill="#FCD116" />
    </svg>
  );
}

export function FlagUS({ width = 24, className }: { width?: number; className?: string }) {
  const stripe = 200 / 13;
  const stars: [number, number][] = [];
  for (let row = 0; row < 9; row++) {
    const n = row % 2 === 0 ? 6 : 5;
    for (let c = 0; c < n; c++) stars.push([10 + (row % 2 ? 10 : 0) + c * 20, 8 + row * 11.4]);
  }
  return (
    <svg className={`flag ${className ?? ""}`} width={width} height={(width * 2) / 3} viewBox="0 0 300 200" aria-hidden="true" focusable="false">
      <rect width="300" height="200" fill="#fff" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} y={i * 2 * stripe} width="300" height={stripe} fill="#B22234" />
      ))}
      <rect width="120" height={stripe * 7} fill="#3C3B6E" />
      {stars.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" fill="#fff" />
      ))}
    </svg>
  );
}
