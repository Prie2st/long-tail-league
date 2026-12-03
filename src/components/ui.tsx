"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Wallet } from "@wallet-standard/base";
import { connectWallet, onWalletsChange, solanaWallets, type Connected } from "@/lib/wallet";
import { GROUPS, type AssetView, type Group } from "@/lib/game";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="board text-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-lime text-sm font-black text-board">LT</span>
            Long Tail League
          </Link>
          <nav className="flex items-center gap-5 text-sm text-white/75">
            <Link href="/draft" className="hover:text-white">
              Draft
            </Link>
            <Link href="/round" className="hover:text-white">
              Live round
            </Link>
            <Link href="/#how" className="hidden hover:text-white sm:inline">
              How it works
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16">{children}</main>
      <footer className="border-t border-line py-6 text-center text-xs text-soft">
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-ink">
          Data by CoinGecko API
        </a>
        <span className="mx-2">·</span>Entries signed on Solana<span className="mx-2">·</span>Free to play. Not financial advice.
      </footer>
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden />;
}

export function GroupPill({ group }: { group: Group }) {
  return (
    <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white" style={{ background: GROUPS[group].color }}>
      {GROUPS[group].label}
    </span>
  );
}

export function AssetIcon({ a, size = 36 }: { a: Pick<AssetView, "image" | "symbol" | "group">; size?: number }) {
  return a.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={a.image} alt="" width={size} height={size} className="shrink-0 rounded-full bg-white" style={{ width: size, height: size }} />
  ) : (
    <span
      className="grid shrink-0 place-items-center rounded-full text-[10px] font-bold text-white"
      style={{ width: size, height: size, background: GROUPS[a.group].color }}
    >
      {a.symbol.slice(0, 3)}
    </span>
  );
}

export function Change({ v, className = "" }: { v: number | null; className?: string }) {
  if (v === null || v === undefined) return <span className={`num text-soft ${className}`}>–</span>;
  const cls = v > 0 ? "text-up" : v < 0 ? "text-down" : "text-soft";
  return <span className={`num font-semibold ${cls} ${className}`}>{`${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}%`}</span>;
}

/** Ticks every second; formats the time until `target` (unix seconds). */
export function useCountdown(target: number | null) {
  // Starts null so the server-rendered HTML and the first browser render match.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  if (!target || now === null) return "…";
  const s = Math.max(0, target - now);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(sec).padStart(2, "0")}s`;
}

export function ConnectButton({ onConnected, label = "Connect wallet", className = "" }: { onConnected: (c: Connected) => void; label?: string; className?: string }) {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setWallets(solanaWallets()), 0);
    const off = onWalletsChange(() => setWallets(solanaWallets()));
    return () => {
      clearTimeout(id);
      off();
    };
  }, []);

  const pick = async (w: Wallet) => {
    setOpen(false);
    setBusy(true);
    setError(null);
    try {
      onConnected(await connectWallet(w));
    } catch (e) {
      setError((e as Error).message || "Connection cancelled.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => (wallets.length === 1 ? pick(wallets[0]) : setOpen((o) => !o))}
        disabled={busy}
        className={`flex w-full items-center justify-center gap-2 rounded-xl bg-board px-5 py-3 font-semibold text-white hover:bg-black disabled:opacity-60 ${className}`}
      >
        {busy && <Spinner />}
        {label}
      </button>
      {open && (
        <div className="absolute inset-x-0 z-30 mt-2 rounded-xl border border-line bg-card p-2 shadow-xl">
          {wallets.length === 0 ? (
            <p className="p-3 text-sm text-soft">
              No Solana wallet found in this browser. Install{" "}
              <a className="underline" href="https://phantom.com" target="_blank" rel="noreferrer">
                Phantom
              </a>{" "}
              or Solflare, or open this page in your wallet app&apos;s browser.
            </p>
          ) : (
            wallets.map((w) => (
              <button key={w.name} type="button" onClick={() => pick(w)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-turf">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={w.icon} alt="" className="h-7 w-7 rounded-lg" />
                {w.name}
              </button>
            ))
          )}
        </div>
      )}
      {error && <p className="mt-2 text-center text-sm text-down">{error}</p>}
    </div>
  );
}
