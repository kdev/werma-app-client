// Picking and previewing a lamp state, for Gatus rules and webhook events.
import { modeOf, type LampState } from "~/lib/config-editor";
import { lampClass } from "~/lib/lamp";
import {
  COLOR_LABELS,
  MODE_LABELS,
  type Color,
  type Mode,
} from "~/lib/signal-tower";

export function LampSelects({
  name,
  state,
  colors,
  modes,
  className = "",
  onChange,
}: {
  name: string;
  state: LampState;
  colors: Color[];
  modes: Mode[];
  className?: string;
  onChange: (color: Color, mode: Mode) => void;
}) {
  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`}>
      {colors.map((color) => (
        <label key={color} className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-base-content/60">
            {COLOR_LABELS[color]}
          </span>
          <select
            aria-label={`${name}: ${COLOR_LABELS[color]}`}
            className="select select-sm w-full"
            value={modeOf(state, color)}
            onChange={(event) => onChange(color, event.target.value as Mode)}
          >
            {modes.map((mode) => (
              <option key={mode} value={mode}>
                {MODE_LABELS[mode]}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

// Preview of the lamps, blinking like the big tower.
export function MiniTower({ state, colors }: { state: LampState; colors: Color[] }) {
  return (
    <div
      aria-hidden
      className="flex shrink-0 flex-col gap-1 rounded-full bg-neutral p-1.5"
    >
      {colors.map((color) => (
        <span
          key={color}
          className={`size-3 rounded-full ${lampClass(color, modeOf(state, color))}`}
        />
      ))}
    </div>
  );
}
