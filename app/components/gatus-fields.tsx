import {
  canKeepStored,
  emptyHeader,
  emptyInstance,
  LIMITS,
  newKey,
  type GatusDraft,
  type HeaderDraft,
  type InstanceDraft,
} from "~/lib/config-editor";
import type { Color, Mode } from "~/lib/signal-tower";
import { NumberField, RemoveButton, Section } from "./form-parts";
import { LampSelects, MiniTower } from "./lamp-fields";

// Mistakes the browser's own validation does not catch.
export function gatusProblems(draft: GatusDraft): string[] {
  const found: string[] = [];
  const percents = draft.thresholds.map(({ minPercent }) => Number(minPercent));
  if (new Set(percents).size !== percents.length) {
    found.push("Zwei Schwellen haben denselben Prozentwert.");
  }
  const names = draft.instances.map(({ name }) => name.trim());
  if (new Set(names).size !== names.length) {
    found.push("Zwei Instanzen haben denselben Namen.");
  }
  for (const instance of draft.instances) {
    const headers = instance.headers.map(({ name }) =>
      name.trim().toLowerCase(),
    );
    if (new Set(headers).size !== headers.length) {
      found.push(`${instance.name || "Eine Instanz"}: ein Header ist doppelt.`);
    }
  }
  return found;
}

// Highest first, as the server expects them; the 0 % fallback stays last.
export const sortThresholds = (draft: GatusDraft): GatusDraft => ({
  ...draft,
  thresholds: [...draft.thresholds].sort(
    (a, b) => Number(b.minPercent) - Number(a.minPercent),
  ),
});

// The "statusPages.gatus" part of the settings form.
export function GatusFields({
  draft,
  colors,
  modes,
  onChange: edit,
}: {
  draft: GatusDraft;
  colors: Color[];
  modes: Mode[];
  // Changes a copy of the draft.
  onChange: (change: (next: GatusDraft) => void) => void;
}) {
  const editInstance = (
    key: number,
    change: (instance: InstanceDraft) => void,
  ) => edit((next) => change(next.instances.find((i) => i.key === key)!));
  const lastThreshold = draft.thresholds.length - 1;

  return (
    <div className="flex flex-col gap-8">
      <Section
        level={3}
        title="Prüfung"
        description="Wie oft die Statusseiten abgefragt werden."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField
            label="Prüfintervall"
            unit="s"
            limits={LIMITS.pollIntervalSeconds}
            value={draft.pollIntervalSeconds}
            onChange={(value) =>
              edit((d) => void (d.pollIntervalSeconds = value))
            }
          />
          <NumberField
            label="Timeout je Instanz"
            unit="s"
            limits={LIMITS.requestTimeoutSeconds}
            value={draft.requestTimeoutSeconds}
            onChange={(value) =>
              edit((d) => void (d.requestTimeoutSeconds = value))
            }
          />
          <NumberField
            label="Pause nach manueller Änderung"
            unit="min"
            limits={LIMITS.manualPauseMinutes}
            value={draft.manualPauseMinutes}
            onChange={(value) =>
              edit((d) => void (d.manualPauseMinutes = value))
            }
          />
        </div>
      </Section>

      <Section
        level={3}
        title="Instanzen"
        description="Gatus-Server, deren Endpunkte zusammen gezählt werden."
      >
        <div className="flex flex-col gap-4">
          {draft.instances.map((instance, index) => (
            <InstanceCard
              key={instance.key}
              instance={instance}
              number={index + 1}
              removable={draft.instances.length > 1}
              onChange={(change) => editInstance(instance.key, change)}
              onRemove={() =>
                edit((d) => {
                  d.instances = d.instances.filter(
                    (i) => i.key !== instance.key,
                  );
                })
              }
            />
          ))}
          {draft.instances.length < LIMITS.instances && (
            <button
              type="button"
              className="btn btn-sm w-fit"
              onClick={() =>
                edit((d) => void d.instances.push(emptyInstance()))
              }
            >
              Instanz hinzufügen
            </button>
          )}
        </div>
      </Section>

      <Section
        level={3}
        title="Schwellen"
        description="Die erste Schwelle, die der Anteil erreichbarer Dienste erreicht, bestimmt die Lampen."
      >
        <div className="flex flex-col gap-2">
          {draft.thresholds.map((threshold, index) => {
            const fallback = index === lastThreshold;
            return (
              <div key={threshold.key} className="card card-border">
                <div className="card-body flex-row flex-wrap items-center gap-3 p-3">
                  <MiniTower state={threshold.state} colors={colors} />
                  {fallback ? (
                    <span className="w-36 shrink-0 text-sm text-base-content/70">
                      sonst (ab 0 %)
                    </span>
                  ) : (
                    <span className="flex w-36 shrink-0 items-center gap-2 text-sm">
                      ab
                      <label className="input input-sm w-28">
                        <input
                          type="number"
                          required
                          min={LIMITS.minPercent.min}
                          max={LIMITS.minPercent.max}
                          step={LIMITS.minPercent.step}
                          aria-label={`Schwelle ${index + 1}: ab Prozent`}
                          value={threshold.minPercent}
                          onChange={(event) =>
                            edit(
                              (d) =>
                                void (d.thresholds[index].minPercent =
                                  event.target.value),
                            )
                          }
                        />
                        <span className="label">%</span>
                      </label>
                    </span>
                  )}
                  {/* Below on narrow screens, in the row on wider ones */}
                  <LampSelects
                    className="order-last basis-full sm:order-none sm:basis-0 sm:flex-1"
                    name={`Schwelle ${index + 1}`}
                    state={threshold.state}
                    colors={colors}
                    modes={modes}
                    onChange={(color, mode) =>
                      edit((d) => void (d.thresholds[index].state[color] = mode))
                    }
                  />
                  {fallback ? (
                    <span className="hidden size-8 sm:block" />
                  ) : (
                    <RemoveButton
                      label={`Schwelle ${index + 1} entfernen`}
                      onClick={() =>
                        edit((d) => {
                          d.thresholds = d.thresholds.filter(
                            (t) => t.key !== threshold.key,
                          );
                        })
                      }
                    />
                  )}
                </div>
              </div>
            );
          })}
          {draft.thresholds.length < LIMITS.thresholds && (
            <button
              type="button"
              className="btn btn-sm w-fit"
              onClick={() =>
                edit(
                  (d) =>
                    void d.thresholds.splice(lastThreshold, 0, {
                      key: newKey(),
                      minPercent: "",
                      state: { yellow: "on" },
                    }),
                )
              }
            >
              Schwelle hinzufügen
            </button>
          )}
        </div>
      </Section>

      <Section
        level={3}
        title="Bei Fehler"
        description="Wenn eine Instanz nicht erreichbar ist oder noch kein Ergebnis hat."
      >
        <div className="card card-border">
          <div className="card-body flex-row flex-wrap items-center gap-3 p-3">
            <MiniTower state={draft.onError} colors={colors} />
            {/* Same columns as the thresholds above */}
            <span className="hidden w-36 shrink-0 sm:block" />
            <LampSelects
              className="flex-1"
              name="Bei Fehler"
              state={draft.onError}
              colors={colors}
              modes={modes}
              onChange={(color, mode) =>
                edit((d) => void (d.onError[color] = mode))
              }
            />
            <span className="hidden size-8 sm:block" />
          </div>
        </div>
      </Section>
    </div>
  );
}

