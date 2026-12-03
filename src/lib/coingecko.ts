// CoinGecko API client (server only: the key never reaches the browser).

import "server-only";

const BASE = "https://pro-api.coingecko.com/api/v3";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function cg<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new ApiError(500, "COINGECKO_API_KEY is not set on the server.");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "x-cg-pro-api-key": key, accept: "application/json" }, cache: "no-store" });
    if (res.ok) return (await res.json()) as T;
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 700 * 2 ** attempt));
      continue;
    }
    throw new ApiError(res.status, `CoinGecko API error ${res.status}`);
  }
}

export type Market = { id: string; symbol: string; name: string; image: string | null; price: number | null; change24h: number | null };

let marketsCache: { at: number; key: string; data: Map<string, Market> } | null = null;

/** Latest price, logo and 24h change for a set of coins (cached 60s). */
export async function markets(ids: string[]): Promise<Map<string, Market>> {
  const key = [...ids].sort().join(",");
  if (marketsCache && marketsCache.key === key && Date.now() - marketsCache.at < 60_000) return marketsCache.data;
  const rows = await cg<{ id: string; symbol: string; name: string; image: string; current_price: number | null; price_change_percentage_24h: number | null }[]>(
    "/coins/markets",
    { vs_currency: "usd", ids: ids.join(","), per_page: 250, precision: "full" },
  );
  const data = new Map<string, Market>();
  for (const r of rows)
    data.set(r.id, { id: r.id, symbol: r.symbol.toUpperCase(), name: r.name, image: r.image ?? null, price: r.current_price, change24h: r.price_change_percentage_24h });
  marketsCache = { at: Date.now(), key, data };
  return data;
}

// Historical prices never change once the moment has passed, so cache them for good.
const priceAtCache = new Map<string, number | null>();

/**
 * Price of a coin at a moment (unix seconds): the 5-minute point at or just before it.
 * Only call for moments at least a few minutes in the past.
 */
export async function priceAt(id: string, ts: number): Promise<number | null> {
  const k = `${id}|${ts}`;
  if (priceAtCache.has(k)) return priceAtCache.get(k)!;
  const r = await cg<{ prices: [number, number][] }>(`/coins/${id}/market_chart/range`, {
    vs_currency: "usd",
    from: ts - 3600,
    to: ts + 600,
    precision: "full",
  });
  let best: [number, number] | null = null;
  for (const p of r.prices ?? []) {
    const t = p[0] / 1000;
    if (t <= ts + 60 && (!best || t > best[0] / 1000)) best = p;
  }
  const price = best ? best[1] : null;
  // Only cache once CoinGecko has data up to that moment.
  if (price !== null && Date.now() / 1000 > ts + 900) priceAtCache.set(k, price);
  return price;
}
