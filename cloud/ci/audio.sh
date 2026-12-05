#!/usr/bin/env bash
# Stage "audio": voice (or the supplied take) -> word timings -> outputs the job needs for shots.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
python3 "$ROOT/cloud/ci/build_project.py" "$JOB"
cd "$BUILD"; mkdir -p audio
TTS="$ROOT/skills/stick-figure/engine/tools"
case "$VOICE_MODE" in
  kokoro)     "$PY" "$TTS/tts_kokoro.py" "$VOICE_NAME" "$VOICE_SPEED"; cp audio/vo_kokoro.wav audio/vo.wav ;;
  elevenlabs) [ -n "${ELEVENLABS_API_KEY:-}" ] || fail "voice.mode=elevenlabs needs the ELEVENLABS_API_KEY repo secret"
              "$PY" "$TTS/tts_elevenlabs.py" audio/vo_el.mp3; ffmpeg -v error -y -i audio/vo_el.mp3 -ac 1 -ar 44100 audio/vo.wav ;;
  supplied)   [ -s audio/vo.wav ] || fail "voice.mode=supplied but project/audio/vo.wav is missing" ;;
  *) fail "unknown voice mode $VOICE_MODE" ;;
esac
FILES=(audio/vo.wav)
if [ "$KIND" = "three" ]; then
  "$PY" "$KIT/words.py" audio/vo.wav script.json
  python3 captions.py audio/vo.words.json > captions.txt
  FILES+=(audio/vo.words.json captions.txt)
else   # stick-figure: same steps as make.sh
  ffmpeg -v error -y -i audio/vo.wav -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse" audio/vo_trim.wav && mv audio/vo_trim.wav audio/vo.wav
  "$PY" "$TTS/align.py" audio/vo.wav
  FILES+=(audio/words_new.json audio/words_ref.json audio/warp.json web/words.js web/warp.js)
  [ -f audio/lines.json ] && FILES+=(audio/lines.json)
fi
D=$(dur audio/vo.wav)
python3 - <<PY
import json
w=json.load(open('audio/vo.words.json' if '$KIND'=='three' else 'audio/words_new.json'))
json.dump({"voice_seconds": $D, "words": len(w), "wpm": round(len(w)/$D*60)}, open('audio_report.json','w'))
print(open('audio_report.json').read())
PY
FILES+=(audio_report.json)
rm -f "$OUT/audio-out.zip"; zip -q "$OUT/audio-out.zip" "${FILES[@]}"
publish "$OUT/audio-out.zip"
