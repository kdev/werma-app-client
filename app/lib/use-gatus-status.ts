import { useEffect } from "react";
import { useFetcher } from "react-router";
import type { loader } from "~/routes/gatus";
import type { GatusStatus } from "./signal-tower";

const POLL_MS = 10_000;

// Keeps the status page check current: polls /gatus while the tab is visible
// and reloads it whenever `trigger` changes (e.g. the lamp switched).
export function useGatusStatus(
  initial: GatusStatus | null,
  trigger: unknown,
): GatusStatus | null {
  const fetcher = useFetcher<typeof loader>();
  const { load } = fetcher;
  const key = JSON.stringify(trigger);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load("/gatus");
    };
    const timer = setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  // A lamp change can come from Gatus itself or pause it (manual change).
  useEffect(() => {
    void load("/gatus");
  }, [load, key]);

  // null from the route means the server did not answer.
  return fetcher.data !== undefined ? fetcher.data : initial;
}
