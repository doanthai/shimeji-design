#!/usr/bin/env bash
# Publish prototype/ to GitHub Pages (repo doanthai/shimeji-design, branch main, served from the root).
# prototype/ is mirrored as-is: 1.6.0 at the site root, 1.5.12 under /1.5.12/.
#
#   prototype/tools/deploy.sh          dry run: show what would change on the site, then undo the sync
#   prototype/tools/deploy.sh --push   sync, commit and push (the site updates within a minute or two)
#
# SITE_DIR overrides where the Pages repo is checked out (default: a sibling folder of this repo).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$REPO_ROOT/prototype"
SITE_REPO="doanthai/shimeji-design"
SITE_DIR="${SITE_DIR:-$(dirname "$REPO_ROOT")/shimeji-design}"
SITE_URL="https://doanthai.github.io/shimeji-design/"

if [ ! -d "$SITE_DIR/.git" ]; then
  gh repo clone "$SITE_REPO" "$SITE_DIR"
fi
# Finder's .DS_Store files never go to the site.
grep -qx '.DS_Store' "$SITE_DIR/.git/info/exclude" 2>/dev/null || echo '.DS_Store' >> "$SITE_DIR/.git/info/exclude"
if [ -n "$(git -C "$SITE_DIR" status --porcelain)" ]; then
  echo "Pages checkout $SITE_DIR has uncommitted changes; commit or discard them first." >&2
  exit 1
fi
git -C "$SITE_DIR" checkout -q main
git -C "$SITE_DIR" pull -q --ff-only

# .nojekyll keeps GitHub Pages from skipping files; it only lives in the Pages repo.
rsync -a --delete --exclude .git --exclude .nojekyll --exclude .DS_Store "$SRC/" "$SITE_DIR/"
touch "$SITE_DIR/.nojekyll"

if [ -z "$(git -C "$SITE_DIR" status --porcelain)" ]; then
  echo "Already up to date: $SITE_URL"
  exit 0
fi
git -C "$SITE_DIR" status --short

if [ "${1:-}" != "--push" ]; then
  git -C "$SITE_DIR" reset -q --hard
  git -C "$SITE_DIR" clean -fdq
  echo
  echo "Dry run: nothing was changed or pushed. Run with --push to publish the changes above."
  exit 0
fi

SRC_REV="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"
DIRTY=""
[ -n "$(git -C "$REPO_ROOT" status --porcelain -- prototype)" ] && DIRTY=" + local changes"
git -C "$SITE_DIR" add -A
git -C "$SITE_DIR" commit -q -m "Update prototype from Shimeji-Android@${SRC_REV}${DIRTY}"
git -C "$SITE_DIR" push -q origin main
echo "Pushed. Live in a minute or two: $SITE_URL"
