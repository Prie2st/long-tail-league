// POST /api/send { signedTransaction } → submits the signed entry and waits for confirmation.
import { sendAndConfirm } from "@/lib/chain";
import { fail } from "@/lib/http";

export const maxDuration = 90;

export async function POST(request: Request) {
  try {
    const { signedTransaction } = (await request.json()) as { signedTransaction?: string };
    if (!signedTransaction) return Response.json({ error: "Missing transaction." }, { status: 400 });
    return Response.json(await sendAndConfirm(signedTransaction));
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/insufficient|0x1\b|no record of a prior credit/i.test(m))
      return Response.json({ ok: false, error: "Your wallet needs a little SOL (about $0.01) to pay the network fee for your entry." });
    return fail(err);
  }
}
