# Antverse-Ton

Receive TONAPI mainnet events at POST /tonapi/bmton. The receiver checks the bearer token, checks the body digest when provided, and saves each distinct payload once in SQLite. It does not move funds or credit accounts.

[Deploy to Render](https://render.com/deploy?repo=https://github.com/beautifullminds/Antverse-Ton)

1. Rotate the exposed webhook token in TON Console. Enter the replacement as TON_WEBHOOK_TOKEN in Render only. Never commit credentials.
2. Deploy and check GET /healthz for HTTP 200. An unauthenticated POST to /tonapi/bmton should return 401.
3. In TON Console edit webhook 174133. Use the HTTPS service URL assigned by Render followed by /tonapi/bmton. To keep the bmverse.io address, first configure a reverse proxy for that path preserving the body and Authorization header. GitHub Pages alone cannot serve it.
4. Select Try online, configure the desired account or opcode subscription, and inspect delivery logs.

The free blueprint is for testing. Sleep, restarts and redeploys erase local data and deduplication history. For durable use, mount a private persistent disk, set BM_DB to a file on it and run a single instance. Back up and monitor disk use. Verify blockchain transactions independently before taking financial actions.

Local development requires Node 24. Run node --test webhook.test.mjs for an isolated smoke test. To start, set TON_WEBHOOK_TOKEN in the environment and run node bmton.mjs. Defaults are port 8080 and bmton.sqlite.
