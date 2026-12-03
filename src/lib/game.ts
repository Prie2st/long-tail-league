// Long Tail League: the rules of the game. Shared by browser and server.
//
// Every day (UTC) is a round with a theme and a pool of ~20 assets drawn from the
// long tail CoinGecko covers: tokenized stocks, Solana meme coins, tokenized gold
// and silver, AI tokens and Solana blue chips. You draft 5, pick a captain (counts
// twice), and your score is the average % move of your team over the round.
// Entries are signed on Solana before the round starts, so nobody can change a
// team after seeing prices.

export type Group = "stocks" | "memes" | "metals" | "ai" | "solana" | "majors";

export const GROUPS: Record<Group, { label: string; color: string }> = {
  stocks: { label: "Stocks", color: "#2563eb" },
  memes: { label: "Memes", color: "#db2777" },
  metals: { label: "Gold & Silver", color: "#b7791f" },
  ai: { label: "AI", color: "#7c3aed" },
  solana: { label: "Solana", color: "#059669" },
  majors: { label: "Majors", color: "#475569" },
};

// CoinGecko coin IDs (all verified against /coins/markets).
export const UNIVERSE: Record<string, Group> = {
  "nvidia-xstock": "stocks",
  "tesla-xstock": "stocks",
  "apple-xstock": "stocks",
  "alphabet-xstock": "stocks",
  "microstrategy-xstock": "stocks",
  "circle-xstock": "stocks",
  "spacex-xstocks": "stocks",
  "anthropic-xstock": "stocks",
  "sp500-xstock": "stocks",
  "nasdaq-xstock": "stocks",
  bonk: "memes",
  dogwifcoin: "memes",
  "pudgy-penguins": "memes",
  "official-trump": "memes",
  fartcoin: "memes",
  popcat: "memes",
  "peanut-the-squirrel": "memes",
  "book-of-meme": "memes",
  "useless-3": "memes",
  "moo-deng": "memes",
  "tether-gold": "metals",
  "pax-gold": "metals",
  "kinesis-gold": "metals",
  "kinesis-silver": "metals",
  "fetch-ai": "ai",
  "virtual-protocol": "ai",
  "venice-token": "ai",
  bittensor: "ai",
  "render-token": "ai",
  "ai-rig-complex": "ai",
  elizaos: "ai",
  solana: "solana",
  "jupiter-exchange-solana": "solana",
  "jito-governance-token": "solana",
  raydium: "solana",
  "pyth-network": "solana",
  helium: "solana",
  orca: "solana",
  "drift-protocol": "solana",
  bitcoin: "majors",
  ethereum: "majors",
};

export type Theme = { key: string; name: string; tagline: string; assets: string[] };

// Order matters: a round's pool index is stored on-chain in each entry.
// Never reorder or edit an existing theme's assets; add new themes at the end.
export const THEMES: Theme[] = [
  {
    key: "stocks-vs-memes",
    name: "Stocks vs Memes",
    tagline: "Wall Street on Solana against the meme coins. Who moves more in a day?",
    assets: [
      "nvidia-xstock", "tesla-xstock", "apple-xstock", "alphabet-xstock", "microstrategy-xstock",
      "circle-xstock", "spacex-xstocks", "anthropic-xstock", "sp500-xstock", "nasdaq-xstock",
      "bonk", "dogwifcoin", "pudgy-penguins", "official-trump", "fartcoin",
      "popcat", "peanut-the-squirrel", "book-of-meme", "useless-3", "moo-deng",
    ],
  },
  {
    key: "safe-havens-vs-ai",
    name: "Safe Havens vs AI",
    tagline: "Gold, silver and Bitcoin against the AI trade.",
    assets: [
      "tether-gold", "pax-gold", "kinesis-gold", "kinesis-silver", "bitcoin", "ethereum",
      "fetch-ai", "virtual-protocol", "venice-token", "bittensor", "render-token", "ai-rig-complex", "elizaos",
      "nvidia-xstock", "anthropic-xstock", "spacex-xstocks",
    ],
  },
  {
    key: "solana-all-stars",
    name: "Solana All-Stars",
    tagline: "The tokens that run Solana, and the memes that made it famous.",
    assets: [
      "solana", "jupiter-exchange-solana", "jito-governance-token", "raydium", "pyth-network", "helium", "orca", "drift-protocol",
      "bonk", "dogwifcoin", "pudgy-penguins", "official-trump", "fartcoin", "popcat", "useless-3", "render-token",
    ],
  },
  {
    key: "long-tail-mix",
    name: "Long Tail Mix",
    tagline: "A bit of everything: stocks, memes, gold, AI and Solana.",
    assets: [
      "nvidia-xstock", "tesla-xstock", "circle-xstock", "spacex-xstocks",
      "bonk", "pudgy-penguins", "fartcoin", "moo-deng",
      "pax-gold", "kinesis-silver",
      "bittensor", "virtual-protocol", "venice-token",
      "solana", "jupiter-exchange-solana", "helium",
      "bitcoin", "ethereum",
    ],
  },
];

