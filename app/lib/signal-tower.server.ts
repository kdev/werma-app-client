import { api, unwrap } from "./api.server";
import {
  isMode,
  type Changes,
  type GatusStatus,
  type SignalTowerOptions,
  type SignalTowerState,
} from "./signal-tower";

export async function getState(): Promise<SignalTowerState> {
  return unwrap(await api.GET("/signal-tower"));
}

export async function getOptions(): Promise<SignalTowerOptions> {
  return unwrap(await api.OPTIONS("/signal-tower"));
}

// Result of the last status page check, incl. the lamp state from the config.
export async function getGatusStatus(): Promise<GatusStatus> {
  return unwrap(await api.GET("/gatus"));
}

export async function update(changes: Changes): Promise<SignalTowerState> {
  return unwrap(await api.POST("/signal-tower", { body: changes }));
}

// Opens the server-sent event stream; each event carries the full state.
export async function openEvents(
  signal: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  const result = await api.GET("/signal-tower/events", {
    headers: { Accept: "text/event-stream" },
    parseAs: "stream",
    signal,
  });
  const body = unwrap(result);
  if (!body) throw new Error("Event stream has no body");
  return body;
}

// Reads `{color}={mode}` pairs from a submitted form.
export function changesFromForm(
  form: FormData,
  { colors, modes }: SignalTowerOptions,
): Changes {
  const changes: Changes = {};
  for (const color of colors) {
    const mode = form.get(color);
    if (isMode(mode, modes)) changes[color] = mode;
  }
  return changes;
}
