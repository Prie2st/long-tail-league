// Entries live on Solana. Each entry is a tiny transaction from the player's wallet:
//   1. a 0-lamport transfer to the round's address (so every entry for a round is
//      listed under that one address), and
//   2. a memo with the picks, e.g. "LTL1|2026-12-04|0.11.20.3.7|c11".
// The leaderboard is rebuilt from the chain: no database, nothing anyone can edit,
// and an entry only counts if Solana confirmed it before the round started.

import "server-only";
import { ComputeBudgetProgram, Connection, PublicKey, SystemProgram, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { checkTeam, decodeEntry, encodeEntry, roundStart, type Picks } from "./game";
import { ApiError } from "./coingecko";

const RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const conn = () => new Connection(RPC, "confirmed");
const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const PRIORITY_MICROLAMPORTS = 20_000;
const CU_LIMIT = 60_000;

/** Deterministic per-round address. It's off-curve (no private key), so it can only ever be a label. */
export function roundAddress(round: string): PublicKey {
  return PublicKey.findProgramAddressSync([Buffer.from("ltl"), Buffer.from(round)], MEMO_PROGRAM)[0];
}

export async function buildEntryTx(wallet: string, round: string, p: Picks) {
  const err = checkTeam(round, p);
  if (err) throw new ApiError(400, err);
  const payer = new PublicKey(wallet);
  const { blockhash } = await conn().getLatestBlockhash("confirmed");
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRIORITY_MICROLAMPORTS }),
    SystemProgram.transfer({ fromPubkey: payer, toPubkey: roundAddress(round), lamports: 0 }),
    new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: payer, isSigner: true, isWritable: false }], data: Buffer.from(encodeEntry(round, p)) }),
  ];
  const tx = new VersionedTransaction(new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message());
  return Buffer.from(tx.serialize()).toString("base64");
}

/** Send a signed transaction and wait for confirmation. */
export async function sendAndConfirm(signedBase64: string): Promise<{ ok: boolean; signature: string; error?: string }> {
  const c = conn();
  const bytes = Buffer.from(signedBase64, "base64");
  const tx = VersionedTransaction.deserialize(bytes);
  const signature = await c.sendRawTransaction(bytes, { skipPreflight: false, maxRetries: 5 });
  const { lastValidBlockHeight } = await c.getLatestBlockhash("confirmed");
  try {
    const r = await c.confirmTransaction({ signature, blockhash: tx.message.recentBlockhash, lastValidBlockHeight: lastValidBlockHeight + 150 }, "confirmed");
    if (r.value.err) return { ok: false, signature, error: "Solana rejected the entry." };
    return { ok: true, signature };
  } catch {
    return { ok: false, signature, error: "The network didn't confirm your entry in time. Check again in a minute before re-entering." };
  }
}

export type ChainEntry = { wallet: string; signature: string; time: number } & Picks;

// Confirmed transactions never change: cache parsed entries forever.
const txCache = new Map<string, ChainEntry | null>();
const listCache = new Map<string, { at: number; entries: ChainEntry[] }>();

function memoFromLogs(logs: string[] | null | undefined): string | null {
  for (const l of logs ?? []) {
    const m = /^Program log: Memo \(len \d+\): "(.*)"$/.exec(l);
    if (m) return m[1].replace(/\\"/g, '"');
  }
  return null;
}

/**
 * All valid entries for a round: confirmed before the round started, well-formed,
 * a legal team; one per wallet (their last entry before the lock counts).
 */
export async function roundEntries(round: string): Promise<ChainEntry[]> {
  const cached = listCache.get(round);
  const lockedAndCached = cached && Date.now() / 1000 > roundStart(round) + 120;
  if (cached && (lockedAndCached || Date.now() - cached.at < 20_000)) return cached.entries;

  const c = conn();
  const start = roundStart(round);
  const sigs = await c.getSignaturesForAddress(roundAddress(round), { limit: 1000 }, "confirmed");
  const candidates = sigs.filter((s) => !s.err && s.blockTime && s.blockTime < start);

  const missing = candidates.filter((s) => !txCache.has(s.signature));
  // Fetch in small batches to stay inside public RPC limits.
  for (let i = 0; i < missing.length; i += 5) {
    await Promise.all(
      missing.slice(i, i + 5).map(async (s) => {
        try {
          const tx = await c.getTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
          const memo = memoFromLogs(tx?.meta?.logMessages);
          const decoded = memo ? decodeEntry(memo) : null;
          const wallet = tx?.transaction.message.staticAccountKeys[0]?.toBase58();
          if (!tx || !decoded || !wallet || decoded.round !== round || checkTeam(round, decoded)) {
            txCache.set(s.signature, null);
            return;
          }
          txCache.set(s.signature, { wallet, signature: s.signature, time: tx.blockTime ?? s.blockTime!, picks: decoded.picks, captain: decoded.captain });
        } catch {
          // leave uncached; retried on the next request
        }
      }),
    );
  }

  const latest = new Map<string, ChainEntry>();
  for (const s of candidates) {
    const e = txCache.get(s.signature);
    if (!e) continue;
    const prev = latest.get(e.wallet);
    if (!prev || e.time > prev.time) latest.set(e.wallet, e);
  }
  const entries = [...latest.values()];
  listCache.set(round, { at: Date.now(), entries });
  return entries;
}
