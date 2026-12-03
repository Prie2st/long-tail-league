"use client";

import { useEffect, useState } from "react";
import type { EntryView, LeaderboardView, RoundView } from "./game";

export type Board = LeaderboardView & { roundView: RoundView };

/** Poll a JSON endpoint; `refreshMs` 0 means fetch once. */
export function useJson<T>(url: string | null, refreshMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    const load = async () => {
      try {
        const r = await fetch(url);
        const j = await r.json();
        if (!live) return;
        if (j.error) setError(j.error);
        else {
          setData(j);
          setError(null);
        }
      } catch {
        if (live) setError("Couldn't load. Retrying…");
      }
    };
    load();
    const id = refreshMs ? setInterval(load, refreshMs) : undefined;
    return () => {
      live = false;
      if (id) clearInterval(id);
    };
  }, [url, refreshMs]);
  return { data, error };
}

export const findEntry = (b: Board | null, wallet: string | null): EntryView | undefined =>
  b && wallet ? b.entries.find((e) => e.wallet === wallet) : undefined;
