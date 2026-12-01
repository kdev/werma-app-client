import { useEffect, useSyncExternalStore } from "react";
import {
  Link,
  useFetcher,
  useRevalidator,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import type { Route } from "./+types/home";
import {
  COLOR_LABELS,
  MODE_LABELS,
  isMode,
  type Color,
  type GatusStatus,
  type SignalTowerState,
} from "~/lib/signal-tower";
import {
  changesFromForm,
  getGatusStatus,
  getOptions,
  getState,
  update,
} from "~/lib/signal-tower.server";
import { lampClass } from "~/lib/lamp";
import { useGatusStatus } from "~/lib/use-gatus-status";
import {
  useSignalTowerEvents,
  type Connection,
} from "~/lib/use-signal-tower-events";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Signalampel" }];
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export async function loader() {
  try {
    const [state, options, gatus] = await Promise.all([
      getState(),
      getOptions(),
      // Optional: the lamp works without the status page check.
      getGatusStatus().catch(() => null),
    ]);
    return { state, options, gatus, error: null };
  } catch (error) {
    return {
      state: null,
      options: null,
      gatus: null,
      error: errorMessage(error),
    };
  }
}

export async function action({ request }: Route.ActionArgs) {
  try {
    const [form, options] = await Promise.all([
      request.formData(),
      getOptions(),
    ]);
    await update(changesFromForm(form, options));
    return { error: null };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

// The new state arrives via server-sent events, no need to reload it.
export function shouldRevalidate({
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return formMethod === "POST" ? false : defaultShouldRevalidate;
}

const CONNECTION: Record<Connection, { label: string; status: string }> = {
  connected: { label: "Verbunden", status: "status-success" },
  connecting: { label: "Verbinde …", status: "status-warning" },
  offline: { label: "Getrennt", status: "status-error" },
};

function Tower({
  state,
  colors,
}: {
  state: SignalTowerState;
  colors: Color[];
}) {
  return (
    <div className="flex w-fit flex-col gap-2 rounded-box bg-neutral p-3">
      {colors.map((color) => (
        <div
          key={color}
          className={`size-12 rounded-full ${lampClass(color, state[color])}`}
        />
      ))}
    </div>
  );
}

const percentFormat = new Intl.NumberFormat("de-DE", {
  maximumFractionDigits: 1,
});
const timeFormats = {
  short: new Intl.DateTimeFormat("de-DE", { timeStyle: "short" }),
  medium: new Intl.DateTimeFormat("de-DE", { timeStyle: "medium" }),
};

// false on the server and during hydration, true afterwards.
const subscribeNoop = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

// Rendered in the browser only, so the time zone is the viewer's, not the server's.
function Time({ iso, style }: { iso: string; style: "short" | "medium" }) {
  const hydrated = useHydrated();
  return (
    <time dateTime={iso}>
      {hydrated && timeFormats[style].format(new Date(iso))}
    </time>
  );
}

function lampDescription(state: SignalTowerState | null, colors: Color[]) {
  const lit = colors.filter((color) => state && state[color] !== "off");
  if (!state || lit.length === 0) return "Ampel laut Config: alle aus";
  const parts = lit.map(
    (color) => `${COLOR_LABELS[color]} ${MODE_LABELS[state[color]]}`,
  );
  return `Ampel laut Config: ${parts.join(", ")}`;
}

// Result of the status page check, with the lamps the config asks for.
function StatusPages({
  status,
  colors,
}: {
  status: GatusStatus;
  colors: Color[];
}) {
  const { state, matched, percent, up, total, errors, lastCheck, pausedUntil } =
    status;

  return (
    <section className="card card-border mb-8">
      <div className="card-body flex-row items-center gap-4 p-4">
        <div
          role="img"
          aria-label={lampDescription(state, colors)}
          className="flex shrink-0 flex-col gap-1 rounded-full bg-neutral p-1.5"
        >
          {colors.map((color) => (
            <span
              key={color}
              className={`size-3 rounded-full ${lampClass(color, state?.[color] ?? "off")}`}
            />
          ))}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className="font-medium">Statusseiten</h2>
            <span className="flex items-baseline gap-3 text-xs text-base-content/60">
              {lastCheck && (
                <span>
                  geprüft <Time iso={lastCheck} style="medium" />
                </span>
              )}
              <Link to="/settings#statusseiten" className="link link-hover">
                Bearbeiten
              </Link>
            </span>
          </div>

          {matched === null ? (
            <p className="text-base-content/60">Noch nicht geprüft</p>
          ) : matched === "error" ? (
            <p className="text-error">
              Nicht erreichbar: {errors.join(", ")}
            </p>
          ) : (
            <p className="text-base-content/70">
              {up} von {total} Diensten erreichbar (
              {percentFormat.format(percent ?? 0)} %) · Schwelle ab {matched} %
            </p>
          )}

          {pausedUntil && (
            <span className="badge badge-sm badge-soft badge-warning">
              Manuell geändert, Automatik pausiert bis
              <Time iso={pausedUntil} style="short" />
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const fetcher = useFetcher<typeof action>();
  const live = useSignalTowerEvents(loaderData.options);
  const gatus = useGatusStatus(loaderData.gatus, live.state);
  const revalidator = useRevalidator();

  // Server was offline on page load and is back: load the options now.
  const missingOptions = !loaderData.options;
  useEffect(() => {
    if (live.connection === "connected" && missingOptions) {
      void revalidator.revalidate();
    }
  }, [live.connection, missingOptions]);

  const current = live.state ?? loaderData.state;
  const { colors, modes } = loaderData.options ?? { colors: [], modes: [] };

  // Show the submitted change right away instead of waiting for the device.
  const state = current && { ...current };
  if (state && fetcher.formData) {
    for (const color of colors) {
      const mode = fetcher.formData.get(color);
      if (isMode(mode, modes)) state[color] = mode;
    }
  }

  const error =
    (fetcher.state === "idle" && fetcher.data?.error) ||
    (!live.state && loaderData.error);
  const busy = fetcher.state !== "idle";
  const connection = CONNECTION[live.connection];

  return (
    // One shared blink clock, so the tower and the status indicator blink in sync.
    <main className="blink-clock mx-auto max-w-xl px-4 py-12">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Signalampel</h1>
        <div className="flex items-center gap-3 text-sm text-base-content/60">
          {busy && <span className="loading loading-spinner loading-xs" />}
          <span className="flex items-center gap-2">
            <span className={`status status-lg ${connection.status}`} />
            {connection.label}
          </span>
          <Link to="/settings" className="btn btn-ghost btn-sm">
            Einstellungen
          </Link>
        </div>
      </header>

      {gatus?.enabled && <StatusPages status={gatus} colors={colors} />}
      {gatus && !gatus.enabled && (
        <p className="mb-8 text-sm text-base-content/60">
          Keine Statusseiten eingerichtet.{" "}
          <Link to="/settings#statusseiten" className="link">
            Einrichten
          </Link>
        </p>
      )}

      {error && (
        <div role="alert" className="alert alert-error alert-soft mb-6">
          <span>{error}</span>
        </div>
      )}

      {state ? (
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
          <Tower state={state} colors={colors} />

          <fetcher.Form method="post" className="flex flex-1 flex-col gap-5">
            {colors.map((color) => (
              <div key={color} className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">
                  {COLOR_LABELS[color]}
                </span>
                <div className="join">
                  {modes.map((mode) => (
                    <button
                      key={mode}
                      type="submit"
                      name={color}
                      value={mode}
                      aria-pressed={state[color] === mode}
                      className={`btn btn-sm join-item flex-1 ${
                        state[color] === mode ? "btn-neutral" : ""
                      }`}
                    >
                      {MODE_LABELS[mode]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </fetcher.Form>
        </div>
      ) : (
        <p className="text-base-content/60">
          Kein Zustand verfügbar. Läuft der Server?
        </p>
      )}

      {state && (
        <fetcher.Form method="post" className="mt-10">
          {colors.map((color) => (
            <input key={color} type="hidden" name={color} value="off" />
          ))}
          <button type="submit" className="btn btn-ghost btn-sm">
            Alle ausschalten
          </button>
        </fetcher.Form>
      )}
    </main>
  );
}
