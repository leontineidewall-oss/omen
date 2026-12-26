# omen

Sealed calls on Solana. Calls are time-locked in the browser to a drand quicknet round (tlock), signed by a Solana wallet, and posted to a public board.

Pages: `/` home, `/seal` seal and open, `/board` the board, `/docs` the manual.

## Environment (set in Vercel, never in the repo)

- `OMEN_MINT`: the $OMEN mint, once launched
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`: the board's store. Without them the board shows "opens at launch" and posting returns 503
- `SOLANA_RPC` (optional): RPC for the slot; defaults to the public mainnet RPC

`assets/js/config.js` holds the CA and X link for the footer.
