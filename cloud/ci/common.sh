#!/usr/bin/env bash
# Sourced by the stage scripts. Expects JOB_ID (already validated by plan.py) in the environment.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
KIT="$ROOT/kit"
JOB="${JOB_ID:?JOB_ID missing}"
JOBDIR="$ROOT/jobs/$JOB"
BUILD="$JOBDIR/build"
OUT="$ROOT/out"; mkdir -p "$OUT" "$ROOT/ci-logs"
export GL=swiftshader                 # runners have no GPU: software WebGL, same pixels, slower
export NODE_PATH="$KIT/node_modules"
PY="$KIT/.venv/bin/python"
fail() { echo "::error::$*"; exit 1; }
publish() {                           # publish <files...>  -> GitHub Release job-<id>
  local tag="job-$JOB" n=0
  until gh release view "$tag" >/dev/null 2>&1 || gh release create "$tag" --title "$JOB" --notes "cloud-render outputs for $JOB" --target "${GITHUB_SHA:-HEAD}" >/dev/null 2>&1; do
    n=$((n+1)); [ $n -ge 4 ] && fail "could not create release $tag"; sleep 3
  done
  gh release upload "$tag" "$@" --clobber
}
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }
# master_filter <in.wav> [pre-filter, e.g. "alimiter=limit=0.8:attack=2:release=60,"]
# Two-pass loudnorm (measure, then apply linearly). Falls back to single pass when the measurement is unusable.
master_filter() {
  local in="$1" pre="${2:-}" j
  j=$(ffmpeg -hide_banner -nostats -i "$in" -af "${pre}loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1 | python3 -c "
import sys,re,json,math
t=sys.stdin.read(); m=re.findall(r'\{[^{}]*\"input_i\"[^{}]*\}',t,re.S)
try:
    d=json.loads(m[-1]); v={k:float(d[x]) for k,x in (('I','input_i'),('TP','input_tp'),('LRA','input_lra'),('thresh','input_thresh'),('offset','target_offset'))}
    assert all(math.isfinite(x) for x in v.values())
    print(f\"measured_I={v['I']}:measured_TP={v['TP']}:measured_LRA={v['LRA']}:measured_thresh={v['thresh']}:offset={v['offset']}:linear=true\")
except Exception:
    print('')
")
  if [ -n "$j" ]; then echo "${pre}loudnorm=I=-14:TP=-1.5:LRA=11:${j},aresample=48000"
  else echo "${pre}loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000"; fi
}
