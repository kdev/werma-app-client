import { useEffect, useState } from "react";
import {
  isState,
  type SignalTowerOptions,
  type SignalTowerState,
} from "./signal-tower";

export type Connection = "connecting" | "connected" | "offline";

const RETRY_MS = 3000;

// Subscribes to the state pushed by werma-app-server (proxied via /events).
// Events are only used once they match the colors and modes from OPTIONS.
export function useSignalTowerEvents(options: SignalTowerOptions | null) {
  const [data, setData] = useState<unknown>(null);
  const [connection, setConnection] = useState<Connection>("connecting");

  useEffect(() => {
    let source: EventSource | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      source = new EventSource("/events");
      source.onopen = () => setConnection("connected");
      source.onmessage = (event: MessageEvent<string>) => {
        try {
          const parsed: unknown = JSON.parse(event.data);
          setData(parsed);
        } catch {
          // Malformed event: keep the last valid state.
        }
      };
      source.onerror = () => {
        // EventSource retries dropped connections itself, but gives up
        // after an error response (e.g. 502)
        if (source?.readyState === EventSource.CLOSED) {
          setConnection("offline");
          retry = setTimeout(connect, RETRY_MS);
        } else {
          setConnection("connecting");
        }
      };
    };

    connect();
    return () => {
      clearTimeout(retry);
      source?.close();
    };
  }, []);

  const state: SignalTowerState | null =
    options && isState(data, options) ? data : null;
  return { state, connection };
}
