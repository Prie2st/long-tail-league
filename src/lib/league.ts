// Builds rounds and leaderboards from CoinGecko prices and Solana entries.

import "server-only";
import { markets, priceAt } from "./coingecko";
import { roundAddress, roundEntries } from "./chain";
import {
  roundEnd,
  roundStart,
  scoreTeam,
  statusOf,
  themeFor,
  UNIVERSE,
  TEAM_SIZE,
  MAX_PER_GROUP,
  type AssetView,
  type EntryView,
  type LeaderboardView,
  type Picks,
  type RoundView,
} from "./game";

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export async function getRound(round: string): Promise<RoundView> {
  const theme = themeFor(round);
  const status = statusOf(round);
  const start = roundStart(round);
  const end = roundEnd(round);
  const live = await markets(theme.assets);

  // Start prices once the round has begun; end prices once it's over (latest while live).
  const startPrices = status === "upcoming" ? theme.assets.map(() => null) : await mapLimit(theme.assets, 6, (id) => priceAt(id, start).catch(() => null));
  const endPrices =
    status === "final" ? await mapLimit(theme.assets, 6, (id) => priceAt(id, end).catch(() => null)) : theme.assets.map((id) => live.get(id)?.price ?? null);

  const assets: AssetView[] = theme.assets.map((id, index) => {
    const m = live.get(id);
    const s = startPrices[index];
    const e = status === "upcoming" ? null : endPrices[index];
    return {
      index,
      id,
      group: UNIVERSE[id],
      symbol: m?.symbol ?? id,
      name: m?.name ?? id,
      image: m?.image ?? null,
      price: m?.price ?? null,
      change24h: m?.change24h ?? null,
      startPrice: s,
      endPrice: e,
      returnPct: s && e ? (e / s - 1) * 100 : null,
    };
  });

  return {
    round,
    theme: { key: theme.key, name: theme.name, tagline: theme.tagline },
    status,
    startsAt: start,
    endsAt: end,
    address: roundAddress(round).toBase58(),
    assets,
    updatedAt: Date.now(),
  };
}

/** The best team anyone could have picked, in hindsight (respecting the group limit). */
function bestTeam(r: RoundView): Picks & { scorePct: number | null } {
  const ranked = r.assets.filter((a) => a.returnPct !== null).sort((a, b) => b.returnPct! - a.returnPct!);
  const picks: number[] = [];
  const perGroup: Record<string, number> = {};
  for (const a of ranked) {
    if (picks.length === TEAM_SIZE) break;
    if ((perGroup[a.group] ?? 0) >= MAX_PER_GROUP) continue;
    perGroup[a.group] = (perGroup[a.group] ?? 0) + 1;
    picks.push(a.index);
  }
  if (picks.length < TEAM_SIZE) return { picks, captain: picks[0] ?? 0, scorePct: null };
  const returns = r.assets.map((a) => (a.returnPct === null ? null : a.returnPct / 100));
  return { picks, captain: picks[0], scorePct: scoreTeam({ picks, captain: picks[0] }, returns) };
}

export async function getLeaderboard(round: string): Promise<{ view: LeaderboardView; roundView: RoundView }> {
  const [roundView, entries] = await Promise.all([getRound(round), roundEntries(round)]);
  const returns = roundView.assets.map((a) => (a.returnPct === null ? null : a.returnPct / 100));
  const scored: EntryView[] = entries.map((e) => ({ ...e, scorePct: roundView.status === "upcoming" ? null : scoreTeam(e, returns), rank: null }));
  scored.sort((a, b) => (b.scorePct ?? -Infinity) - (a.scorePct ?? -Infinity) || a.time - b.time);
  let rank = 0;
  let prev: number | null = NaN;
  scored.forEach((e, i) => {
    if (e.scorePct === null) return;
    if (e.scorePct !== prev) rank = i + 1;
    prev = e.scorePct;
    e.rank = rank;
  });
  return {
    view: { round, status: roundView.status, entries: scored, best: bestTeam(roundView) },
    roundView,
  };
}
