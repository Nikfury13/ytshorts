#!/usr/bin/env bash
# Stage "render" for the one-spec skills (HyperFrames): one job, no sharding.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
python3 "$ROOT/skills/$ENGINE/build.py" "$JOBDIR/spec.json"
cd "$JOBDIR"; cp spec.mp4 "$OUT/final.mp4"; cp spec.sheet.jpg "$OUT/final.sheet.jpg"; cd "$OUT"
set +e
python3 "$ROOT/skills/shorts/research/quality_check.py" final.mp4 --json final.qc.json --min-duration 1 --max-duration 120
echo "qc exit code: $?"; set -e
mkdir -p frames; R=$(python3 -c "print(8/$(dur final.mp4))")
ffmpeg -v error -y -i final.mp4 -vf "fps=$R,scale=810:-2" -q:v 3 frames/f_%02d.jpg
rm -f final-frames.zip; (cd frames && zip -q ../final-frames.zip *)
publish final.mp4 final.qc.json final.sheet.jpg final-frames.zip
