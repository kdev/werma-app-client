// Proxies the server-sent events of the server to the browser,
// so the browser only ever talks to this app (no CORS needed).
import type { Route } from "./+types/events";
import { openEvents } from "~/lib/signal-tower.server";

// Ends the stream when the server drops the connection
function endOnUpstreamError(
  upstream: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  const reader = upstream.getReader();
  return new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch {
        controller.close();
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  try {
    const upstream = await openEvents(request.signal);
    return new Response(endOnUpstreamError(upstream), {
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
