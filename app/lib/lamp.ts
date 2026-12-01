import type { Color, Mode } from "./signal-tower";

const LAMP_COLORS: Record<Color, string> = {
  red: "bg-red-500",
  yellow: "bg-amber-400",
  green: "bg-green-500",
};

// Classes for one lamp; "blink" and "blink-alternate" use the blink clock from app.css.
export function lampClass(color: Color, mode: Mode) {
  if (mode === "off") return "bg-white/10";
  const base = LAMP_COLORS[color];
  if (mode === "blink") return `${base} blink`;
  if (mode === "blink-alternate") return `${base} blink-alternate`;
  return base;
}
