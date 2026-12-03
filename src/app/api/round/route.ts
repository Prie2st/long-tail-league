// GET /api/round?id=2026-12-04 → the round's theme, pool, prices and returns.
import { getRound } from "@/lib/league";
import { fail } from "@/lib/http";
import { ROUND_RE, todayRound } from "@/lib/game";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? todayRound();
  if (!ROUND_RE.test(id)) return Response.json({ error: "Invalid round." }, { status: 400 });
  try {
    return Response.json(await getRound(id));
  } catch (err) {
    return fail(err);
  }
}
