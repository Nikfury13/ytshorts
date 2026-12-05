#!/usr/bin/env bash
# Stage "render", one matrix shard. three: frames [SHARD_START,SHARD_END). canvas: shot ids SHARD_IDS.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
trap 'echo "::error::render_shard.sh line $LINENO failed: $BASH_COMMAND"' ERR
python3 "$ROOT/cloud/ci/build_project.py" "$JOB"
cd "$BUILD"; mkdir -p "$OUT/shard"
for try in 1 2; do
  if [ "$KIND" = "three" ]; then
    f="$OUT/shard/shard_$(printf %03d "$SHARD_I").mp4"
    node render.mjs frames "$f" "$FPS" "$SHARD_START" "$SHARD_END" && break
  else
    mkdir -p seg ../../../ci-logs 2>/dev/null; if node "$ROOT/skills/stick-figure/engine/tools/render.js" segments "$SHARD_IDS" > "$ROOT/ci-logs/node-$SHARD_I.txt" 2>&1 && cp seg/shot_??.mp4 "$OUT/shard/"; then cat "$ROOT/ci-logs/node-$SHARD_I.txt"; break; fi
    cat "$ROOT/ci-logs/node-$SHARD_I.txt"; echo "::error::shots $SHARD_IDS failed: $(grep -vE '^\s*$' "$ROOT/ci-logs/node-$SHARD_I.txt" | tail -n 8 | tr '\n' '|' | cut -c1-1200)"
  fi
  echo "::warning::shard attempt $try failed"; [ $try = 2 ] && fail "shard $SHARD_I failed twice"; sleep 5
done
ls -la "$OUT/shard"
