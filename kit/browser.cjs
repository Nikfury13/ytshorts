// Shared headless Chromium launcher for the browser-rendered animation engines.
// Prefers the bundled Chromium (no Playwright AzureEdge download needed), then
// falls back to CHROME or a discoverable system browser when the bundle is absent.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
let bundledChromium = null;
try { bundledChromium = require('@sparticuz/chromium'); } catch { /* system Chrome fallback below */ }

function findSystemChrome() {
  const candidates = process.platform === 'win32'
    ? ['chrome.exe']
    : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome'];
  for (const name of candidates) {
    try {
      const found = execFileSync(process.platform === 'win32' ? 'where' : 'which', [name], {
        encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
      }).trim().split(/\r?\n/)[0];
      if (found) return found;
    } catch { /* try next browser name */ }
  }
  return null;
}

async function getLaunchOptions(extraArgs = []) {
  const explicit = process.env.CHROME;
  if (explicit) {
    return {
      executablePath: path.resolve(explicit), headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', ...extraArgs],
    };
  }

  if (bundledChromium) {
    try {
      const executablePath = await bundledChromium.executablePath();
      return { executablePath, headless: true, args: [...bundledChromium.args, ...extraArgs] };
    } catch (error) {
      console.warn(`[browser] Bundled Chromium could not be extracted: ${error.message}`);
    }
  }

  const systemChrome = findSystemChrome();
  if (systemChrome) {
    console.warn(`[browser] Using system Chromium: ${systemChrome}`);
    return {
      executablePath: systemChrome, headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', ...extraArgs],
    };
  }

  throw new Error('No Chromium executable is available. Run `bash kit/setup.sh` to install the bundled browser, or set CHROME=/absolute/path/to/chrome.');
}

module.exports = { getLaunchOptions };
