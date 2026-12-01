import { useEffect, useState } from "react";
import {
  emptyWebhook,
  EVENT_NAME,
  isEnvToken,
  LIMITS,
  newToken,
  type WebhookDraft,
} from "~/lib/config-editor";
import type { Color, Mode } from "~/lib/signal-tower";
import { RemoveButton } from "./form-parts";
import { LampSelects, MiniTower } from "./lamp-fields";

// Mistakes the browser's own validation does not catch.
export function webhookProblems(drafts: WebhookDraft[]): string[] {
  const found: string[] = [];
  const names = drafts.map(({ name }) => name.trim());
  if (new Set(names).size !== names.length) {
    found.push("Zwei Webhook-Events haben denselben Namen.");
  }
  for (const name of names) {
    if (name && !EVENT_NAME.test(name)) {
      found.push(
        `Webhook „${name}“: nur Kleinbuchstaben, Ziffern, „-“ und „_“, am Anfang ein Buchstabe oder eine Ziffer.`,
      );
    }
  }
  return found;
}

// The "webhooks" part of the settings form.
export function WebhookFields({
  drafts,
  colors,
  modes,
  baseUrl,
  onChange: edit,
}: {
  drafts: WebhookDraft[];
  colors: Color[];
  modes: Mode[];
  // Where other systems reach the server
  baseUrl: string;
  // Changes a copy of the list.
  onChange: (change: (next: WebhookDraft[]) => void) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {drafts.length === 0 && (
        <p className="text-sm text-base-content/60">Noch keine Events.</p>
      )}
      {drafts.map((webhook, index) => (
        <WebhookCard
          key={webhook.key}
          webhook={webhook}
          number={index + 1}
          colors={colors}
          modes={modes}
          baseUrl={baseUrl}
          onChange={(change) => edit((d) => change(d[index]))}
          onRemove={() => edit((d) => void d.splice(index, 1))}
        />
      ))}
      {drafts.length < LIMITS.webhookEvents && (
        <button
          type="button"
          className="btn btn-sm w-fit"
          onClick={() => edit((d) => void d.push(emptyWebhook()))}
        >
          Event hinzufügen
        </button>
      )}
    </div>
  );
}

function WebhookCard({
  webhook,
  number,
  colors,
  modes,
  baseUrl,
  onChange: edit,
  onRemove,
}: {
  webhook: WebhookDraft;
  number: number;
  colors: Color[];
  modes: Mode[];
  baseUrl: string;
  onChange: (change: (webhook: WebhookDraft) => void) => void;
  onRemove: () => void;
}) {
  const label = webhook.name.trim() || `Event ${number}`;
  const name = webhook.name.trim();
  const fromEnv = isEnvToken(webhook.token);
  const url = `${baseUrl}/signal-tower/events/${name || "<name>"}/${webhook.token}`;
  // The server only knows the URL once it is saved.
  const unsaved =
    webhook.saved?.name !== name || webhook.saved?.token !== webhook.token;

  return (
    <div className="card card-border">
      <div className="card-body gap-3 p-3">
        <div className="flex flex-row flex-wrap items-center gap-3">
          <MiniTower state={webhook.state} colors={colors} />
          <input
            type="text"
            required
            maxLength={LIMITS.eventNameLength}
            // Anchored by the browser. "\-": the "v" flag of `pattern` needs it escaped.
            pattern="[a-z0-9][a-z0-9_\-]*"
            title="Kleinbuchstaben, Ziffern, „-“ und „_“"
            placeholder="deploy-failed"
            aria-label={`Event ${number}: Name`}
            className="input input-sm w-36 shrink-0 font-mono"
            value={webhook.name}
            onChange={(event) => edit((w) => void (w.name = event.target.value))}
          />
          {/* Below on narrow screens, in the row on wider ones */}
          <LampSelects
            className="order-last basis-full sm:order-none sm:basis-0 sm:flex-1"
            name={label}
            state={webhook.state}
            colors={colors}
            modes={modes}
            onChange={(color, mode) => edit((w) => void (w.state[color] = mode))}
          />
          <RemoveButton label={`${label} entfernen`} onClick={onRemove} />
        </div>

        <div className="flex flex-col gap-1">
          {fromEnv ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-base-content/70">
              <span>
                Token aus der Umgebungsvariable{" "}
                <code className="font-mono">{webhook.token.slice(2, -1)}</code>{" "}
                des Servers, die URL steht daher nicht hier.
              </span>
              <NewTokenButton onClick={() => edit((w) => void (w.token = newToken()))} />
            </div>
          ) : (
            <div className="join w-full">
              <input
                type="text"
                readOnly
                aria-label={`${label}: Webhook-URL`}
                className="input input-sm join-item min-w-0 flex-1 font-mono text-xs"
                value={url}
                onFocus={(event) => event.target.select()}
              />
              <CopyButton text={url} disabled={!name} />
              <NewTokenButton
                className="join-item"
                onClick={() => edit((w) => void (w.token = newToken()))}
              />
            </div>
          )}
          <p className="text-xs text-base-content/60">
            {unsaved ? (
              <span className="badge badge-sm badge-soft badge-warning mr-1">
                Gilt nach dem Speichern
              </span>
            ) : null}
            {webhook.saved && webhook.saved.token !== webhook.token
              ? "Die bisherige URL geht danach nicht mehr. "
              : null}
            Mit <code className="font-mono">POST</code> aufrufen, der Inhalt
            der Anfrage ist egal.
          </p>
        </div>
      </div>
    </div>
  );
}

function NewTokenButton({
  className = "",
  onClick,
}: {
  className?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`btn btn-sm ${className}`} onClick={onClick}>
      Neues Token
    </button>
  );
}

// The clipboard API needs HTTPS (or localhost); without it the button stays hidden and the URL
// can be copied from the field, which selects itself on focus.
function CopyButton({ text, disabled }: { text: string; disabled: boolean }) {
  const [available, setAvailable] = useState(false);
  const [copied, setCopied] = useState(false);
  // Only known in the browser, not while rendering on the server.
  useEffect(() => setAvailable(Boolean(navigator.clipboard)), []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!available) return null;
  return (
    <button
      type="button"
      className="btn btn-sm join-item"
      disabled={disabled}
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => setCopied(false),
        )
      }
    >
      {copied ? "Kopiert" : "Kopieren"}
    </button>
  );
}
