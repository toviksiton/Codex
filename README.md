# Stock Radar Dashboard

Small static dashboard for the basket shown in your screenshot plus `MSFT`.

## Includes

- Editable holdings list with your symbols preloaded
- Portfolio summary cards
- Focus chart with forecast scenarios
- Diagnostic insight tools
- Headline monitor
- Demo mode with generated data
- Live mode with a Finnhub API key

## Run locally

Serve the folder with any static server. For example:

```bash
python3 -m http.server 4173
```

Then open [http://localhost:4173](http://localhost:4173).

## Live data

1. Get a free API key from [Finnhub](https://finnhub.io/).
2. Paste it into the dashboard.
3. Click `Save key`.

Without a key, the app stays usable in demo mode.
