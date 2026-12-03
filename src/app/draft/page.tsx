"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AssetIcon, Change, ConnectButton, GroupPill, Shell, Spinner, useCountdown } from "@/components/ui";
import {
  checkTeam,
  GROUPS,
  MAX_PER_GROUP,
  roundStart,
  shiftRound,
  shortAddr,
  TEAM_SIZE,
  todayRound,
  type AssetView,
  type Group,
  type RoundView,
} from "@/lib/game";
import { findEntry, useJson, type Board } from "@/lib/client";
import { signTransaction, type Connected } from "@/lib/wallet";

export default function DraftPage() {
  const round = useMemo(() => shiftRound(todayRound(), 1), []);
  const { data: rv, error: loadError } = useJson<RoundView>(`/api/round?id=${round}`, 60_000);
  const [wallet, setWallet] = useState<Connected | null>(null);
  const { data: board } = useJson<Board>(wallet ? `/api/leaderboard?id=${round}&w=${wallet.address}` : null);
  const [picks, setPicks] = useState<number[]>([]);
  const [captain, setCaptain] = useState<number | null>(null);
  const [filter, setFilter] = useState<Group | "all">("all");
  const [busy, setBusy] = useState<null | "build" | "sign" | "send">(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null); // signature
  const locksIn = useCountdown(roundStart(round));

  const existing = findEntry(board, wallet?.address ?? null);

  // If this wallet already entered, show that team (they can still change it before the lock).
  useEffect(() => {
    if (!existing) return;
    const id = setTimeout(() => {
      setPicks((p) => (p.length ? p : existing.picks));
      setCaptain((c) => (c !== null ? c : existing.captain));
    }, 0);
    return () => clearTimeout(id);
  }, [existing]);

  const assets = rv?.assets ?? [];
  const groups = [...new Set(assets.map((a) => a.group))] as Group[];
  const perGroup = (g: Group) => picks.filter((i) => assets[i]?.group === g).length;

  const toggle = (a: AssetView) => {
    setError(null);
    if (picks.includes(a.index)) {
      setPicks(picks.filter((i) => i !== a.index));
      if (captain === a.index) setCaptain(null);
      return;
    }
    if (picks.length >= TEAM_SIZE) return setError(`You already have ${TEAM_SIZE}. Remove one first.`);
    if (perGroup(a.group) >= MAX_PER_GROUP) return setError(`At most ${MAX_PER_GROUP} from ${GROUPS[a.group].label}.`);
    const next = [...picks, a.index];
    setPicks(next);
    if (captain === null && next.length === 1) setCaptain(a.index);
  };

  const ruleError = picks.length === TEAM_SIZE && captain !== null ? checkTeam(round, { picks, captain }) : null;
  const ready = picks.length === TEAM_SIZE && captain !== null && !ruleError;
  const changed = existing ? [...existing.picks].sort().join() !== [...picks].sort().join() || existing.captain !== captain : true;

  const submit = async () => {
    if (!wallet || !ready) return;
    setError(null);
    try {
      setBusy("build");
      const r = await (
        await fetch("/api/entry", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ wallet: wallet.address, round, picks, captain }),
        })
      ).json();
      if (r.error) throw new Error(r.error);
      setBusy("sign");
      const signed = await signTransaction(wallet, r.transaction);
      setBusy("send");
      const s = await (
        await fetch("/api/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ signedTransaction: signed }) })
      ).json();
      if (!s.ok) throw new Error(s.error ?? "Your entry didn't go through.");
      setDone(s.signature);
    } catch (e) {
      const m = (e as Error).message || "";
      setError(/reject|cancel|denied|declined/i.test(m) ? "You cancelled in your wallet. Nothing was sent." : m);
    } finally {
      setBusy(null);
    }
  };

  if (done) {
    const team = picks.map((i) => assets[i]?.symbol).join(", ");
    const share = `I'm in tomorrow's Long Tail League round (${rv?.theme.name}): ${team}. Captain: ${captain !== null ? assets[captain]?.symbol : ""}. Free fantasy for stocks, memes, gold & AI on Solana.`;
    return (
      <Shell>
        <div className="mx-auto mt-12 max-w-lg rounded-3xl border border-line bg-card p-8 text-center">
          <div className="pop mx-auto grid h-20 w-20 place-items-center rounded-full bg-lime text-4xl font-black text-board">✓</div>
          <h1 className="mt-5 text-2xl font-black">You&apos;re in!</h1>
          <p className="mt-1 text-soft">
            Round {round} · {rv?.theme.name} starts in {locksIn}.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            {picks.map((i) => (
              <div key={i} className="relative">
                <AssetIcon a={assets[i]} size={44} />
                {i === captain && <span className="absolute -right-1 -top-1 rounded-full bg-lime px-1 text-[10px] font-black text-board">C</span>}
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <a
              href={`https://x.com/intent/post?text=${encodeURIComponent(share)}&url=${encodeURIComponent(typeof window !== "undefined" ? window.location.origin : "")}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-board px-4 py-2.5 text-sm font-semibold text-white"
            >
              Share on X
            </a>
            <a href={`https://solscan.io/tx/${done}`} target="_blank" rel="noreferrer" className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold">
              Your entry on Solscan
            </a>
            <Link href="/round" className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold">
              Watch today&apos;s round
            </Link>
          </div>
          <p className="mt-6 text-xs text-soft">You can change your team any time before the round starts. Your last entry counts.</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="flex flex-wrap items-end justify-between gap-4 pt-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-soft">Draft · Round {round}</p>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">{rv?.theme.name ?? "Loading…"}</h1>
          <p className="mt-1 text-soft">{rv?.theme.tagline}</p>
        </div>
        <div className="board rounded-2xl px-5 py-3 text-white">
          <p className="text-xs uppercase tracking-widest text-white/60">Locks in</p>
          <p className="num text-2xl font-black text-lime">{locksIn}</p>
        </div>
      </div>

      {loadError && <p className="mt-6 rounded-xl bg-white p-4 text-down">{loadError}</p>}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="flex flex-wrap gap-2">
            {(["all", ...groups] as const).map((g) => (
              <button
                key={g}
                onClick={() => setFilter(g)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${filter === g ? "bg-board text-white" : "bg-card text-soft hover:text-ink"}`}
              >
                {g === "all" ? "All" : `${GROUPS[g].label} ${perGroup(g) ? `(${perGroup(g)})` : ""}`}
              </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {!rv &&
              Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-card" />)}
            {assets
              .filter((a) => filter === "all" || a.group === filter)
              .map((a) => {
                const on = picks.includes(a.index);
                const blocked = !on && (picks.length >= TEAM_SIZE || perGroup(a.group) >= MAX_PER_GROUP);
                return (
                  <button
                    key={a.id}
                    onClick={() => toggle(a)}
                    aria-pressed={on}
                    className={`relative rounded-2xl border bg-card p-3.5 text-left transition ${
                      on ? "border-board ring-2 ring-board" : blocked ? "border-line opacity-50" : "border-line hover:-translate-y-0.5 hover:shadow-md"
                    }`}
                  >
                    {on && <span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-lime text-xs font-black text-board">✓</span>}
                    <div className="flex items-center gap-2.5">
                      <AssetIcon a={a} />
                      <div className="min-w-0">
                        <p className="truncate font-bold">{a.symbol}</p>
                        <p className="truncate text-xs text-soft">{a.name}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <GroupPill group={a.group} />
                      <span className="text-xs">
                        <span className="text-soft">24h </span>
                        <Change v={a.change24h} />
                      </span>
                    </div>
                  </button>
                );
              })}
          </div>
          <p className="mt-4 text-xs text-soft">
            24h moves shown for reference only. Your score counts from the round start (midnight UTC) to the end.
          </p>
        </div>

        <aside className="lg:sticky lg:top-4">
          <div className="rounded-3xl border border-line bg-card p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-black">Your team</h2>
              <span className="num text-sm text-soft">
                {picks.length}/{TEAM_SIZE}
              </span>
            </div>
            <ul className="mt-3 space-y-2">
              {Array.from({ length: TEAM_SIZE }).map((_, slot) => {
                const i = picks[slot];
                const a = i !== undefined ? assets[i] : null;
                return (
                  <li key={slot} className={`flex items-center gap-3 rounded-xl px-2.5 py-2 ${a ? "bg-turf" : "border border-dashed border-line"}`}>
                    {a ? (
                      <>
                        <AssetIcon a={a} size={30} />
                        <span className="flex-1 font-semibold">{a.symbol}</span>
                        <button
                          onClick={() => setCaptain(a.index)}
                          className={`rounded-lg px-2 py-1 text-xs font-bold ${captain === a.index ? "bg-lime text-board" : "bg-card text-soft hover:text-ink"}`}
                          title="Captain counts twice"
                        >
                          {captain === a.index ? "Captain ×2" : "Make captain"}
                        </button>
                        <button onClick={() => toggle(a)} className="px-1 text-soft hover:text-down" aria-label={`Remove ${a.symbol}`}>
                          ×
                        </button>
                      </>
                    ) : (
                      <span className="py-1.5 text-sm text-soft">Empty slot</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-soft">
              Max {MAX_PER_GROUP} from one group. Your captain counts twice.
            </p>

            {existing && !changed && (
              <p className="mt-4 rounded-xl bg-lime/40 px-3 py-2 text-sm font-medium">This is your entry for round {round}. Change it any time before the lock.</p>
            )}
            {error && <p className="mt-3 text-sm text-down">{error}</p>}
            {ruleError && <p className="mt-3 text-sm text-down">{ruleError}</p>}

            <div className="mt-4">
              {!wallet ? (
                <ConnectButton onConnected={setWallet} label={ready ? "Connect wallet to enter" : "Connect wallet"} />
              ) : (
                <button
                  onClick={submit}
                  disabled={!ready || busy !== null || (existing && !changed)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime px-5 py-3.5 text-lg font-black text-board disabled:opacity-50"
                >
                  {busy && <Spinner />}
                  {busy === "build"
                    ? "Preparing…"
                    : busy === "sign"
                      ? "Approve in your wallet…"
                      : busy === "send"
                        ? "Locking it in on Solana…"
                        : existing
                          ? "Update my entry"
                          : ready
                            ? "Enter the round"
                            : `Pick ${TEAM_SIZE - picks.length} more${captain === null && picks.length ? " + captain" : ""}`}
                </button>
              )}
              {wallet && <p className="mt-2 text-center font-mono text-xs text-soft">{shortAddr(wallet.address)}</p>}
            </div>
            <p className="mt-3 text-center text-xs text-soft">Free to play. Signing costs a fraction of a cent in Solana network fees.</p>
          </div>
        </aside>
      </div>
    </Shell>
  );
}
