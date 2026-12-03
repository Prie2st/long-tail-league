"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AssetIcon, Change, ConnectButton, GroupPill, Shell, useCountdown } from "@/components/ui";
import { ROUND_RE, shiftRound, shortAddr, todayRound, pct, statusOf } from "@/lib/game";
import { findEntry, useJson, type Board } from "@/lib/client";
import type { Connected } from "@/lib/wallet";

export default function RoundPage() {
  return (
    <Suspense fallback={null}>
      <RoundView />
    </Suspense>
  );
}

function RoundView() {
  const params = useSearchParams();
  const today = useMemo(() => todayRound(), []);
  const asked = params.get("id");
  const round = asked && ROUND_RE.test(asked) ? asked : today;
  const live = statusOf(round) === "live";
  const { data: b, error } = useJson<Board>(`/api/leaderboard?id=${round}`, live ? 30_000 : 0);
  const [wallet, setWallet] = useState<Connected | null>(null);
  const [tab, setTab] = useState<"board" | "assets">("board");
  const endsIn = useCountdown(b ? b.roundView.endsAt : null);
  const startsIn = useCountdown(b ? b.roundView.startsAt : null);

  const rv = b?.roundView;
  const mine = findEntry(b, wallet?.address ?? null);
  const assetsByReturn = rv ? [...rv.assets].sort((x, y) => (y.returnPct ?? -1e9) - (x.returnPct ?? -1e9)) : [];
  const canGoNext = shiftRound(round, 1) <= shiftRound(today, 1);

  const share =
    mine && rv && mine.rank
      ? `I'm #${mine.rank} of ${b!.entries.length} in Long Tail League "${rv.theme.name}" (${pct(mine.scorePct)}). Free daily fantasy for stocks, memes, gold & AI on Solana.`
      : null;

  return (
    <Shell>
      <div className="flex items-center justify-between pt-6 text-sm">
        <Link href={`/round?id=${shiftRound(round, -1)}`} className="rounded-lg px-2 py-1 text-soft hover:bg-card hover:text-ink">
          ← {shiftRound(round, -1)}
        </Link>
        {canGoNext ? (
          <Link href={`/round?id=${shiftRound(round, 1)}`} className="rounded-lg px-2 py-1 text-soft hover:bg-card hover:text-ink">
            {shiftRound(round, 1)} →
          </Link>
        ) : (
          <span />
        )}
      </div>

      <div className="board mt-2 rounded-3xl p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-lime">
              Round {round} ·{" "}
              {rv?.status === "live" ? "Live" : rv?.status === "final" ? "Final" : rv?.status === "upcoming" ? "Open for entries" : "…"}
            </p>
            <h1 className="mt-1 text-3xl font-black sm:text-4xl">{rv?.theme.name ?? "Loading…"}</h1>
            <p className="mt-1 text-white/70">{rv?.theme.tagline}</p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-widest text-white/60">
              {rv?.status === "live" ? "Ends in" : rv?.status === "upcoming" ? "Starts in" : "Players"}
            </p>
            <p className="num text-3xl font-black text-lime">{rv?.status === "live" ? endsIn : rv?.status === "upcoming" ? startsIn : b?.entries.length ?? "…"}</p>
          </div>
        </div>
        {rv && (
          <a
            href={`https://solscan.io/account/${rv.address}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-block font-mono text-xs text-white/50 underline decoration-dotted hover:text-white"
          >
            Round address on Solana: {shortAddr(rv.address)}
          </a>
        )}
      </div>

      {error && <p className="mt-4 rounded-xl bg-card p-4 text-down">{error}</p>}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="flex gap-2">
            {(
              [
                ["board", `Leaderboard${b ? ` (${b.entries.length})` : ""}`],
                ["assets", "Assets"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === k ? "bg-board text-white" : "bg-card text-soft hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "board" ? (
            <div className="mt-4 overflow-hidden rounded-3xl border border-line bg-card">
              {!b && <p className="p-6 text-soft">Reading entries from Solana…</p>}
              {b && b.entries.length === 0 && (
                <div className="p-6 text-soft">
                  <p className="font-semibold text-ink">No entries for this round.</p>
                  <p className="mt-1 text-sm">
                    {rv?.status === "upcoming" ? "Be the first: " : "Draft for the next round: "}
                    <Link href="/draft" className="underline">
                      pick your team
                    </Link>
                    .
                  </p>
                </div>
              )}
              <ol>
                {b?.entries.map((e) => {
                  const me = e.wallet === wallet?.address;
                  return (
                    <li key={e.wallet} className={`flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 ${me ? "bg-lime/30" : ""}`}>
                      <span className="num w-8 text-center text-lg font-black">{e.rank ?? "–"}</span>
                      <a
                        href={`https://solscan.io/tx/${e.signature}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-24 font-mono text-sm underline decoration-dotted"
                        title="View this entry on Solscan"
                      >
                        {me ? "You" : shortAddr(e.wallet)}
                      </a>
                      <span className="flex flex-1 flex-wrap gap-1.5">
                        {e.picks.map((i) => {
                          const a = rv?.assets[i];
                          if (!a) return null;
                          return (
                            <span key={i} className="flex items-center gap-1 rounded-full bg-turf py-0.5 pl-0.5 pr-2 text-xs font-semibold" title={`${a.name}: ${pct(a.returnPct)}`}>
                              <AssetIcon a={a} size={18} />
                              {a.symbol}
                              {i === e.captain && <span className="rounded bg-lime px-1 text-[9px] font-black text-board">C</span>}
                            </span>
                          );
                        })}
                      </span>
                      <span className="w-20 text-right">
                        <Change v={e.scorePct} />
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="mt-4 overflow-hidden rounded-3xl border border-line bg-card">
              <table className="w-full text-sm">
                <thead className="bg-turf text-left text-xs uppercase tracking-wide text-soft">
                  <tr>
                    <th className="px-4 py-2.5">Asset</th>
                    <th className="px-4 py-2.5">Group</th>
                    <th className="px-4 py-2.5 text-right">Start</th>
                    <th className="px-4 py-2.5 text-right">{rv?.status === "final" ? "End" : "Now"}</th>
                    <th className="px-4 py-2.5 text-right">Round</th>
                  </tr>
                </thead>
                <tbody>
                  {assetsByReturn.map((a) => (
                    <tr key={a.id} className="border-t border-line">
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2.5">
                          <AssetIcon a={a} size={26} />
                          <span>
                            <span className="font-semibold">{a.symbol}</span> <span className="text-soft">{a.name}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <GroupPill group={a.group} />
                      </td>
                      <td className="num px-4 py-2.5 text-right text-soft">{fmtPrice(a.startPrice)}</td>
                      <td className="num px-4 py-2.5 text-right">{fmtPrice(a.endPrice ?? a.price)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Change v={a.returnPct} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-line bg-card p-5">
            <h2 className="font-black">Your entry</h2>
            {!wallet ? (
              <div className="mt-3">
                <ConnectButton onConnected={setWallet} label="Connect to find your team" />
              </div>
            ) : mine ? (
              <div className="mt-3">
                <p className="num text-3xl font-black">
                  {mine.rank ? `#${mine.rank}` : "In"} <span className="text-lg font-semibold text-soft">of {b?.entries.length}</span>
                </p>
                <p className="mt-1">
                  Score <Change v={mine.scorePct} />
                </p>
                {share && (
                  <a
                    href={`https://x.com/intent/post?text=${encodeURIComponent(share)}&url=${encodeURIComponent(window.location.href)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block rounded-xl bg-board px-4 py-2 text-sm font-semibold text-white"
                  >
                    Share my result
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-soft">
                No entry from {shortAddr(wallet.address)} in this round.{" "}
                <Link href="/draft" className="underline">
                  Draft for the next one
                </Link>
                .
              </p>
            )}
          </div>

          {rv && rv.status !== "upcoming" && b?.best.scorePct !== null && b && (
            <div className="rounded-3xl border border-line bg-card p-5">
              <h2 className="font-black">The perfect team</h2>
              <p className="mt-1 text-sm text-soft">Best possible picks in hindsight{rv.status === "live" ? ", so far" : ""}:</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {b.best.picks.map((i) => (
                  <span key={i} className="flex items-center gap-1 rounded-full bg-turf py-0.5 pl-0.5 pr-2 text-xs font-semibold">
                    <AssetIcon a={rv.assets[i]} size={18} />
                    {rv.assets[i].symbol}
                    {i === b.best.captain && <span className="rounded bg-lime px-1 text-[9px] font-black text-board">C</span>}
                  </span>
                ))}
              </div>
              <p className="mt-3">
                Would score <Change v={b.best.scorePct} />
              </p>
            </div>
          )}

          <div className="rounded-3xl border border-line bg-card p-5 text-sm text-soft">
            <p className="font-semibold text-ink">How scoring works</p>
            <p className="mt-1">
              Prices from CoinGecko at midnight UTC (start) and the next midnight (end). Your score is the average move of your 5 picks, with your
              captain counted twice. Only entries confirmed on Solana before the start count; click any player to check theirs.
            </p>
          </div>
        </aside>
      </div>
    </Shell>
  );
}

function fmtPrice(p: number | null) {
  if (p === null || p === undefined) return "–";
  if (p >= 1000) return "$" + p.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (p >= 1) return "$" + p.toFixed(2);
  if (p >= 0.01) return "$" + p.toFixed(4);
  return "$" + p.toPrecision(3);
}
