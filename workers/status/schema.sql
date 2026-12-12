-- seansooch-status: one row per address per check. Thirty-five days are kept (thirty shown, five spare).
-- Apply with: npx wrangler d1 execute seansooch-status --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS checks (
  work TEXT NOT NULL,       -- the work's id in content/record.json
  at   INTEGER NOT NULL,    -- when the check started, unix seconds
  ok   INTEGER NOT NULL,    -- 1 if the address answered with a status below 400 in time
  code INTEGER,             -- the HTTP status after redirects, or NULL when nothing came back
  ms   INTEGER,             -- time to the response headers, milliseconds
  err  TEXT                 -- why a failed check failed: timeout, network, or the status
);
CREATE INDEX IF NOT EXISTS checks_work_at ON checks (work, at);
CREATE INDEX IF NOT EXISTS checks_at ON checks (at);

-- The last list of works read from the site, so a check still runs if the list cannot be read.
CREATE TABLE IF NOT EXISTS works (
  id   TEXT PRIMARY KEY,
  body TEXT NOT NULL        -- the work as works.json gives it, as JSON
);
