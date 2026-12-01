import createClient from "openapi-fetch";
import type { paths } from "./api";
import type { ErrorResponse } from "./signal-tower";

const API_URL = (process.env.API_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);

export const api = createClient<paths>({ baseUrl: API_URL });

// An error answer of the server, with its status code and all messages.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly messages: string[],
  ) {
    super(messages.join(", "));
  }
}

type Result<T> = { data?: T; error?: ErrorResponse; response: Response };

// Returns the data or throws an ApiError with the server's message (Nest error body).
export function unwrap<T>({ data, error, response }: Result<T>): T {
  if (data !== undefined) return data;
  // Optional chaining: a proxy in between may answer with a non-JSON body.
  const message = error?.message;
  const messages =
    typeof message === "string"
      ? [message]
      : Array.isArray(message)
        ? message
        : [`${response.status} ${response.statusText}`];
  throw new ApiError(response.status, messages);
}

export const bearer = (token: string) => ({
  Authorization: `Bearer ${token}`,
});
