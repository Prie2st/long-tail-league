// GET /api/leaderboard?id=2026-12-04 → entries read from Solana, scored with CoinGecko prices.
import { getLeaderboard } from "@/lib/league";
import { fail } from "@/lib/http";
import { ROUND_RE, todayRound } from "@/lib/game";

export const maxDuration = 60;

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? todayRound();
  if (!ROUND_RE.test(id)) return Response.json({ error: "Invalid round." }, { status: 400 });
  try {
    const { view, roundView } = await getLeaderboard(id);
    return Response.json({ ...view, roundView });
  } catch (err) {
    return fail(err);
  }
}
