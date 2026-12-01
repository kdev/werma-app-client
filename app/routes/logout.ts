// POST only: a link or image elsewhere cannot log the user out.
import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import { logout } from "~/lib/auth.server";
import { assertSameOrigin, endSession, getToken } from "~/lib/session.server";

export async function loader() {
  throw redirect("/");
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const token = await getToken(request);
  if (token) await logout(token);
  return endSession(request, "/");
}
