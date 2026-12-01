import type { ReactNode } from "react";
import type { Limits } from "~/lib/api-schema";

export function Section({
  id,
  level = 2,
  title,
  description,
  note,
  aside,
  children,
}: {
  id?: string;
  level?: 2 | 3;
  title: string;
  description?: string;
  note?: ReactNode;
  // Next to the title, e.g. a switch
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  // Top-level sections are set apart by a line, the first one needs none.
  const divider =
    level === 2 ? "border-t border-base-300 pt-8 first:border-t-0 first:pt-0" : "";
  return (
    <section id={id} className={`flex scroll-mt-6 flex-col gap-3 ${divider}`}>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading
            className={level === 2 ? "text-lg font-semibold" : "font-medium"}
          >
            {title}
          </Heading>
          {aside}
        </div>
        {description && (
          <p className="text-sm text-base-content/60">{description}</p>
        )}
        {note && <p className="text-sm text-base-content/60">{note}</p>}
      </div>
      {children}
    </section>
  );
}

// Below a field: settings the server only reads on startup.
export function RestartNote({
  pending,
  children,
}: {
  pending: boolean;
  children?: ReactNode;
}) {
  return (
    <p className="label flex-wrap whitespace-normal">
      Wirkt erst nach einem Neustart des Servers.
      {children}
      {pending && (
        <span className="badge badge-sm badge-soft badge-warning">
          Geändert, Neustart ausstehend
        </span>
      )}
    </p>
  );
}

export function rangeText({ min, max, exclusiveMin }: Limits, unit?: string) {
  const suffix = unit ? ` ${unit}` : "";
  if (min === undefined) return max === undefined ? "" : `bis ${max}${suffix}`;
  if (max === undefined) return `${exclusiveMin ? "über" : "ab"} ${min}${suffix}`;
  return exclusiveMin
    ? `über ${min} bis ${max}${suffix}`
    : `${min} bis ${max}${suffix}`;
}

export function NumberField({
  label,
  unit,
  limits,
  value,
  onChange,
  hint,
}: {
  label: string;
  unit?: string;
  limits: Limits;
  value: string;
  onChange: (value: string) => void;
  // Replaces the range below the field
  hint?: ReactNode;
}) {
  return (
    <fieldset className="fieldset">
      <legend className="fieldset-legend">{label}</legend>
      <label className="input w-full">
        <input
          type="number"
          required
          step={limits.step}
          min={limits.min}
          max={limits.max}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {unit && <span className="label">{unit}</span>}
      </label>
      {hint ?? <p className="label">{rangeText(limits, unit)}</p>}
    </fieldset>
  );
}

export function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="btn btn-ghost btn-sm btn-square ml-auto"
      onClick={onClick}
    >
      ✕
    </button>
  );
}
