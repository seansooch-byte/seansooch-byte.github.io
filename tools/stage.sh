#!/bin/bash
# Stage the deploy bundle for seansooch.dev from a commit.
#
# Expected behaviour (this repo has no test harness, so the contract lives here):
#   - The bundle is the committed tree of HEAD minus every path marked
#     export-ignore in .gitattributes. Nothing else decides what ships.
#   - Refuses to run on a dirty tree, so what ships is always a commit and the
#     repo cannot fall behind production.
#   - Refuses a commit that holds a symlink or a submodule. The site is regular
#     files only, and wrangler follows a link and uploads whatever it points
#     at, so a link merged from a pull request could publish a local file.
#   - Writes to /tmp/seansooch-bundle, replacing the previous bundle. Any other
#     directory must be new or empty: this script never clears a directory it
#     was only pointed at.
#   - Refuses a commit in which a page asks for an asset by a stale stamp. The
#     edition's shared assets (/v5/*.css and *.js, and /v4/ for the Astra view) are requested as
#     /<asset>?v=<first 10 hex of its MD5> and served with max-age=14400, so an
#     asset edited without restamping its pages reaches new visitors while any
#     browser holding the old copy keeps it for four hours (2026-10-27: returning
#     readers got an old switcher script that stalled on a new view's click).
#     tools/build.py writes the stamps: rerun it after editing an asset.
#   - Refuses a commit in which an edition page is not what tools/build.py
#     writes. The builder says which page and prints the one command that puts
#     it right. On 2026-11-07 a sync from outside the repo replaced the Lab's
#     course page with an older copy and it went live: units, course map and
#     progress gone, and every lesson's link back to its unit dead. A
#     lesson's own deploy rewrites only the Lab's pages and that is all it
#     needs: no other page names a lesson. An edited record or sheet, or a page
#     edited by hand, is refused.
#   - Refuses a bundle that sends readers to an archive that does not answer:
#     every address on another host in _redirects, and every retired volume the
#     record links to (content/record.json). A retired edition is deployed to its
#     archive first; the redirects and links to it ship after. (Needs the network, as the audit
#     and the deploy that follow do.)
#     With STAGE_CHALLENGE_OK=1 (set only by the GitHub deploy workflow), an
#     address on seansooch.dev or one of its subdomains that answers with
#     Cloudflare's bot challenge (403, cf-mitigated: challenge) is a note, not a
#     refusal: Cloudflare challenges GitHub's runners on that zone, so a runner
#     cannot see past it. Any other host, and any other answer, is still checked.
#   - Refuses a commit whose Lab fails tools/lab-check.mjs. Lessons 22 to 25 went
#     live or merged off the syllabus or off the kit (2026-11-07 to -15) because
#     the check ran nowhere a lesson had to pass. A lesson that predates this gate and
#     still owes the format is listed in tools/lab-owed.json and is a note here.
#   - Runs the builder with python3 -I, so only the builder itself and the
#     standard library are run: a file a pull request leaves in tools/ is not.
#   - Says so when HEAD is not the origin/main it last saw: a deploy cut from an
#     unpushed commit leaves GitHub behind the site.
#   - Prints the commit, the file count and the next two commands.
#
# Usage: tools/stage.sh [dir]
set -euo pipefail

