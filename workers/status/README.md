# seansooch-status

A Cloudflare Worker that asks every work on seansooch.dev every five minutes, keeps 35 days of answers in D1, and
serves `GET /api/status` for the `/status/` page, the 30-day column on `/record/`, and the short history beside each
dot on the home page. It is not part of the site bundle (`/workers` is `export-ignore`) and is deployed on its own.

## How it fits

- **The list of works** is `https://seansooch.dev/status/works.json`, written by `tools/build.py` from
  `content/record.json`. The Worker reads it on every run, so a work added to the record is checked from the deploy
  that adds it. The last good list is kept in D1 in case the site does not answer.
- **A check** is a GET that follows redirects. Up means a status below 400 within 15 seconds (60 for a work marked
  `wake`, the Render server). It sees the real status code, unlike the opaque probe in the reader's browser.
- **The API** answers JSON, cached 60 seconds at the edge, readable from any origin:
  `{ checked, every, days: [30 UTC days], overall, works: [{ id, name, url, now, uptime: {h24, d7, d30}, ms24, daily: [[up, checks] | null x 30] }], failures: [...] }`
- **Where the pages read it** is `status.api` in `content/record.json`. Change it there, rebuild, and add its origin to
  `connect-src` in `_headers` if it is not `https://seansooch.dev` (`tools/edition_test.py` fails until you do).

## First deploy (from this folder, on the laptop that deploys the site)

```sh
npx wrangler d1 create seansooch-status          # paste the database_id it prints into wrangler.toml
npx wrangler d1 execute seansooch-status --remote --file=schema.sql
npx wrangler deploy
```

Then deploy the site as usual (`tools/stage.sh`, `tools/audit.sh`, `wrangler pages deploy`) so `/status/` and
`/status/works.json` are live. The first cron run fills the record within five minutes; the 30-day figures grow
from there.

The route in `wrangler.toml` (`seansooch.dev/api/status*`) assumes the seansooch.dev zone is on the same Cloudflare
account. If it is not, remove the route, use the `*.workers.dev` address `wrangler deploy` prints, and point
`status.api` at it as above.

## Trying it locally

```sh
npx wrangler d1 execute seansooch-status --local --file=schema.sql
npx wrangler dev --test-scheduled --var WORKS_URL:http://127.0.0.1:8788/status/works.json
curl "http://localhost:8787/__scheduled?cron=*/5+*+*+*+*"   # one run
curl http://localhost:8787/api/status
```

(with the repo served at port 8788, e.g. `python3 -m http.server 8788` from its root).

## Cost and side effects

25 addresses every 5 minutes is 7,200 rows and 288 cron runs a day: inside the Workers and D1 free tiers. One side
effect: asking the Render server every five minutes keeps it awake, which uses its free instance hours all month
(about 720 of the 750 Render gives).
