// POST /api/entry { wallet, round, picks, captain } → an unsigned entry transaction to sign.
import { buildEntryTx } from "@/lib/chain";
import { fail } from "@/lib/http";
import { ROUND_RE, statusOf } from "@/lib/game";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function POST(request: Request) {
  try {
    const b = (await request.json()) as { wallet?: string; round?: string; picks?: number[]; captain?: number };
    if (!BASE58.test(b.wallet ?? "")) return Response.json({ error: "Connect a wallet first." }, { status: 400 });
    if (!ROUND_RE.test(b.round ?? "")) return Response.json({ error: "Invalid round." }, { status: 400 });
    if (statusOf(b.round!) !== "upcoming") return Response.json({ error: "This round has already started. Draft for the next one." }, { status: 400 });
    const transaction = await buildEntryTx(b.wallet!, b.round!, { picks: b.picks ?? [], captain: Number(b.captain) });
    return Response.json({ transaction });
  } catch (err) {
    return fail(err);
  }
}
