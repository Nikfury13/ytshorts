# Runtime compatibility (V4)

The animation engines are source code, not a hosted video-rendering service. A complete MP4 render requires an environment with:
- a persistent filesystem and shell access;
- Python 3.9+;
- Node.js 18+ and npm;
- ffmpeg and ffprobe;
- Playwright, the bundled Chromium package and the project dependencies (installed by `bash kit/setup.sh`).

The ZIP includes the source `kit/` files, but not installed `node_modules`, the extracted Chromium executable, GSAP vendor copy or optional voice models. Run `bash kit/setup.sh` once. The setup log is kept at `kit/npm-install.log` so a failed package or postinstall is visible. To request the free local Kokoro voice and Parakeet word timing models, run `bash kit/setup.sh --voice`; this downloads roughly 1 GB of model files from their upstream release hosts.

`kit/browser.cjs` prefers bundled Chromium, then the `CHROME` environment variable, then a system Chrome/Chromium executable. If the machine has no usable GPU, try `GL=swiftshader` for software WebGL; it can be much slower. A cloud/chat-only Claude environment without a shell, filesystem, Node/npm or ffmpeg cannot render these engines to MP4. In that case `/shorts` must return a clearly labelled render handoff package, not pretend that a video was rendered.

## V4 export standard

- Native 1080×1920 portrait video; do not upscale a 720p intermediate and call it full HD.
- 30 fps default; 60 fps only when the chosen engine truly renders at 60 fps.
- H.264, yuv420p, CRF 16–18 and `+faststart` for broad playback compatibility.
- AAC audio at 48 kHz where supported and 192 kb/s or higher.
- Run `skills/shorts/research/quality_check.py` on the final MP4 and visually inspect the contact sheet/stills. QC metrics do not replace watching the actual output.
