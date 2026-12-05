#!/usr/bin/env bash
# Stage "render", final job: join shards (stream copy, no re-encode), master audio, mux, QC, publish.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
python3 "$ROOT/cloud/ci/build_project.py" "$JOB"
cd "$OUT"; ls shard/*.mp4 >/dev/null || fail "no shards were downloaded"
for f in $(ls shard/*.mp4 | sort); do echo "file '$PWD/$f'"; done > list.txt
ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy silent.mp4
VDUR=$(dur silent.mp4)
if [ "$KIND" = "three" ]; then
  NF=$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames -of csv=p=0 silent.mp4)
  [ "$NF" = "$TOTAL_FRAMES" ] || fail "frame count mismatch: joined video has $NF frames, expected $TOTAL_FRAMES (a shard is missing or wrong)"
  AUDIO="$BUILD/audio/vo.wav"; PRE=""
else
  (cd "$BUILD" && "$PY" audio.py)
  AUDIO="$BUILD/audio/mix.wav"; PRE="alimiter=limit=0.8:attack=2:release=60,"
  N=$(ls shard/*.mp4 | wc -l); [ "$N" = "$N_SHOTS" ] || fail "expected $N_SHOTS shot files, got $N"
fi
ADUR=$(dur "$AUDIO")
python3 -c "import sys;v,a=$VDUR,$ADUR;sys.exit(0 if v>=a-0.25 else 1)" || fail "picture ($VDUR s) is shorter than the audio ($ADUR s): the short would cut off narration; fix DURATION/shots"
FILTER=$(master_filter "$AUDIO" "$PRE")
ffmpeg -v error -y -i silent.mp4 -i "$AUDIO" -filter_complex "[1:a]${FILTER},apad[a]" -map 0:v -map "[a]" -t "$VDUR" \
  -c:v copy -c:a aac -b:a 192k -movflags +faststart final.mp4
echo "final: $(dur final.mp4) s (picture $VDUR s, audio $ADUR s)"
set +e
python3 "$ROOT/skills/shorts/research/quality_check.py" final.mp4 --json final.qc.json --min-duration "$QC_MIN" --max-duration "$QC_MAX"
echo "qc exit code: $?"
set -e
python3 "$KIT/anim.py" sheet final.mp4 final.sheet.jpg 8
mkdir -p frames; N=12; R=$(python3 -c "print($N/$(dur final.mp4))")
ffmpeg -v error -y -i final.mp4 -vf "fps=$R,scale=810:-2" -q:v 3 frames/f_%02d.jpg
ffmpeg -v error -y -ss 0 -i final.mp4 -frames:v 1 -vf scale=810:-2 -q:v 3 frames/f_00_first.jpg
ffmpeg -v error -y -sseof -0.2 -i final.mp4 -frames:v 1 -vf scale=810:-2 -q:v 3 frames/f_99_last.jpg
rm -f final-frames.zip; (cd frames && zip -q ../final-frames.zip *)
publish final.mp4 final.qc.json final.sheet.jpg final-frames.zip
