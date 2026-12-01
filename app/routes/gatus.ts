// Status of the Gatus status pages as JSON, polled by the home page.
import { getGatusStatus } from "~/lib/signal-tower.server";

export async function loader() {
  try {
    return await getGatusStatus();
  } catch {
    return null;
  }
}
