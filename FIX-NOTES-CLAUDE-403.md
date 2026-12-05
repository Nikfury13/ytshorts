# Claude hosted-environment Chromium fix

The original setup called `npx playwright install chromium`, which downloads the browser from Playwright's AzureEdge hosts. Those hosts can be blocked by Claude's network proxy (HTTP 403).

This revision instead installs `@sparticuz/chromium` from npm and launches that bundled Chromium through Playwright. It also installs GSAP from npm rather than fetching it from cdnjs. Both browser renderers use the shared `kit/browser.cjs` launcher. Set `CHROME=/absolute/path/to/chrome` only if you want to override the bundled browser.

Run `bash kit/setup.sh` as usual. For `--voice`, the Kokoro/Parakeet model files are still fetched from their upstream GitHub release URLs; a separate network restriction on those URLs can still block voice-model setup.