function InstanceCard({
  instance,
  number,
  removable,
  onChange,
  onRemove,
}: {
  instance: InstanceDraft;
  number: number;
  removable: boolean;
  onChange: (change: (instance: InstanceDraft) => void) => void;
  onRemove: () => void;
}) {
  const keepable = canKeepStored(instance);
  const editHeader = (key: number, change: (header: HeaderDraft) => void) =>
    onChange((i) => change(i.headers.find((h) => h.key === key)!));

  return (
    <div className="card card-border">
      <div className="card-body gap-4 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Instanz {number}</h3>
          {removable && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onRemove}
            >
              Entfernen
            </button>
          )}
        </div>

        <div className="grid gap-x-4 sm:grid-cols-[1fr_2fr]">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Name</legend>
            <input
              type="text"
              required
              maxLength={LIMITS.nameLength}
              className="input w-full"
              value={instance.name}
              onChange={(event) =>
                onChange((i) => void (i.name = event.target.value))
              }
            />
          </fieldset>
          <fieldset className="fieldset">
            <legend className="fieldset-legend">URL</legend>
            <input
              type="url"
              required
              pattern="https?://.*"
              maxLength={LIMITS.urlLength}
              placeholder="https://status.example.com"
              className="input w-full"
              value={instance.url}
              onChange={(event) =>
                onChange((i) => void (i.url = event.target.value))
              }
            />
          </fieldset>
        </div>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">Header</legend>
          {instance.headers.length === 0 && (
            <p className="label">
              Keine, z. B. „Authorization“ für geschützte Statusseiten.
            </p>
          )}
          {!keepable && instance.headers.some((h) => h.stored) && (
            <p className="label text-warning">
              Die URL zeigt auf einen anderen Server. Gespeicherte Werte werden
              nicht dorthin geschickt, bitte neu eingeben.
            </p>
          )}
          {instance.headers.map((header) => {
            const keep = header.stored && keepable;
            return (
              <div
                key={header.key}
                className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[10rem_1fr_auto]"
              >
                <input
                  type="text"
                  required
                  placeholder="Name"
                  maxLength={LIMITS.headerNameLength}
                  aria-label="Header-Name"
                  className="input input-sm w-full"
                  value={header.name}
                  onChange={(event) =>
                    editHeader(
                      header.key,
                      (h) => void (h.name = event.target.value),
                    )
                  }
                />
                <input
                  type="password"
                  required={!keep}
                  autoComplete="new-password"
                  maxLength={LIMITS.headerValueLength}
                  placeholder={
                    keep
                      ? header.fromEnv
                        ? "Aus Umgebungsvariable – leer lassen zum Behalten"
                        : "Gespeichert – leer lassen zum Behalten"
                      : "Wert"
                  }
                  aria-label={`Wert für ${header.name || "Header"}`}
                  className={`input input-sm order-last col-span-2 w-full sm:order-none sm:col-span-1 ${
                    header.stored && !keepable ? "input-warning" : ""
                  }`}
                  value={header.value}
                  onChange={(event) =>
                    editHeader(
                      header.key,
                      (h) => void (h.value = event.target.value),
                    )
                  }
                />
                <RemoveButton
                  label={`Header ${header.name} entfernen`}
                  onClick={() =>
                    onChange((i) => {
                      i.headers = i.headers.filter((h) => h.key !== header.key);
                    })
                  }
                />
              </div>
            );
          })}
          {instance.headers.length < LIMITS.headers && (
            <button
              type="button"
              className="btn btn-ghost btn-sm w-fit"
              onClick={() =>
                onChange((i) => void i.headers.push(emptyHeader()))
              }
            >
              Header hinzufügen
            </button>
          )}
        </fieldset>
      </div>
    </div>
  );
}
