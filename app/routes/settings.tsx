import { useState } from "react";
import {
  Form,
  Link,
  useFetcher,
  useRevalidator,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import type { Route } from "./+types/settings";
import { ConfigForm } from "~/components/config-form";
import { ApiError, PUBLIC_API_URL } from "~/lib/api.server";
import {
  describeError,
  settingLabel,
  toPut,
  type ConfigPut,
} from "~/lib/config-editor";
import { getConfig, saveConfig } from "~/lib/config-editor.server";
import {
  assertSameOrigin,
  endSession,
  requireToken,
} from "~/lib/session.server";
import { getOptions } from "~/lib/signal-tower.server";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Einstellungen · Signalampel" }];
}

// Neither the browser nor a proxy keeps a copy of the config.
export function headers() {
  return { "Cache-Control": "no-store" };
}

export async function loader({ request }: Route.LoaderArgs) {
  const token = await requireToken(request);
  try {
    const [current, options] = await Promise.all([
      getConfig(token),
      getOptions(),
    ]);
    return { current, options, webhookBaseUrl: PUBLIC_API_URL, error: null };
  } catch (error) {
    // Expired, or the server was restarted: log in again.
    if (error instanceof ApiError && error.status === 401) {
      throw await endSession(request);
    }
    return {
      current: null,
      options: null,
      webhookBaseUrl: PUBLIC_API_URL,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export type ActionResult =
  { ok: true } | { ok: false; conflict: boolean; errors: string[] };

export async function action({
  request,
}: Route.ActionArgs): Promise<ActionResult> {
  assertSameOrigin(request);
  const token = await requireToken(request);
  // Passed on as it is, the server validates it.
  const body = (await request
    .json()
    .catch(() => null)) as ConfigPut | null;
  if (!body) {
    return { ok: false, conflict: false, errors: ["Ungültige Anfrage."] };
  }
  try {
    await saveConfig(token, body);
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) throw await endSession(request);
      return {
        ok: false,
        conflict: error.status === 409,
        errors: error.messages,
      };
    }
    return {
      ok: false,
      conflict: false,
      errors: ["Der Server ist nicht erreichbar."],
    };
  }
}

// After a failed save, keep the form as it is instead of loading the stored config.
export function shouldRevalidate({
  actionResult,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return (actionResult as ActionResult | undefined)?.ok === false
    ? false
    : defaultShouldRevalidate;
}

export default function Settings({ loaderData }: Route.ComponentProps) {
  const fetcher = useFetcher<typeof action>();
  const revalidator = useRevalidator();
  const { current, options, webhookBaseUrl, error } = loaderData;
  const version = current?.version ?? null;
  // Errors belong to the form they came from, not to a reloaded one.
  const [submittedVersion, setSubmittedVersion] = useState<string | null>(null);
  const idle = fetcher.state === "idle" ? fetcher.data : undefined;
  const result =
    idle?.ok === false && submittedVersion !== version ? undefined : idle;
  const pendingRestart = current?.pendingRestart ?? [];

  return (
    <main className="blink-clock mx-auto max-w-3xl px-4 py-12">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="link link-hover text-sm text-base-content/60">
            ← Ampel
          </Link>
          <h1 className="text-xl font-semibold">Einstellungen</h1>
        </div>
        <Form method="post" action="/logout">
          <button type="submit" className="btn btn-ghost btn-sm">
            Abmelden
          </button>
        </Form>
      </header>

      {error && (
        <div role="alert" className="alert alert-error alert-soft mb-6">
          <span>{error}</span>
        </div>
      )}

      {result?.ok === true && (
        <div role="status" className="alert alert-success alert-soft mb-6">
          <span>
            Gespeichert.{" "}
            {pendingRestart.length > 0
              ? `Erst nach einem Neustart des Servers aktiv: ${pendingRestart.map(settingLabel).join(", ")}. Alles andere gilt ab sofort.`
              : "Die Ampel nutzt die neuen Einstellungen ab sofort."}
          </span>
        </div>
      )}

      {result?.ok === false && (
        <div role="alert" className="alert alert-error alert-soft mb-6">
          <div className="flex flex-col gap-2">
            {result.conflict ? (
              <span>
                Die Config wurde inzwischen an anderer Stelle geändert. Lade den
                aktuellen Stand und nimm deine Änderungen erneut vor.
              </span>
            ) : (
              <>
                <span>Nicht gespeichert:</span>
                <ul className="list-inside list-disc whitespace-pre-line">
                  {result.errors.map((message) => (
                    <li key={message}>{describeError(message)}</li>
                  ))}
                </ul>
              </>
            )}
            {result.conflict && (
              <button
                type="button"
                className="btn btn-sm w-fit"
                onClick={() => void revalidator.revalidate()}
              >
                Aktuellen Stand laden (verwirft Änderungen)
              </button>
            )}
          </div>
        </div>
      )}

      {current && options && (
        // A new version (after saving or reloading) starts the form afresh.
        <ConfigForm
          key={current.version}
          config={current.config}
          options={options}
          pendingRestart={pendingRestart}
          fileOnly={current.fileOnly}
          webhookBaseUrl={webhookBaseUrl}
          busy={fetcher.state !== "idle"}
          onSubmit={(draft) => {
            setSubmittedVersion(current.version);
            void fetcher.submit(toPut(current.version, draft), {
              method: "post",
              encType: "application/json",
            });
          }}
        />
      )}
    </main>
  );
}
