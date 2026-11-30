import { useEffect } from "react";
import {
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
  type Mode,
  type SignalTowerState,
} from "~/lib/signal-tower";
import {
  changesFromForm,
  getOptions,
  getState,
  update,
} from "~/lib/signal-tower.server";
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
    const [state, options] = await Promise.all([getState(), getOptions()]);
    return { state, options, error: null };
  } catch (error) {
    return { state: null, options: null, error: errorMessage(error) };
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

const LAMP_COLORS: Record<Color, string> = {
  red: "bg-red-500",
  yellow: "bg-amber-400",
  green: "bg-green-500",
};

function lampClass(color: Color, mode: Mode) {
  if (mode === "off") return "bg-white/10";
  const base = LAMP_COLORS[color];
  if (mode === "blink") return `${base} blink`;
  if (mode === "blink-alternate") return `${base} blink-alternate`;
  return base;
}

function Tower({
  state,
  colors,
}: {
  state: SignalTowerState;
  colors: Color[];
}) {
  return (
    <div className="blink-clock flex w-fit flex-col gap-2 rounded-box bg-neutral p-3">
      {colors.map((color) => (
        <div
          key={color}
          className={`size-12 rounded-full ${lampClass(color, state[color])}`}
        />
      ))}
    </div>
  );
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const fetcher = useFetcher<typeof action>();
  const live = useSignalTowerEvents(loaderData.options);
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
    <main className="mx-auto max-w-xl px-4 py-12">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Signalampel</h1>
        <div className="flex items-center gap-3 text-sm text-base-content/60">
          {busy && <span className="loading loading-spinner loading-xs" />}
          <span className="flex items-center gap-2">
            <span className={`status status-lg ${connection.status}`} />
            {connection.label}
          </span>
        </div>
      </header>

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
