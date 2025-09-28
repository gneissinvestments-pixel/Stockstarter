# StockStarter (Netlify-ready)

Modern dashboard for new traders with live **Meme Watch** (Reddit mentions + Alpha Vantage volumes), optional **Earnings** (Finnhub), and **Economic Calendar** (TradingEconomics).

## Deploy (Git-connected Netlify site)
1) Put this folder in a new Git repo.
2) In Netlify: **Add new site → Import from Git → select your repo**.
3) In Netlify UI, set environment variables (see `../NETLIFY_UI/ENV_VARS.md`).
4) Deploy. UI will call:
   - `/.netlify/functions/memes`
   - `/.netlify/functions/earnings`
   - `/.netlify/functions/econ`

> Do not commit secrets to Git. Keep keys only in Netlify environment settings.