import { randomBytes } from "node:crypto";
import { createCookieSessionStorage, redirect } from "react-router";
import type { Session } from "./auth.server";

// The cookie only carries the token of the werma-app-server (POST /auth/login). The server checks
// it on every request, the cookie itself grants nothing.
type SessionData = { token: string };

// Without SESSION_SECRET a random one is used: sessions then end with a restart of this process,
// which a restart of the server does anyway (its tokens live in memory). Set it when running
// several instances.
// Kept on globalThis, so that reloading this module (Vite dev server) does not log everyone out.
const shared = globalThis as { wermaSessionSecret?: string };
const secret =
  process.env.SESSION_SECRET ||
  (shared.wermaSessionSecret ??= randomBytes(32).toString("hex"));

const storage = createCookieSessionStorage<SessionData>({
  cookie: {
    name: "werma_session",
    httpOnly: true, // not readable by scripts, so XSS cannot steal it
    sameSite: "strict", // not sent along with requests from other sites (CSRF)
    path: "/",
    secrets: [secret],
  },
});

// Behind a TLS proxy the request itself is plain HTTP, the proxy tells via X-Forwarded-Proto.
export function isHttps(request: Request) {
  return (
    new URL(request.url).protocol === "https:" ||
    request.headers.get("X-Forwarded-Proto") === "https"
  );
}

const getSession = (request: Request) =>
  storage.getSession(request.headers.get("Cookie"));

export async function getToken(request: Request) {
  return (await getSession(request)).get("token");
}

// Only paths on this site, so the login cannot forward to another site (open redirect).
export function safeRedirect(to: FormDataEntryValue | string | null) {
  // "//host" and "/\host" (browsers read "\" as "/") would leave the site.
  return typeof to === "string" &&
    to.startsWith("/") &&
    !to.startsWith("//") &&
    !to.startsWith("/\\")
    ? to
    : "/";
}

// Back to the page itself, also from a data request ("/settings.data?_routes=…").
function loginUrl(request: Request) {
  const url = new URL(request.url);
  const page = url.pathname
    .replace(/\/_root\.data$/, "/")
    .replace(/\.data$/, "");
  url.searchParams.delete("_routes");
  url.searchParams.delete("index");
  const search = url.searchParams.size > 0 ? `?${url.searchParams}` : "";
  return `/login?${new URLSearchParams({ redirectTo: page + search })}`;
}

// The token, or a redirect to the login page.
export async function requireToken(request: Request): Promise<string> {
  const token = await getToken(request);
  if (!token) throw redirect(loginUrl(request));
  return token;
}

export async function startSession(
  request: Request,
  { token, expiresAt }: Session,
  redirectTo: string,
) {
  const session = await getSession(request);
  session.set("token", token);
  const cookie = await storage.commitSession(session, {
    expires: new Date(expiresAt),
    secure: isHttps(request),
  });
  return redirect(redirectTo, { headers: { "Set-Cookie": cookie } });
}

// Ends the session in the browser and sends the user to the login page (or `to`).
export async function endSession(request: Request, to = loginUrl(request)) {
  const cookie = await storage.destroySession(await getSession(request));
  return redirect(to, { headers: { "Set-Cookie": cookie } });
}

/**
 * Rejects form posts from other sites. SameSite=Strict already keeps the cookie off such
 * requests, this is a second line of defense.
 */
export function assertSameOrigin(request: Request) {
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin" && site !== "none") {
    throw new Response("Forbidden", { status: 403 });
  }
  const origin = request.headers.get("Origin");
  const host =
    request.headers.get("X-Forwarded-Host") ?? request.headers.get("Host");
  if (origin && origin !== "null" && new URL(origin).host !== host) {
    throw new Response("Forbidden", { status: 403 });
  }
}
