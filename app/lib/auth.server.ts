import type { components } from "./api";
import { api, bearer, unwrap } from "./api.server";

export type Session = components["schemas"]["Session"];

export async function login(password: string): Promise<Session> {
  return unwrap(await api.POST("/auth/login", { body: { password } }));
}

// Ends the session on the server. Errors are ignored: the cookie is removed anyway.
export async function logout(token: string): Promise<void> {
  await api.POST("/auth/logout", { headers: bearer(token) }).catch(() => {});
}
