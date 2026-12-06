const BASE = import.meta.env.BASE_URL;

/** Monochrome game-icons.net SVG, coloured with CSS `color`. */
export function Icon({ name, size = 20, color, title }: { name: string; size?: number; color?: string; title?: string }) {
  const url = `url(${BASE}assets/icons/${name}.svg)`;
  return (
    <span
      className="icon"
      title={title}
      style={{ width: size, height: size, color, WebkitMaskImage: url, maskImage: url }}
    />
  );
}
