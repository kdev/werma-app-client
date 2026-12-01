import { api, bearer, unwrap } from "./api.server";
import type { ConfigPut, ConfigResponse } from "./config-editor";

export async function getConfig(token: string): Promise<ConfigResponse> {
  return unwrap(await api.GET("/config", { headers: bearer(token) }));
}

export async function saveConfig(
  token: string,
  body: ConfigPut,
): Promise<ConfigResponse> {
  return unwrap(await api.PUT("/config", { headers: bearer(token), body }));
}
