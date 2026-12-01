import createClient from "openapi-fetch";
import type { paths } from "./api";
import {
  isMode,
  type Changes,
  type ErrorResponse,
  type GatusStatus,
  type SignalTowerOptions,
  type SignalTowerState,
} from "./signal-tower";

const API_URL = (process.env.API_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);

const api = createClient<paths>({ baseUrl: API_URL });

type Result<T> = { data?: T; error?: ErrorResponse; response: Response };

// Returns the data or throws with the server's message (Nest error body).
function unwrap<T>({ data, error, response }: Result<T>): T {
  if (data !== undefined) return data;
  // Optional chaining: a proxy in between may answer with a non-JSON body.
  const message = error?.message;
  if (typeof message === "string") throw new Error(message);
  if (Array.isArray(message)) throw new Error(message.join(", "));
  throw new Error(`${response.status} ${response.statusText}`);
}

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
