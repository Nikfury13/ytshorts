#!/usr/bin/env bash
# Makes sure headless Chromium can create a WebGL context (software GL). Falls back to Playwright's Chromium.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../kit"
probe() {
node -e "
(async()=>{
 const {chromium}=require('playwright'); const {getLaunchOptions}=require('./browser.cjs');
 const b=await chromium.launch(await getLaunchOptions(['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']));
 const p=await b.newPage(); await p.setContent('<canvas id=c></canvas>');
 const v=await p.evaluate(()=>{const g=document.getElementById('c').getContext('webgl2')||document.getElementById('c').getContext('webgl');return g?g.getParameter(g.VERSION):null});
 await b.close(); console.log('WebGL:',v||'NONE'); process.exit(v?0:2);
})().catch(e=>{console.error('probe failed:',e.message);process.exit(3)})"
}
if probe; then echo "browser: bundled Chromium OK"; exit 0; fi
echo "::warning::bundled Chromium failed the WebGL probe; installing Playwright Chromium"
npx --yes playwright@1.49.1 install --with-deps chromium || { echo "::error::could not install a fallback browser"; exit 1; }
P=$(node -e "console.log(require('playwright').chromium.executablePath())")
export CHROME="$P"; [ -n "${GITHUB_ENV:-}" ] && echo "CHROME=$P" >> "$GITHUB_ENV"
probe || { echo "::error::no browser can create a WebGL context on this runner"; exit 1; }
echo "browser: fallback Chromium OK ($P)"
