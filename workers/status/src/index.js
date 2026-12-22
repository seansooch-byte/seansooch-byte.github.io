// seansooch-status. A Cloudflare Worker with two jobs:
//
//   scheduled  Every five minutes (wrangler.toml), read the list of works from the site
//              (/status/works.json, written by tools/build.py from content/record.json), ask each address
//              once with a real GET that follows redirects, and write one row per address to D1.
//              A work marked `wake` (a free server that sleeps) gets sixty seconds; the rest get fifteen.
//              "Up" means a status below 400 arrived in time. Rows older than KEEP_DAYS are deleted hourly.
//
//   fetch      GET /api/status answers JSON for the /status/ page and the record pages: for every work, the
//              last check, uptime over 24 hours, 7 days and 30 days, and one [up, checks] pair per UTC day
//              for the last 30 days. It is cached at the edge for 60 seconds and readable from any origin.
//
// Unlike the probe in the reader's browser (an opaque no-cors fetch), this check sees the real status code,
// so a host that answers 404 or 500 counts as down here.

const DAYS = 30;
const DAY = 86400;
const AGENT = 'seansooch-status/1 (+https://seansooch.dev/status/)';

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(run(env, event.scheduledTime));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
    if (request.method !== 'GET' && request.method !== 'HEAD') return text('Only GET.', 405);
    if (url.pathname !== '/api/status' && url.pathname !== '/api/status/') return text('Not here. Try /api/status.', 404);

    const cache = caches.default;
    const key = new Request(url.origin + '/api/status', { method: 'GET' });
    const hit = await cache.match(key);
    if (hit) return hit;
    const body = JSON.stringify(await report(env, Date.now()));
    const res = new Response(body, {
      headers: { ...cors(), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' },
    });
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  },
};

// ---------------------------------------------------------------- checking

export async function run(env, now = Date.now()) {
  const works = await worksList(env);
  const at = Math.floor(now / 1000);
  const results = await Promise.all(works.map((w) => check(w)));
  const insert = env.DB.prepare('INSERT INTO checks (work, at, ok, code, ms, err) VALUES (?, ?, ?, ?, ?, ?)');
  const batch = results.map((r) => insert.bind(r.id, at, r.ok ? 1 : 0, r.code, r.ms, r.err));
  if (new Date(now).getUTCMinutes() < 5) {
    const keep = Number(env.KEEP_DAYS || 35);
    batch.push(env.DB.prepare('DELETE FROM checks WHERE at < ?').bind(at - keep * DAY));
  }
  await env.DB.batch(batch);
  return results;
}

async function check(w) {
  const t0 = Date.now();
  try {
    const res = await fetch(w.url, {
      redirect: 'follow',
      cache: 'no-store',
      headers: { 'user-agent': AGENT, accept: 'text/html,*/*' },
      signal: AbortSignal.timeout(w.wake ? 60000 : 15000),
    });
    const ms = Date.now() - t0;
    if (res.body) res.body.cancel().catch(() => {});      // the headers are the answer; the page is not downloaded
    const ok = res.status < 400;
    return { id: w.id, ok, code: res.status, ms, err: ok ? null : 'status ' + res.status };
  } catch (e) {
    const timeout = e && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { id: w.id, ok: false, code: null, ms: Date.now() - t0, err: timeout ? 'timeout' : 'network' };
  }
}

// The works come from the site, so a work added to the record is checked from its next deploy, with no
// redeploy of this Worker. The last good list is kept in D1 in case the site cannot be read.
export async function worksList(env) {
  try {
    const res = await fetch(env.WORKS_URL, { cache: 'no-store', headers: { 'user-agent': AGENT } });
    if (!res.ok) throw new Error('works.json answered ' + res.status);
    const list = valid(await res.json());
    const stmts = [env.DB.prepare('DELETE FROM works')].concat(
      list.map((w) => env.DB.prepare('INSERT INTO works (id, body) VALUES (?, ?)').bind(w.id, JSON.stringify(w))));
    await env.DB.batch(stmts);
    return list;
  } catch (e) {
    const { results } = await env.DB.prepare('SELECT body FROM works ORDER BY rowid').all();
    if (!results.length) throw e;
    return results.map((r) => JSON.parse(r.body));
  }
}

