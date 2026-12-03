# Long Tail League

**Free daily fantasy for the long tail of markets: draft Tesla, BONK and gold in one team.**

Every day (UTC) is a new round with a theme, like *Stocks vs Memes* or *Safe Havens vs AI*, and a pool of about 20 assets: tokenized stocks (xStocks), Solana meme coins, tokenized gold and silver, AI tokens, Solana blue chips and majors. You pick 5, choose a captain who counts twice, and sign your entry on Solana before midnight UTC. Over the next 24 hours your team's average move, priced by CoinGecko, decides the leaderboard.

Built for the [Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail) (Consumer Apps track).

- **Live app:** _add link after deploying_
- **Demo video:** _add link_

<!-- Add 2–4 screenshots: home, draft, live round leaderboard, assets table. -->

## Why this, and what's new

Fantasy formats keep winning on Solana: Crypto Fantasy League took 1st place in the gaming track at Colosseum's Breakout hackathon. Those games use price oracles, so they're limited to the big coins, and they're played for money.

Long Tail League is different:

- **The long tail in one team.** CoinGecko prices tokenized stocks, meme coins, gold and AI tokens side by side, so a single team can hold NVDAx, BONK and PAXG. Themed rounds turn "stocks or memes?" into a daily game.
- **Free to play.** No stakes, no losing streaks that cost money. It's a way to learn how different markets move, not a casino.
- **Provably fair, with no database.** Every entry is a Solana transaction. The leaderboard is rebuilt from the chain, and only entries confirmed before the round started count. Anyone can check any player's entry on Solscan.
- **Built for newcomers.** Pick logos you recognise, see each asset's 24h move, and get a plain explanation of every rule.

## How to play

1. **Draft** 5 assets from tomorrow's pool, at most 3 from one group.
2. **Pick a captain.** Their move counts twice.
3. **Sign** your entry with any Solana wallet (Phantom, Solflare, Backpack). It costs about 0.000006 SOL in network fees and nothing else. You can change your team until the round starts; your last entry counts.
4. **Watch** the live round, then see the final leaderboard and the "perfect team" in hindsight.

**Score** = average % move of your 5 picks from round start (00:00 UTC) to round end (the next 00:00 UTC), with the captain counted twice.

## How CoinGecko API is used

| What | Endpoint |
|---|---|
| Live prices, logos and 24h moves for the draft | `GET /coins/markets?ids=…&precision=full` |
| Exact price at the round's start and end (5-minute data, full precision so tiny-priced meme coins score accurately) | `GET /coins/{id}/market_chart/range?precision=full` |
| Choosing the asset universe | Categories `xstocks-ecosystem`, `solana-meme-coins`, `tokenized-gold`, `ai-agents`, `solana-ecosystem` |

The key stays on the server. "Data by CoinGecko API" is shown on every page.

## How Solana is used

- **Entries are transactions.** Each entry sends a 0-lamport transfer to the round's own address (a deterministic program-derived address, so it can never sign or hold funds) plus a memo with the picks, for example `LTL1|2026-12-04|0.1.4.8.10|c10`.
- **The leaderboard is read from the chain.** `getSignaturesForAddress` lists every entry for a round; each memo is parsed and validated against the rules; only transactions confirmed before the round's start count, and a wallet's last entry wins.
- **Wallets:** any Wallet Standard wallet connects and signs.
- **Receipts:** every leaderboard row links to its transaction on Solscan, and every round links to its on-chain address.

## Run it yourself

You need [Node.js](https://nodejs.org) 20+ and a CoinGecko API key.

```bash
git clone <this repo>
cd long-tail-league
npm install
cp .env.example .env.local   # then paste your key into .env.local
npm run dev
```

Open http://localhost:3000.

## Project layout

```
src/lib/game.ts         Rules: asset universe, themes, rounds, memo format, validation, scoring
src/lib/coingecko.ts    CoinGecko client: live markets and historical price at a moment
src/lib/chain.ts        Solana: round addresses, building entries, reading entries back from the chain
src/lib/league.ts       Builds rounds and leaderboards from prices and entries
src/app/page.tsx        Home: next round, live movers, leaderboard
src/app/draft/          Draft your team and sign the entry
src/app/round/          Live and past rounds: leaderboard, assets, perfect team
src/app/api/*           round, leaderboard, entry, send
```

## Built during the hackathon

Everything in this repository was built from 1 December 2026 onwards.