export const TEAM_SIZE = 5;
export const MAX_PER_GROUP = 3;
export const ROUND_SECONDS = 86400;
export const MEMO_VERSION = "LTL1";

// ---------- Rounds ----------

export const ROUND_RE = /^\d{4}-\d{2}-\d{2}$/;

export function roundStart(round: string): number {
  return Date.parse(round + "T00:00:00Z") / 1000;
}
export function roundEnd(round: string): number {
  return roundStart(round) + ROUND_SECONDS;
}
export function roundOf(unixSec: number): string {
  return new Date(unixSec * 1000).toISOString().slice(0, 10);
}
export function shiftRound(round: string, days: number): string {
  return roundOf(roundStart(round) + days * ROUND_SECONDS);
}
export function todayRound(nowSec = Date.now() / 1000): string {
  return roundOf(Math.floor(nowSec));
}

// Themes rotate daily. Launch day is fixed so the schedule never shifts.
const SCHEDULE_START = "2026-12-01";
export function themeFor(round: string): Theme {
  const days = Math.round((roundStart(round) - roundStart(SCHEDULE_START)) / ROUND_SECONDS);
  return THEMES[((days % THEMES.length) + THEMES.length) % THEMES.length];
}

export type RoundStatus = "upcoming" | "live" | "final";
export function statusOf(round: string, nowSec = Date.now() / 1000): RoundStatus {
  if (nowSec < roundStart(round)) return "upcoming";
  if (nowSec < roundEnd(round)) return "live";
  return "final";
}

// ---------- Entries (the on-chain memo) ----------

export type Picks = { picks: number[]; captain: number }; // pool indices

/** "LTL1|2026-12-04|0.11.20.3.7|c11" */
export function encodeEntry(round: string, p: Picks): string {
  return `${MEMO_VERSION}|${round}|${p.picks.join(".")}|c${p.captain}`;
}

export function decodeEntry(memo: string): ({ round: string } & Picks) | null {
  const m = /^LTL1\|(\d{4}-\d{2}-\d{2})\|(\d{1,2}(?:\.\d{1,2}){4})\|c(\d{1,2})$/.exec(memo.trim());
  if (!m) return null;
  return { round: m[1], picks: m[2].split(".").map(Number), captain: Number(m[3]) };
}

/** Returns an error message, or null if the team is valid for this round's pool. */
export function checkTeam(round: string, p: Picks): string | null {
  const pool = themeFor(round).assets;
  if (p.picks.length !== TEAM_SIZE) return `Pick exactly ${TEAM_SIZE}.`;
  if (new Set(p.picks).size !== TEAM_SIZE) return "Each pick must be different.";
  if (p.picks.some((i) => !Number.isInteger(i) || i < 0 || i >= pool.length)) return "That asset isn't in this round.";
  if (!p.picks.includes(p.captain)) return "Your captain must be one of your picks.";
  const counts: Record<string, number> = {};
  for (const i of p.picks) {
    const g = UNIVERSE[pool[i]];
    counts[g] = (counts[g] ?? 0) + 1;
    if (counts[g] > MAX_PER_GROUP) return `At most ${MAX_PER_GROUP} from one group (${GROUPS[g].label}).`;
  }
  return null;
}

// ---------- Scoring ----------

/** Average % move of the team, captain counted twice. `returns` is by pool index, as fractions (0.05 = +5%). */
export function scoreTeam(p: Picks, returns: (number | null)[]): number | null {
  let sum = 0;
  for (const i of p.picks) {
    const r = returns[i];
    if (r === null || r === undefined) return null;
    sum += r;
  }
  const cap = returns[p.captain];
  if (cap === null || cap === undefined) return null;
  return ((sum + cap) / (TEAM_SIZE + 1)) * 100;
}

// ---------- API shapes ----------

export type AssetView = {
  index: number;
  id: string;
  group: Group;
  symbol: string;
  name: string;
  image: string | null;
  price: number | null; // latest
  change24h: number | null; // % (for drafting)
  startPrice: number | null; // at round start
  endPrice: number | null; // at round end, or latest while live
  returnPct: number | null; // % over the round so far
};

export type RoundView = {
  round: string;
  theme: { key: string; name: string; tagline: string };
  status: RoundStatus;
  startsAt: number;
  endsAt: number;
  address: string; // the round's on-chain address
  assets: AssetView[];
  updatedAt: number;
};

export type EntryView = {
  wallet: string;
  picks: number[];
  captain: number;
  signature: string;
  time: number;
  scorePct: number | null;
  rank: number | null;
};

export type LeaderboardView = { round: string; status: RoundStatus; entries: EntryView[]; best: Picks & { scorePct: number | null } };

export const shortAddr = (a: string) => a.slice(0, 4) + "…" + a.slice(-4);
export const pct = (n: number | null, d = 2) => (n === null ? "–" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(d)}%`);
