import { useState, type FormEvent } from "react";
import {
  FAILURE_LABELS,
  LIMITS,
  settingLabel,
  toDraft,
  type ConfigView,
  type Draft,
  type GatusDraft,
  type SimulatorFailure,
  type WebhookDraft,
} from "~/lib/config-editor";
import type { SignalTowerOptions } from "~/lib/signal-tower";
import { NumberField, RestartNote, Section, rangeText } from "./form-parts";
import { GatusFields, gatusProblems, sortThresholds } from "./gatus-fields";
import { WebhookFields, webhookProblems } from "./webhook-fields";

type Props = {
  config: ConfigView;
  options: SignalTowerOptions;
  // Saved, but only in use after a restart of the server
  pendingRestart: string[];
  // Only editable in config.yaml
  fileOnly: string[];
  // Where other systems reach the werma-app-server, for the webhook URLs
  webhookBaseUrl: string;
  busy: boolean;
  onSubmit: (draft: Draft) => void;
};

export function ConfigForm({
  config,
  options,
  pendingRestart,
  fileOnly,
  webhookBaseUrl,
  busy,
  onSubmit,
}: Props) {
  const [draft, setDraft] = useState(() => toDraft(config));
  const [found, setFound] = useState<string[]>([]);
  const pending = (path: string) => pendingRestart.includes(path);
  const usesSimulator = draft.signalTower.serialPort.trim() === "simulator";

  // Changes a copy of the draft.
  const edit = (change: (next: Draft) => void) =>
    setDraft((current) => {
      const next = structuredClone(current);
      change(next);
      return next;
    });
  const editGatus = (change: (next: GatusDraft) => void) =>
    edit((next) => change(next.gatus));
  const editWebhooks = (change: (next: WebhookDraft[]) => void) =>
    edit((next) => change(next.webhooks));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const sorted = { ...draft, gatus: sortThresholds(draft.gatus) };
    setDraft(sorted);
    const list = [
      ...(sorted.gatusEnabled ? gatusProblems(sorted.gatus) : []),
      ...webhookProblems(sorted.webhooks),
    ];
    setFound(list);
    if (list.length === 0) onSubmit(sorted);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-12">
      <Section
        title="Ampel"
        description="Die WERMA-Signalampel an der seriellen Schnittstelle."
      >
        <div className="grid gap-x-4 sm:grid-cols-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Serielle Schnittstelle</legend>
            <input
              type="text"
              required
              placeholder="COM5 oder /dev/ttyUSB0"
              className="input w-full"
              value={draft.signalTower.serialPort}
              onChange={(event) =>
                edit((d) => void (d.signalTower.serialPort = event.target.value))
              }
            />
            <RestartNote pending={pending("signalTower.serialPort")}>
              {" "}
              „simulator“ nutzt die eingebaute Simulation.
            </RestartNote>
          </fieldset>
          <NumberField
            label="Abfrageintervall"
            unit="s"
            limits={LIMITS.signalTowerPollIntervalSeconds}
            value={draft.signalTower.pollIntervalSeconds}
            onChange={(value) =>
              edit((d) => void (d.signalTower.pollIntervalSeconds = value))
            }
            hint={
              <p className="label whitespace-normal">
                Wie oft der echte Zustand der Ampel gelesen wird.
              </p>
            }
          />
        </div>

        {usesSimulator && (
          <div className="card card-border">
            <div className="card-body gap-2 p-4">
              <h3 className="text-sm font-medium">Simulator</h3>
              <RestartNote pending={pending("signalTower.simulator")} />
              <div className="grid gap-x-4 sm:grid-cols-3">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Fehlerart</legend>
                  <select
                    className="select w-full"
                    value={draft.signalTower.simulator.failure}
                    onChange={(event) =>
                      edit(
                        (d) =>
                          void (d.signalTower.simulator.failure = event.target
                            .value as SimulatorFailure),
                      )
                    }
                  >
                    {Object.entries(FAILURE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </fieldset>
                <NumberField
                  label="Fehlerquote"
                  limits={LIMITS.failureRate}
                  value={draft.signalTower.simulator.failureRate}
                  onChange={(value) =>
                    edit((d) => void (d.signalTower.simulator.failureRate = value))
                  }
                  hint={
                    <p className="label">
                      {rangeText(LIMITS.failureRate)}, Anteil fehlerhafter
                      Befehle
                    </p>
                  }
                />
                <NumberField
                  label="Verzögerung"
                  unit="ms"
                  limits={LIMITS.latencyMs}
                  value={draft.signalTower.simulator.latencyMs}
                  onChange={(value) =>
                    edit((d) => void (d.signalTower.simulator.latencyMs = value))
                  }
                />
              </div>
              <label className="label cursor-pointer gap-2 text-sm whitespace-normal">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={draft.signalTower.simulator.echo}
                  onChange={(event) =>
                    edit(
                      (d) =>
                        void (d.signalTower.simulator.echo =
                          event.target.checked),
                    )
                  }
                />
                Befehle wie eine echte Ampel zurücksenden (Echo)
              </label>
            </div>
          </div>
        )}
      </Section>

      <Section
        id="statusseiten"
        title="Statusseiten (Gatus)"
        description="Schaltet die Ampel nach dem Anteil erreichbarer Dienste auf Gatus-Statusseiten."
        aside={
          <label className="label cursor-pointer gap-2 text-sm text-base-content">
            Überwachen
            <input
              type="checkbox"
              className="toggle toggle-primary"
              checked={draft.gatusEnabled}
              onChange={(event) =>
                edit((d) => void (d.gatusEnabled = event.target.checked))
              }
            />
          </label>
        }
      >
        {draft.gatusEnabled ? (
          <GatusFields
            draft={draft.gatus}
            colors={options.colors}
            modes={options.modes}
            onChange={editGatus}
          />
        ) : (
          <p className="text-sm text-base-content/60">
            Aus. Beim Speichern wird der Abschnitt aus der config.yaml entfernt.
          </p>
        )}
      </Section>

      <Section
        id="webhooks"
        title="Webhooks"
        description="Andere Systeme wie CI oder Monitoring schalten die Ampel per POST auf einen festen Zustand. Das zählt wie eine manuelle Änderung, Gatus pausiert danach."
        note="Wer eine URL kennt, kann dieses Event auslösen. Behandle sie wie ein Passwort."
      >
        <WebhookFields
          drafts={draft.webhooks}
          colors={options.colors}
          modes={options.modes}
          baseUrl={webhookBaseUrl}
          onChange={editWebhooks}
        />
      </Section>

      <Section title="Server" description="Der werma-app-server selbst.">
        <div className="grid gap-x-4 sm:grid-cols-2">
          <NumberField
            label="Port"
            limits={LIMITS.port}
            value={draft.server.port}
            onChange={(value) => edit((d) => void (d.server.port = value))}
            hint={
              <RestartNote pending={pending("server.port")}>
                {" "}
                API_URL dieser Oberfläche muss dann dazu passen.
              </RestartNote>
            }
          />
        </div>
      </Section>

      {fileOnly.length > 0 && (
        <p className="text-sm text-base-content/60">
          Nur direkt in der config.yaml änderbar:{" "}
          {fileOnly.map(settingLabel).join(", ")}.
        </p>
      )}

      {found.length > 0 && (
        <div role="alert" className="alert alert-warning alert-soft">
          <ul className="list-inside list-disc">
            {found.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="loading loading-spinner loading-xs" />}
          Speichern
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={busy}
          onClick={() => {
            setDraft(toDraft(config));
            setFound([]);
          }}
        >
          Änderungen verwerfen
        </button>
      </div>
    </form>
  );
}
