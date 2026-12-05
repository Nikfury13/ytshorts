# Animation Skills V4 — Premium Shorts Edition

## What changed

- Upgraded `/shorts` to a premium production profile: native vertical Full HD, more deliberate cinematography, continuity sheets for recurring characters/props, mobile-safe captions, stronger audio mastering guidance and a mandatory technical + visual inspection loop.
- Added `skills/shorts/research/quality_check.py` to inspect MP4 duration, 9:16 aspect ratio, resolution, frame rate, codecs, audio stream, sample rate, loudness, black intervals, frozen intervals and silence intervals. It writes a machine-readable JSON report and distinguishes hard errors from items that need human review.
- The Zach 3D cartoon engine now renders at native 1080×1920 rather than 720×1280 followed by an upscale.
- Hardened the Zach renderer: explicit native Full HD viewport, safer local static-file serving, browser page-error reporting, validated render ranges, ffmpeg exit-code checks and H.264 fast-start export.
- Improved Chromium selection: bundled browser first, then `CHROME`, then an installed system browser.
- Improved setup diagnostics: npm install output is no longer hidden, the npm log is retained, required packages are checked after install, and model downloads retry transient failures.
- Updated plugin version to 2.0.0. Existing skill names and commands are preserved.

## Quality gate

`python3 skills/shorts/research/quality_check.py <final.mp4> --json <final>.qc.json`

Default checks expect 20–40 seconds, 9:16, at least 1080×1920 and at least 29 fps. Pass custom duration bounds for explicit runtime requests. Black/freeze/silence findings are warnings because intentional pauses, fades and held frames can be valid creative choices; inspect their timestamps.

## Runtime note

V4 does not bundle an online render service. Full MP4 rendering still requires the documented local runtime. Chat-only environments should provide a render handoff rather than invent a completed MP4.


# V5 (cloud edition)
- New `cloud-render` skill + `cloudctl.py`: Claude pushes small job files to GitHub; Actions renders, masters, QCs and publishes the MP4 to a Release.
- `.github/workflows/cloud-render.yml` (smoke / audio / stills / render), `warm-cache.yml`, `cloud/ci/*`.
- Zach renderer: new `frames` and `info` modes (exact frame ranges so parallel shards join with no dropped or repeated frame).
- `/shorts`: cloud mode is the default when `cloudctl.py doctor` passes.
