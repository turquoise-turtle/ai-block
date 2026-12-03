// Launches the newest cached Chrome for Testing with a staged copy of the
// extension. Policy variants get a shim in front of the scripts, because
// managed policy cannot be set on a developer machine without admin rights.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, 'test', 'out');
// Everything in here ships, and nothing else does.
export const EXT = path.join(ROOT, 'extension');

export async function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const b = await import('@puppeteer/browsers');
  const cacheDir = process.env.PUPPETEER_CACHE_DIR || path.join(os.homedir(), '.cache', 'puppeteer');
  const platform = b.detectBrowserPlatform();
  let buildId;
  try {
    buildId = await b.resolveBuildId(b.Browser.CHROME, platform, b.BrowserTag.STABLE);
  } catch {
    const cached = (await b.getInstalledBrowsers({ cacheDir })).filter((x) => x.browser === b.Browser.CHROME);
    if (!cached.length) throw new Error('Cannot look up the latest Chrome and none is cached.');
    buildId = cached.map((x) => x.buildId).sort((x, y) => y.localeCompare(x, undefined, { numeric: true }))[0];
  }
  const executablePath = b.computeExecutablePath({ browser: b.Browser.CHROME, buildId, cacheDir });
  if (!fs.existsSync(executablePath)) {
    console.error(`Downloading Chrome for Testing ${buildId}...`);
    await b.install({ browser: b.Browser.CHROME, buildId, cacheDir });
  }
  return executablePath;
}

export function stage(name, policy, extraMatches = []) {
  const dir = path.join(OUT, 'ext', name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(EXT, dir, { recursive: true, filter: (src) => path.basename(src) !== '.DS_Store' });
  if (extraMatches.length) {
    const file = path.join(dir, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    manifest.content_scripts[0].matches.push(...extraMatches);
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
  }
  if (policy) {
    const shim =
      `{ const policy = ${JSON.stringify(policy)};\n` +
      `  Object.defineProperty(chrome.storage.managed, 'get', { value: () => Promise.resolve(policy) }); }\n`;
    for (const f of ['background.js', 'google.js']) {
      fs.writeFileSync(path.join(dir, f), shim + fs.readFileSync(path.join(dir, f), 'utf8'));
    }
  }
  return dir;
}

export async function launch(name, policy, extraMatches) {
  const puppeteer = (await import('puppeteer')).default;
  const browser = await puppeteer.launch({
    headless: process.env.HEADFUL ? false : true,
    pipe: true,
    executablePath: await chromePath(),
    enableExtensions: [stage(name, policy, extraMatches)],
    args: ['--lang=en-AU', '--mute-audio'],
  });
  const target = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('/background.js'), { timeout: 15000 });
  const worker = await target.worker();
  const newPage = async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    return page;
  };
  return { browser, worker, newPage, version: await browser.version() };
}
