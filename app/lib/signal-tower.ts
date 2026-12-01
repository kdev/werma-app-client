// Types are generated via `pnpm gen:api`.
// The available colors and modes themselves come from an OPTIONS /signal-tower request at runtime.
import type { components } from "./api";

type Schemas = components["schemas"];
export type Color = Schemas["Color"];
export type Mode = Schemas["Mode"];
export type SignalTowerState = Schemas["SignalTowerState"];
export type Changes = Schemas["Changes"];
export type SignalTowerOptions = Schemas["SignalTowerOptions"];
export type GatusStatus = Schemas["GatusStatus"];

// A new color or mode on the server is a type error here after `pnpm gen:api`.
export const COLOR_LABELS: Record<Color, string> = {
  red: "Rot",
  yellow: "Gelb",
  green: "Grün",
};

export const MODE_LABELS: Record<Mode, string> = {
  off: "Aus",
  on: "An",
  blink: "Blinken",
  "blink-alternate": "Wechselnd",
};

export type ErrorResponse = Schemas["ErrorResponse"];

// Runtime checks against the colors and modes the server reported via OPTIONS.
export function isMode(
  value: unknown,
  modes: readonly Mode[],
): value is Mode {
  return modes.some((mode) => mode === value);
}

export function isState(
  value: unknown,
  { colors, modes }: SignalTowerOptions,
): value is SignalTowerState {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return colors.every((color) => isMode(record[color], modes));
}
