#!/usr/bin/env bash
# Stage "stills": quick look at chosen timestamps before a full render.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
mkdir -p "$OUT/s_full" "$OUT/s_small"
case "$KIND" in
  three)  python3 "$ROOT/cloud/ci/build_project.py" "$JOB"; cd "$BUILD"; node render.mjs stills "$STILLS" "$OUT/s_full" ;;
  canvas) python3 "$ROOT/cloud/ci/build_project.py" "$JOB"; cd "$BUILD"; node "$ROOT/skills/stick-figure/engine/tools/render.js" stills "$STILLS"; cp stills/* "$OUT/s_full/" ;;
  hf)     python3 "$ROOT/skills/$ENGINE/build.py" "$JOBDIR/spec.json" --snap "$STILLS"; cp "$JOBDIR"/*.snaps/* "$OUT/s_full/" ;;
esac
cd "$OUT/s_full"
for f in *; do ffmpeg -v error -y -i "$f" -vf scale=810:-2 -q:v 3 "$OUT/s_small/${f%.*}.jpg"; done
cd "$OUT"; rm -f stills.zip stills-full.zip
(cd s_small && zip -q ../stills.zip *); (cd s_full && zip -q ../stills-full.zip *)
publish "$OUT/stills.zip" "$OUT/stills-full.zip"
