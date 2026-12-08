#!/usr/bin/env sh
# Pulls the latest commit and rebuilds the static site in place.
# Caddy serves the new files immediately; it does not need a reload.
#
#   sh deploy/update.sh                      # builds into /srv/gradthon/site
#   sh deploy/update.sh /some/other/folder
set -eu
repo=$(cd "$(dirname "$0")/.." && pwd)
site=${1:-/srv/gradthon/site}
git -C "$repo" pull --ff-only
node "$repo/app/tools/build-static.cjs" "$site"
echo "Deployed $(git -C "$repo" rev-parse --short HEAD) to $site"
