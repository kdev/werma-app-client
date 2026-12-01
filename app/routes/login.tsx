import { Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/login";
import { ApiError } from "~/lib/api.server";
import { login } from "~/lib/auth.server";
import {
  assertSameOrigin,
  getToken,
  isHttps,
  safeRedirect,
  startSession,
} from "~/lib/session.server";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Anmelden · Signalampel" }];
}

const isLocal = (request: Request) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname);

export async function loader({ request }: Route.LoaderArgs) {
  const redirectTo = safeRedirect(
    new URL(request.url).searchParams.get("redirectTo"),
  );
  if (await getToken(request)) throw redirect(redirectTo);
  return { redirectTo, insecure: !isHttps(request) && !isLocal(request) };
}

const MESSAGES: Record<number, string> = {
  401: "Falsches Passwort.",
  429: "Zu viele Versuche. Bitte später erneut versuchen.",
  503: "Die Bearbeitung ist ausgeschaltet: In der config.yaml des Servers fehlt admin.passwordHash.",
};

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const form = await request.formData();
  const password = form.get("password");
  const redirectTo = safeRedirect(form.get("redirectTo"));
  if (typeof password !== "string" || password === "") {
    return { error: "Bitte das Passwort eingeben." };
  }
  try {
    return await startSession(request, await login(password), redirectTo);
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: MESSAGES[error.status] ?? error.message };
    }
    return { error: "Der Server ist nicht erreichbar." };
  }
}

export default function Login({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";

  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Anmelden</h1>
        <Link to="/" className="btn btn-ghost btn-sm">
          Zur Ampel
        </Link>
      </header>

      {loaderData.insecure && (
        <div role="alert" className="alert alert-warning alert-soft mb-6">
          <span>
            Die Verbindung ist nicht verschlüsselt (HTTP). Das Passwort kann im
            Netz mitgelesen werden.
          </span>
        </div>
      )}

      {actionData?.error && (
        <div role="alert" className="alert alert-error alert-soft mb-6">
          <span>{actionData.error}</span>
        </div>
      )}

      <Form method="post" className="flex flex-col gap-4">
        <input type="hidden" name="redirectTo" value={loaderData.redirectTo} />
        <fieldset className="fieldset">
          <legend className="fieldset-legend">Admin-Passwort</legend>
          <input
            type="password"
            name="password"
            required
            autoFocus
            autoComplete="current-password"
            className="input w-full"
          />
          <p className="label">
            Nötig, um die Einstellungen zu ändern.
          </p>
        </fieldset>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="loading loading-spinner loading-xs" />}
          Anmelden
        </button>
      </Form>
    </main>
  );
}