// Only plain ids and https addresses are asked: the list is read from the network, so it is not trusted.
export function valid(data) {
  const list = Array.isArray(data && data.works) ? data.works : [];
  const out = list.filter((w) => w && /^[a-z][a-z0-9-]*$/.test(w.id) && typeof w.url === 'string' && /^https:\/\/[^\s/\\]+\//.test(w.url))
    .map((w) => ({ id: w.id, name: String(w.name || w.id), url: w.url, world: String(w.world || ''), wake: !!w.wake }));
  if (!out.length || out.length > 45) throw new Error('works.json holds no usable list');      // 45: under the free plan's 50 subrequests
  return out;
}

// ---------------------------------------------------------------- reporting

export async function report(env, now = Date.now()) {
  const t = Math.floor(now / 1000);
  const today = Math.floor(t / DAY);
  const from = (today - DAYS + 1) * DAY;
  const [works, daily, recent, last, fails] = await env.DB.batch([
    env.DB.prepare('SELECT body FROM works ORDER BY rowid'),
    env.DB.prepare('SELECT work, at / 86400 AS d, SUM(ok) AS up, COUNT(*) AS n FROM checks WHERE at >= ? GROUP BY work, d').bind(from),
    env.DB.prepare('SELECT work, SUM(ok) AS up, COUNT(*) AS n, AVG(CASE WHEN ok = 1 THEN ms END) AS ms FROM checks WHERE at >= ? GROUP BY work').bind(t - DAY),
    env.DB.prepare('SELECT c.work, c.at, c.ok, c.code, c.ms, c.err FROM checks c JOIN (SELECT work, MAX(at) AS at FROM checks GROUP BY work) m ON c.work = m.work AND c.at = m.at'),
    env.DB.prepare('SELECT work, at, code, err FROM checks WHERE ok = 0 AND at >= ? ORDER BY at DESC LIMIT 25').bind(from),
  ]);

  const days = [];
  for (let d = today - DAYS + 1; d <= today; d++) days.push(new Date(d * DAY * 1000).toISOString().slice(0, 10));
  const byWork = {};
  for (const row of daily.results) (byWork[row.work] ||= {})[row.d] = [row.up, row.n];
  const day1 = Object.fromEntries(recent.results.map((r) => [r.work, r]));
  const now1 = Object.fromEntries(last.results.map((r) => [r.work, r]));

  const out = works.results.map((r) => JSON.parse(r.body)).map((w) => {
    const per = byWork[w.id] || {};
    const cells = [];
    for (let d = today - DAYS + 1; d <= today; d++) cells.push(per[d] || null);
    const span = (n) => share(cells.slice(-n));
    const l = now1[w.id];
    const h = day1[w.id];
    return {
      id: w.id, name: w.name, url: w.url, world: w.world, wake: w.wake,
      now: l ? { ok: !!l.ok, code: l.code, ms: l.ms, err: l.err, at: l.at } : null,
      uptime: { h24: h && h.n ? h.up / h.n : null, d7: span(7), d30: span(DAYS) },
      ms24: h && h.ms != null ? Math.round(h.ms) : null,
      daily: cells,
    };
  });
  const all = share(out.flatMap((w) => w.daily));
  const lastAt = Math.max(0, ...last.results.map((r) => r.at));
  return {
    generated: t, checked: lastAt || null, every: 300, days, overall: all,
    works: out,
    failures: fails.results.map((f) => ({ work: f.work, at: f.at, code: f.code, err: f.err })),
  };
}

function share(cells) {
  let up = 0, n = 0;
  for (const c of cells) if (c) { up += c[0]; n += c[1]; }
  return n ? up / n : null;
}

function cors() {
  return { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, HEAD, OPTIONS', 'access-control-max-age': '86400' };
}

function text(s, status) {
  return new Response(s, { status, headers: { ...cors(), 'content-type': 'text/plain; charset=utf-8' } });
}
