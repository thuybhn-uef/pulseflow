/** OttiSip brand tokens (Step 1 rebrand). Storage keys / cookies keep their pre-rebrand names on purpose. */
export const BRAND = {
  name: "OttiSip",
  teal: "#14B8A6",
  tealInk: "#0E8A9D",
  deep: "#0B5563",
  foam: "#E6FBF8",
  otter: "#9A6B47",
  muzzle: "#F3E3CF",
  ink: "#2B1A10",
  amber: "#F59E0B",
} as const;

export const TAGLINE = { vi: "Uống nước cùng Otti", en: "Sip with Otti, your water buddy" } as const;

/** Logo artwork in a 64×64 box, shared by <OttiSipLogo>, app/icon.svg and app/apple-icon.tsx. */
export function logoSvg({ size, tile }: { size: number; tile: boolean }): string {
  const tiny = size <= 20;
  const full = size >= 64;
  const id = `os${size}${tile ? "t" : ""}`;
  const art = [
    `<path d="M32 4C32 4 12 27 12 40A20 20 0 0 0 52 40C52 27 32 4 32 4Z" fill="url(#${id}d)"/>`,
    `<path d="M12.6 31.5q4.9-3 9.8 0t9.8 0 9.8 0 9.8 0L52 40A20 20 0 0 1 12 40Z" fill="#0E8A9D" opacity=".35"/>`,
    tiny ? "" : `<path d="M22 21c2-4 5-8 7-10.5-1 4-3.5 8.5-4.6 12.5-.8 2.6-3.6 1-2.4-2Z" fill="#fff" opacity=".55"/>`,
    `<circle cx="21" cy="33" r="3.6" fill="${BRAND.otter}"/><circle cx="43" cy="33" r="3.6" fill="${BRAND.otter}"/>`,
    `<circle cx="32" cy="43" r="12.5" fill="${BRAND.otter}"/>`,
    `<ellipse cx="32" cy="47.2" rx="8" ry="5.6" fill="${BRAND.muzzle}"/>`,
    `<path d="M29.6 44.4h4.8q.4 0 .1.4L32.4 47q-.4.4-.8 0l-2.1-2.2q-.3-.4.1-.4Z" fill="${BRAND.ink}"/>`,
    `<circle cx="27" cy="40" r="1.9" fill="${BRAND.ink}"/><circle cx="37" cy="40" r="1.9" fill="${BRAND.ink}"/>`,
    tiny ? "" : `<circle cx="27.6" cy="39.4" r=".7" fill="#fff"/><circle cx="37.6" cy="39.4" r=".7" fill="#fff"/>`,
    tiny ? "" : `<path d="M29.4 48.6q1.3 1.4 2.6 0 1.3 1.4 2.6 0" stroke="${BRAND.ink}" stroke-width="1" fill="none" stroke-linecap="round"/>`,
    tiny ? "" : `<ellipse cx="22.6" cy="46" rx="2.4" ry="1.4" fill="#F9A8B8" opacity=".75"/><ellipse cx="41.4" cy="46" rx="2.4" ry="1.4" fill="#F9A8B8" opacity=".75"/>`,
    tiny ? "" : `<path d="M50 6.5l1.2 4.3 4.3 1.2-4.3 1.2L50 17.5l-1.2-4.3-4.3-1.2 4.3-1.2Z" fill="#FDE68A"/>`,
    full ? `<path d="M56 19.5l.6 2 2 .6-2 .6-.6 2-.6-2-2-.6 2-.6Z" fill="#FDE68A"/>` : "",
  ].join("");
  const defs =
    `<defs><linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B8F1E9"/><stop offset=".45" stop-color="#7DE3D6"/><stop offset="1" stop-color="${BRAND.teal}"/></linearGradient>` +
    (tile ? `<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BRAND.deep}"/><stop offset="1" stop-color="${BRAND.teal}"/></linearGradient>` : "") +
    `</defs>`;
  // On a tile the droplet is scaled to ~78% and centred (iOS applies its own squircle mask); favicons fill the tile.
  const body = tile
    ? `<rect width="64" height="64" ${full ? "" : 'rx="14"'} fill="url(#${id}b)"/><g transform="${tiny ? "translate(-2 1) scale(1.06)" : "translate(7 6.5) scale(.78)"}">${art}</g>`
    : art;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${defs}${body}</svg>`;
}
