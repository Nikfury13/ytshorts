#!/usr/bin/env bash
# One-time setup for the animation skills: checks ffmpeg and Node, installs three.js,
# Playwright, bundled Chromium and GSAP from npm, then warms up HyperFrames. Safe to run again.
#   bash kit/setup.sh            # enough for every quick skill and the two engines' pictures
#   bash kit/setup.sh --voice    # also makes kit/.venv with the free voice (Kokoro) and word timings (Parakeet), ~1 GB of models
set -euo pipefail
KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
say() { printf '\033[1m%s\033[0m\n' "$*"; }

command -v ffmpeg >/dev/null || { echo "ffmpeg is missing. Mac: brew install ffmpeg"; exit 1; }
command -v ffprobe >/dev/null || { echo "ffprobe is missing. Install the full ffmpeg package, including ffprobe."; exit 1; }
command -v node >/dev/null || { echo "Node.js 18+ is missing. Mac: brew install node"; exit 1; }
command -v npm >/dev/null || { echo "npm is missing. Reinstall Node.js 18+ with npm."; exit 1; }
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 18 ? 0 : 1)' || { echo "Node.js 18+ is required; detected $(node --version)."; exit 1; }
PY=$(command -v python3) || { echo "python3 is missing"; exit 1; }
"$PY" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)' || { echo "python 3.9+ is needed"; exit 1; }

say "installing three.js, Playwright, bundled Chromium and GSAP from npm"
# Playwright's normal postinstall/browser installer contacts AzureEdge, which is
# blocked in some hosted Claude environments. Chromium is instead shipped in the
# @sparticuz/chromium npm package. Keep the full npm output: --silent can hide the
# actual failing package/postinstall and makes diagnosis unnecessarily difficult.
NPM_LOG="$KIT/npm-install.log"
if ! (cd "$KIT" && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund) 2>&1 | tee "$NPM_LOG"; then
  echo "npm dependency installation failed. Full log: $NPM_LOG"
  tail -n 80 "$NPM_LOG" || true
  exit 1
fi

say "verifying installed renderer dependencies"
node - "$KIT" <<'NODE'
const path = require('path');
const kit = process.argv[2];
for (const name of ['playwright', 'three', 'gsap', '@sparticuz/chromium']) {
  try {
    require.resolve(path.join(kit, 'node_modules', name));
    console.log(`OK: ${name}`);
  } catch (err) {
    console.error(`MISSING: ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}
NODE

say "checking bundled Chromium"
node - "$KIT" <<'NODE'
const path = require('path');
const kit = process.argv[2];
const chromium = require(path.join(kit, 'node_modules/@sparticuz/chromium'));
chromium.executablePath().then(p => {
  console.log(`Chromium ready: ${p}`);
}).catch(err => {
  console.error('Could not extract bundled Chromium:', err.message);
  process.exit(1);
});
NODE

mkdir -p "$KIT/vendor"
if [ ! -s "$KIT/vendor/gsap.min.js" ]; then
  cp "$KIT/node_modules/gsap/dist/gsap.min.js" "$KIT/vendor/gsap.min.js"
fi

say "warming up HyperFrames (first run downloads it)"
npx --yes hyperframes@0.8.34 --version >/dev/null 2>&1 || echo "warning: could not run hyperframes yet; the first render will retry"

if [ "${1:-}" = "--voice" ] || [ "${1:-}" = "--stick" ]; then
  if [ ! -x "$KIT/.venv/bin/python" ]; then
    say "making kit/.venv"
    "$PY" -m venv "$KIT/.venv"
  fi
  "$KIT/.venv/bin/python" -m pip install --upgrade pip
  "$KIT/.venv/bin/python" -m pip install numpy scipy soundfile kokoro-onnx sherpa-onnx
  M="$KIT/models"
  mkdir -p "$M"
  say "downloading the voice and word-timing models (about 1 GB, once)"
  [ -s "$M/kokoro-v1.0.onnx" ] || curl --fail --location --retry 3 -o "$M/kokoro-v1.0.onnx" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
  [ -s "$M/voices-v1.0.bin" ] || curl --fail --location --retry 3 -o "$M/voices-v1.0.bin" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
  if ! ls -d "$M"/sherpa-onnx-nemo-parakeet* >/dev/null 2>&1; then
    curl --fail --location --retry 3 -o "$M/p.tar.bz2" https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2
    (cd "$M" && tar xjf p.tar.bz2 && rm p.tar.bz2)
  fi
fi
say "ready"
