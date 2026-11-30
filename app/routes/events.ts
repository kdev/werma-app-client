// Proxies the server-sent events of werma-app-server to the browser,
// so the browser only ever talks to this app (no CORS needed).
import type { Route } from "./+types/events";
import { openEvents } from "~/lib/signal-tower.server";

export async function loader({ request }: Route.LoaderArgs) {
  try {
    const upstream = await openEvents(request.signal);
    return new Response(upstream, {
      headers: {
        "Content-Type": "text/event-stream",
        // no-transform keeps compression middleware from buffering the stream
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch {
    return new Response("werma-app-server is not reachable", { status: 502 });
  }
}
