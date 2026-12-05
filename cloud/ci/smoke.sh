#!/usr/bin/env bash
# Environment self-test + speed benchmark. Writes out/smoke.json
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
{
echo "cpus: $(nproc)  mem: $(free -g | awk '/Mem/{print $2}') GB"; ffmpeg -version | head -1; node --version; python3 --version
} | tee "$OUT/env.txt"
cd "$ROOT/skills/zach-d-films/engine"
[ -e node_modules ] || ln -s ../../../kit/node_modules node_modules
S=$(date +%s.%N)
node render.mjs stills 1.5,8 "$OUT/smoke_stills" 2>&1 | tee "$OUT/still_timing.txt"
E=$(date +%s.%N)
SPF=$(python3 -c "print(round(($E-$S)/2,2))")
cd "$KIT"
"$PY" -c "import kokoro_onnx, sherpa_onnx, soundfile; print('voice stack imports OK')" || fail "voice stack failed to import"
ls models/kokoro-v1.0.onnx models/voices-v1.0.bin >/dev/null || fail "voice models missing"
ls -d models/sherpa-onnx-nemo-parakeet* >/dev/null || fail "word-timing model missing"
python3 - <<PY
import json
json.dump({"seconds_per_frame_incl_startup": $SPF, "cpus": $(nproc), "ok": True}, open("$OUT/smoke.json","w"))
print(open("$OUT/smoke.json").read())
PY
publish "$OUT/smoke.json" "$OUT/env.txt"
