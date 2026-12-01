// Saves the OpenAPI document of werma-app-server as app/lib/openapi.json. `pnpm gen:api` then
// generates the types from it, and the client reads the server's limits (min, max, maxLength, …)
// from it at runtime, see app/lib/api-schema.ts.
import { writeFile } from "node:fs/promises";

const base = (
  process.env.WERMA_API_URL ??
  process.env.API_URL ??
  "http://localhost:3000"
).replace(/\/$/, "");
const target = new URL("../app/lib/openapi.json", import.meta.url);

const response = await fetch(`${base}/openapi.json`);
if (!response.ok) {
  throw new Error(`${base}/openapi.json: ${response.status} ${response.statusText}`);
}
const document = await response.json();
if (!document?.components?.schemas) {
  throw new Error(`${base}/openapi.json has no components.schemas`);
}
// Formatted, so a changed limit shows up as a readable diff.
await writeFile(target, `${JSON.stringify(document, null, 2)}\n`);
console.log(`${base}/openapi.json → app/lib/openapi.json`);
