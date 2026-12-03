"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AssetIcon, Change, Shell, useCountdown } from "@/components/ui";
import { GROUPS, shiftRound, shortAddr, themeFor, todayRound, roundStart, UNIVERSE, MAX_PER_GROUP, TEAM_SIZE, pct, type Group } from "@/lib/game";
import { useJson, type Board } from "@/lib/client";

export default function Home() {
  const today = useMemo(() => todayRound(), []);
  const next = shiftRound(today, 1);
  const nextTheme = themeFor(next);
  const { data: live } = useJson<Board>(`/api/leaderboard?id=${today}`, 30_000);
  const locksIn = useCountdown(roundStart(next));

  const movers = live ? [...live.roundView.assets].filter((a) => a.returnPct !== null).sort((a, b) => b.returnPct! - a.returnPct!) : [];
  const groupsInNext = [...new Set(nextTheme.assets.map((id) => UNIVERSE[id]))] as Group[];

  return (
    <Shell>
      <section className="grid gap-8 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-14">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-soft">Free daily fantasy · on Solana</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-balance sm:text-6xl">
            Draft Tesla, BONK and gold <span className="rounded-lg bg-lime px-2">in one team.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-soft text-pretty">
            Every day is a new round. Pick {TEAM_SIZE} from tokenized stocks, Solana meme coins, gold and AI tokens, choose a captain, and see
            who reads the market best over 24 hours. Free to play. Your entry is signed on Solana, so nobody can change a team after the
            prices move.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/draft" className="rounded-xl bg-board px-6 py-3.5 text-lg font-semibold text-white hover:bg-black">
              Draft your team
            </Link>
            <Link href="/round" className="rounded-xl border border-line bg-card px-6 py-3.5 text-lg font-semibold hover:bg-white">
              Watch the live round
            </Link>
          </div>
        </div>

        <div className="board rounded-3xl p-6 text-white shadow-2xl">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-widest text-lime">Next round · {next}</p>
            <p className="num text-sm text-white/70">Locks in {locksIn}</p>
          </div>
          <h2 className="mt-2 text-3xl font-black">{nextTheme.name}</h2>
          <p className="mt-1 text-white/70">{nextTheme.tagline}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {groupsInNext.map((g) => (
              <span key={g} className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: GROUPS[g].color }}>
                {GROUPS[g].label} · {nextTheme.assets.filter((id) => UNIVERSE[id] === g).length}
              </span>
            ))}
          </div>
          <Link href="/draft" className="mt-6 block rounded-xl bg-lime px-5 py-3 text-center font-bold text-board hover:brightness-95">
            Pick your {TEAM_SIZE} →
          </Link>
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-line bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Live now: {live?.roundView.theme.name ?? "…"}</h2>
            <Link href="/round" className="text-sm text-soft underline">
              Full round
            </Link>
          </div>
          <p className="mt-1 text-sm text-soft">How today&apos;s pool has moved since midnight UTC.</p>
          <ul className="mt-4 space-y-2">
            {movers.length === 0 && <li className="text-sm text-soft">Loading prices…</li>}
            {[...movers.slice(0, 3), ...movers.slice(-2)].map((a, i) => (
              <li key={a.id} className={`flex items-center gap-3 ${i === 3 ? "border-t border-line pt-2" : ""}`}>
                <AssetIcon a={a} size={28} />
                <span className="flex-1 font-medium">
                  {a.symbol} <span className="text-sm font-normal text-soft">{a.name}</span>
                </span>
                <Change v={a.returnPct} />
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-line bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Leaderboard</h2>
            <span className="text-sm text-soft">{live ? `${live.entries.length} players` : ""}</span>
          </div>
          {live && live.entries.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-turf p-4 text-sm text-soft">
              Nobody entered today&apos;s round. The best possible team would be at <Change v={live.best.scorePct} />. Draft for tomorrow and get on
              the board first.
            </div>
          ) : (
            <ol className="mt-4 space-y-2">
              {live?.entries.slice(0, 5).map((e) => (
                <li key={e.wallet} className="flex items-center gap-3">
                  <span className="num w-6 text-center font-bold">{e.rank ?? "–"}</span>
                  <span className="font-mono text-sm">{shortAddr(e.wallet)}</span>
                  <span className="flex flex-1 -space-x-2">
                    {e.picks.map((i) => {
                      const a = live.roundView.assets[i];
                      return <AssetIcon key={i} a={a} size={22} />;
                    })}
                  </span>
                  <span className="num font-semibold">{pct(e.scorePct)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section id="how" className="mt-14">
        <h2 className="text-2xl font-black">How it works</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-4">
          {[
            ["1. Draft", `Each day has a theme and a pool of about 20 assets. Pick ${TEAM_SIZE}, at most ${MAX_PER_GROUP} from one group.`],
            ["2. Captain", "Your captain counts twice. Pick the one you believe in most."],
            ["3. Lock", "Sign your entry with any Solana wallet before midnight UTC. It costs a fraction of a cent in network fees, nothing else."],
            ["4. Score", "Your score is your team's average move over the 24-hour round, priced by CoinGecko. Highest score wins the day."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-line bg-card p-5">
              <p className="font-bold">{t}</p>
              <p className="mt-1.5 text-sm text-soft">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-3xl text-sm text-soft">
          Why it&apos;s fair: every entry is a Solana transaction sent to that round&apos;s own address, with your picks in a memo. The
          leaderboard is rebuilt from the chain, and only entries Solana confirmed before the round started count. Anyone can check them on
          Solscan.
        </p>
      </section>
    </Shell>
  );
}
