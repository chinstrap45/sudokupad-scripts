#!/bin/sh
set -e
# Its own assignment: inside `$(cd "$(...)")` a failed rev-parse is lost and `cd ""` stays put.
common_dir=$(git rev-parse --git-common-dir)
hooks_dir=$(cd "$common_dir" && pwd)/hooks
mkdir -p "$hooks_dir"
# The wrapper runs the pushing checkout's tracked gate, so a gate change needs no reinstall.
cat > "$hooks_dir/pre-push.foreign" <<'EOF'
#!/bin/sh
exec sh "$(git rev-parse --show-toplevel)/hooks/pre-push-main-gate.sh" "$@"
EOF
chmod +x "$hooks_dir/pre-push.foreign"
echo "installed $hooks_dir/pre-push.foreign"