default=/tmp/seansooch-bundle
out="${1:-$default}"
case "$out" in /*) ;; *) out="$PWD/$out" ;; esac
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "refusing to stage: commit or discard these first" >&2
  git status --short >&2
  exit 1
fi

links=$(git ls-tree -r HEAD | awk '$1 == "120000" || $1 == "160000"')
if [ -n "$links" ]; then
  echo "refusing to stage: HEAD holds a symlink or submodule" >&2
  echo "$links" >&2
  exit 1
fi

md5_10() { if command -v md5sum >/dev/null; then md5sum | cut -c1-10; else md5 -q | cut -c1-10; fi; }
# Site-absolute references only ("/x.js?v=..."): an outside URL with its own ?v= is not ours to check. No match at
# all is a clean result, not an error, hence the || true under pipefail.
stale=$({ git grep -o -E '"/[A-Za-z0-9_][A-Za-z0-9_./-]*\.(css|js)\?v=[0-9a-f]+"' HEAD -- '*.html' || true; } | sort -u | while IFS= read -r hit; do
  page=${hit#HEAD:}; page=${page%%:*}; ref=${hit#HEAD:"$page":}; ref=${ref//\"/}
  asset=${ref%%\?v=*}; stamp=${ref##*\?v=}
  if git cat-file -e "HEAD:${asset#/}" 2>/dev/null; then now=$(git show "HEAD:${asset#/}" | md5_10); else now='missing'; fi
  [ "$stamp" = "$now" ] || echo "  $page asks for $asset?v=$stamp, the file is $now"
done)
if [ -n "$stale" ]; then
  echo "refusing to stage: pages ask for an asset by a stale stamp (rerun the stamping, then commit)" >&2
  echo "$stale" >&2
  exit 1
fi

# Every lesson follows lab/FORMAT.md, or is on the owed list (which only shrinks; the pull request check holds that).
if ! sh -c 'node -e 0 || exit 1' >/dev/null 2>&1; then
  echo "refusing to stage: node does not run here, so the Lab cannot be checked (try PATH=/usr/local/bin:\$PATH)" >&2
  exit 1
fi
if ! labs=$(node tools/lab-check.mjs 2>&1); then
  echo "refusing to stage: the Lab fails tools/lab-check.mjs" >&2
  echo "$labs" | sed 's/^/  /' >&2
  exit 1
fi
echo "$labs" | grep '^owed:' | sed 's/^owed: */note:  owed /' || true

# The edition's pages must be the builder's. Checked against the committed tree, which is the working
# tree here (a dirty tree was refused above). The builder prints what is wrong and the command that fixes it.
if ! built=$(python3 -I tools/build.py --check 2>&1); then
  echo "refusing to stage: an edition page is not what tools/build.py writes" >&2
  echo "$built" | sed 's/^/  /' >&2
  exit 1
fi
[ -z "$built" ] || echo "$built" | sed 's/^/note:  /'

# An earlier edition's address must lead somewhere: its archive is deployed before the redirects and the links to it.
kept='import json, sys; [print(a) for v in json.load(sys.stdin)["volumes"] for a in (v["status"] == "retired" and v["href"], v.get("was") and v["was_href"]) if a]'
dead=$({ { git show HEAD:_redirects 2>/dev/null || true; } | awk '!/^#/ && tolower($2) ~ /^https?:\/\// { sub(/:splat.*$/, "", $2); print $2 }'
  git show HEAD:content/record.json | python3 -I -c "$kept"; } | sort -u | while IFS= read -r to; do
  # -g: the address is asked as written; curl would otherwise expand [1-100] in it into a hundred requests.
  got=$(curl -g -s -o /dev/null -L --max-time 60 -w '%{http_code} %header{cf-mitigated}' "$to" || true)
  code=${got%% *}; mitigated=${got#"$code"}; mitigated=${mitigated# }
  host=${to#*://}; host=${host%%/*}
  case "$code" in
    (2??) ;;
    (403) if [ "${STAGE_CHALLENGE_OK:-}" = 1 ] && [ "$mitigated" = challenge ] \
             && case "$host" in (seansooch.dev|*.seansooch.dev) true ;; (*) false ;; esac; then
            echo "note:  $to answered with Cloudflare's bot challenge; not checked from here" >&2
          else echo "  $to (answered 403)"; fi ;;
    (*) echo "  $to (answered ${code:-nothing})" ;;
  esac
done)
if [ -n "$dead" ]; then
  echo "refusing to stage: this commit sends readers to an address that does not answer (deploy the archive first)" >&2
  echo "$dead" >&2
  exit 1
fi

if [ "$out" = "$default" ]; then
  rm -rf "$out"
elif [ -e "$out" ] && [ -n "$(ls -A "$out")" ]; then
  echo "refusing to stage into $out: it is not empty" >&2
  exit 1
fi

mkdir -p "$out"
git archive HEAD | tar -x -C "$out"

echo "staged $(git rev-parse --short HEAD) -> $out ($(find "$out" -type f | wc -l | tr -d ' ') files)"
if [ "$(git rev-parse HEAD)" != "$(git rev-parse --verify -q origin/main || true)" ]; then
  echo "note:  HEAD is not origin/main. Push before or right after you deploy."
fi
echo "next:  tools/audit.sh $out"
echo "then, from a directory outside the bundle (wrangler writes .wrangler/ into its cwd):"
echo "  npx --yes wrangler@latest pages deploy $out --project-name sean-sooch-portfolio --branch=main --commit-dirty=true"
