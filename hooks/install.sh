#!/bin/sh
# Installs the main-push gate (#1328) as this repo's pre-push.foreign. Rerun it after the gate changes: the hook is a copy.
set -e
source_dir=$(cd "$(dirname "$0")" && pwd)
hooks_dir=$(cd "$(git rev-parse --git-common-dir)" && pwd)/hooks
mkdir -p "$hooks_dir"
cp "$source_dir/pre-push-main-gate.sh" "$hooks_dir/pre-push.foreign"
chmod +x "$hooks_dir/pre-push.foreign"
echo "installed $hooks_dir/pre-push.foreign"
