import "server-only";
import { ApiError } from "./coingecko";

export function fail(err: unknown) {
  if (err instanceof ApiError) {
    const msg = err.status === 429 ? "Too many requests right now. Please try again in a few seconds." : err.message;
    return Response.json({ error: msg }, { status: err.status >= 400 && err.status < 600 ? err.status : 500 });
  }
  console.error(err);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
