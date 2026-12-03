// Regenerates the icon PNGs from store/icon.svg, the promo tile, and the
// Chrome Web Store screenshot of a blocked site (1280x800, 24-bit PNG) taken
// from the real extension on the real site.
//
//   cd test && npm ci && npm run assets
//
// The Google Search screenshot is not taken here: Google answers this browser
// with its "unusual traffic" page. store/README.md says how that one is made.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { EXT, ROOT, chromePath, launch } from './lib.mjs';

const STORE = path.join(ROOT, 'store');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const svg = fs.readFileSync(path.join(STORE, 'icon.svg'), 'utf8');

const plain = await puppeteer.launch({ executablePath: await chromePath(), pipe: true });
const page = await plain.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: path.join(EXT, 'icons', `icon-${size}.png`), omitBackground: true });
}
fs.copyFileSync(path.join(EXT, 'icons', 'icon-128.png'), path.join(STORE, 'icon-128.png'));

// Small promo tile, 440x280.
await page.setViewport({ width: 440, height: 280, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html><html lang="en-AU"><style>
  html,body{margin:0;height:100%}
  body{display:flex;align-items:center;justify-content:center;gap:28px;background:#f4f6fb;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1b2a4a}
  svg{width:128px;height:128px;flex:none}
  h1{margin:0 0 8px;font-size:40px;line-height:1;font-weight:700;letter-spacing:-0.5px}
  p{margin:0;font-size:17px;line-height:1.35;color:#4a587a;max-width:200px}
</style>${svg}<div><h1>AI Block</h1><p>AI chatbots and Google AI Mode, blocked by policy.</p></div></html>`);
await page.screenshot({ path: path.join(STORE, 'promo-small-440x280.png') });
await plain.close();

// A blocked AI site: Chrome's own page, which is all the extension shows.
const { browser } = await launch('store');
const shot = await browser.newPage();
await shot.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
await shot.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' }).catch(() => {});
await sleep(1500);
// Chrome swaps in its error page after the failed load, so the page handle
// from before the navigation cannot be used to capture it.
const target = (await browser.pages()).at(-1);
await target.screenshot({ path: path.join(STORE, 'screenshot-1-blocked-site.png') });
await browser.close();
console.log('Icons written to extension/icons, tile and blocked-site screenshot to store/.');
