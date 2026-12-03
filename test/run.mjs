// Checks the extension in the latest stable Chrome for Testing.
//   node run.mjs          rule table, then the live sites
//   node run.mjs rules    rule table and the stand-in page checks only (no network needed)
// Screenshots go to test/out/. Exits 1 if anything fails.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { OUT, launch } from './lib.mjs';

const only = process.argv[2];
const results = [];
let skipped = 0;
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Asks Chrome which rule would win for a request, without making it.
const outcome = (worker, url, type = 'main_frame', initiator) =>
  worker.evaluate(
    async (url, type, initiator) => {
      const { matchedRules } = await chrome.declarativeNetRequest.testMatchOutcome({ url, type, ...(initiator ? { initiator } : {}) });
      if (!matchedRules.length) return 'none';
      const id = matchedRules[0].ruleId;
      const set = matchedRules[0].rulesetId;
      const rules = set === '_dynamic' ? await chrome.declarativeNetRequest.getDynamicRules() : null;
      return rules ? rules.find((r) => r.id === id).action.type : `${set}:${id}`;
    },
    url,
    type,
    initiator
  );

const RULE_TABLE = [
  // [url, resource type, expected]
  ['https://www.google.com/search?q=sky&udm=50', 'main_frame', 'google:1'],
  ['https://www.google.com.au/search?udm=50&q=sky&hl=en', 'main_frame', 'google:1'],
  ['https://www.google.com/search?q=sky&hl=en&udm=%350&mstk=abc', 'main_frame', 'google:1'],
  ['https://www.google.com/search?udm=50&aep=11', 'main_frame', 'google:2'],
  ['https://www.google.co.nz/search?udm=50', 'main_frame', 'google:2'],
  ['https://ipv4.google.com/search?q=sky&udm=50', 'main_frame', 'google:3'],
  ['https://www.google.com/search?q=sky', 'main_frame', 'none'],
  ['https://www.google.com/search?q=sky&udm=14', 'main_frame', 'none'],
  ['https://www.google.com/search?q=sky&udm=2', 'main_frame', 'none'],
  ['https://www.google.com/search?q=udm%3D50', 'main_frame', 'none'],
  ['https://www.google.com/async/folif?q=x&udm=50', 'xmlhttprequest', 'google:4'],
  ['https://www.google.com.au/async/folwr?q=x', 'xmlhttprequest', 'google:4'],
  ['https://www.google.com/async/bgasy?hl=en', 'xmlhttprequest', 'none'],
  ['https://www.google.com/complete/search?q=x', 'xmlhttprequest', 'none'],
  ['https://chatgpt.com/', 'main_frame', 'sites:1'],
  ['https://chatgpt.com/backend-api/conversation', 'xmlhttprequest', 'sites:1'],
  ['https://claude.ai/new', 'main_frame', 'sites:1'],
  ['https://gemini.google.com/app', 'main_frame', 'sites:1'],
  ['https://copilot.microsoft.com/', 'main_frame', 'sites:1'],
  ['https://copilot.cloud.microsoft/', 'main_frame', 'sites:1'],
  ['https://www.perplexity.ai/search?q=x', 'main_frame', 'sites:1'],
  ['https://chat.deepseek.com/', 'main_frame', 'sites:1'],
  ['https://duck.ai/chat', 'main_frame', 'sites:1'],
  ['https://m365.cloud.microsoft/chat', 'main_frame', 'sites'],
  ['https://m365.cloud.microsoft/chat/?auth=2', 'main_frame', 'sites'],
  ['https://m365.cloud.microsoft/launch/word', 'main_frame', 'none'],
  ['https://www.office.com/chat?auth=2', 'main_frame', 'sites'],
  ['https://www.bing.com/copilotsearch?q=sky', 'main_frame', 'sites'],
  ['https://www.bing.com/search?q=sky', 'main_frame', 'none'],
  ['https://search.brave.com/ask?q=sky', 'main_frame', 'sites'],
  ['https://search.brave.com/search?q=sky', 'main_frame', 'none'],
  ['https://huggingface.co/chat/', 'main_frame', 'sites'],
  ['https://huggingface.co/docs', 'main_frame', 'none'],
  ['https://github.com/copilot', 'main_frame', 'sites'],
  ['https://github.com/copilot-extensions', 'main_frame', 'none'],
  ['https://x.com/i/grok', 'main_frame', 'sites'],
  ['https://x.com/home', 'main_frame', 'none'],
  ['https://docs.google.com/document/u/0/', 'main_frame', 'none'],
  ['https://classroom.google.com/', 'main_frame', 'none'],
  ['https://www.openai.com.evil.example/', 'main_frame', 'none'],
];

async function ruleTable() {
  const { browser, worker, version } = await launch('default');
  console.log(`\n== Rule table (${version}) ==`);
  for (const [url, type, want] of RULE_TABLE) {
    const got = await outcome(worker, url, type);
    check(`${want.padEnd(8)} ${type === 'main_frame' ? '' : `[${type}] `}${url}`, got === want || got.startsWith(`${want}:`), got === want ? '' : `got ${got}`);
  }
  await browser.close();

  const policy = {
    block_google_ai_mode: false,
    allowed_domains: ['https://Claude.ai/new', 'notebooklm.google.com', 'www.google.com', 'not a domain'],
    blocked_domains: ['*.newchatbot.example', 'example.org/path'],
  };
  const p = await launch('policy', policy);
  console.log('\n== Rule table with policy ==');
  await sleep(1500);
  const expectations = [
    ['https://claude.ai/new', 'allow'],
    ['https://notebooklm.google.com/', 'allow'],
    ['https://chatgpt.com/', 'sites:1'],
    ['https://app.newchatbot.example/', 'block'],
    ['https://example.org/', 'block'],
    // AI Mode is switched off by its own setting, not by allowing google.com.
    ['https://www.google.com/search?q=sky&udm=50', 'none'],
    ['https://gemini.google.com/app', 'sites:1'],
  ];
  for (const [url, want] of expectations) {
    const got = await outcome(p.worker, url);
    check(`${want.padEnd(8)} ${url}`, got === want, got === want ? '' : `got ${got}`);
  }
  await p.browser.close();
}


const visible = (page, selector) =>
  page.evaluate((selector) => {
    const shown = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden';
    };
    return [...document.querySelectorAll(selector)].filter(shown).length;
  }, selector);

// google.js and google.css against a stand-in page, so the check does not
// depend on Google serving this browser. The page does what Google's
// follow-up box does: rewrites its own address to an AI Mode one without
// loading anything. It also carries People also ask boxes in Google's markup
// (as seen 3 December 2026): one where every question is AI-answered, and one
// mixed with an ordinary question and a question whose AI answer has loaded.
const question = (id, body, marked) =>
  `<div jsname="yEVEwb" id="${id}"><div class="related-question-pair"><div jsname="YrZdPb"${marked ? ' data-evn' : ''}>${body}</div></div></div>`;
const STAND_IN_BODY = `<div id="rso">
  <div jsname="bq0EGf" id="paa-ai"><span role="heading">People also ask</span>${question('q1', 'Question', true)}${question('q2', 'Question', true)}</div>
  <div jsname="bq0EGf" id="paa-mixed"><span role="heading">People also ask</span>
    ${question('q-ai', 'Question', true)}
    ${question('q-plain', 'Question', false)}
    ${question('q-opened', 'Question<div data-attrid="SrpGenSumSummary"><strong>AI Overview</strong><div data-subtree="aimc">Answer</div>AI can make mistakes</div>', false)}
  </div>
  <a href="/result"><h3 id="result">An ordinary result</h3></a>
</div>`;
async function guard() {
  console.log('\n== In-page AI Mode guard (local stand-in page) ==');
  const loads = [];
  const server = http.createServer((req, res) => {
    // Chrome also asks for a favicon.
    if (req.url.startsWith('/search')) loads.push(req.url);
    res.setHeader('Content-Type', 'text/html');
    res.end(`<!doctype html><title>stand-in</title><script>
      if (!sessionStorage.getItem('went')) {
        sessionStorage.setItem('went', '1');
        setTimeout(() => history.replaceState(null, '', '/search?q=volcanoes&hl=en&mstk=abc&csuir=1&udm=50&aioh=3#aof=1'), 300);
      }
    </script>${STAND_IN_BODY}`);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const [name, policy, expectLeave] of [
    ['guard', null, true],
    ['guard-off', { block_google_ai_mode: false }, false],
    ['guard-overviews-shown', { hide_google_ai_overviews: false }, true],
  ]) {
    loads.length = 0;
    const { browser, newPage } = await launch(name, policy, ['http://127.0.0.1/*']);
    const page = await newPage();
    await page.goto(`${origin}/search?q=volcanoes&hl=en`, { waitUntil: 'domcontentloaded' });
    await sleep(2000);
    const url = new URL(page.url());
    const classes = await page.evaluate(() => document.documentElement.className);
    if (expectLeave) {
      check('Address rewritten to AI Mode: page reloads as ordinary results', loads.length === 2 && url.pathname + url.search + url.hash === '/search?q=volcanoes&hl=en', `${loads.length} loads, ended at ${url.pathname}${url.search}${url.hash}`);
      if (!policy) check('Default classes set on <html>', classes === 'aib-mode aib-overviews', classes);
    } else {
      check('With block_google_ai_mode off: left alone', loads.length === 1 && url.searchParams.get('udm') === '50', `${loads.length} loads, ended at ${url.search}`);
      check('With block_google_ai_mode off: only the overview class remains', classes === 'aib-overviews', classes);
    }
    const shown = Object.fromEntries(
      await Promise.all(['paa-ai', 'paa-mixed', 'q-ai', 'q-plain', 'q-opened', 'result'].map(async (id) => [id, (await visible(page, `#${id}`)) === 1]))
    );
    const got = Object.entries(shown).filter(([, on]) => on).map(([id]) => id).join(' ') || 'nothing';
    if (policy?.hide_google_ai_overviews === false) {
      check('With hide_google_ai_overviews off: People also ask left alone', Object.values(shown).every(Boolean), `visible: ${got}`);
    } else {
      check(`People also ask${policy ? ' (AI Mode allowed)' : ''}: all-AI box hidden, heading included`, !shown['paa-ai'], `visible: ${got}`);
      check(`People also ask${policy ? ' (AI Mode allowed)' : ''}: mixed box keeps only the ordinary question`, shown['paa-mixed'] && shown['q-plain'] && !shown['q-ai'] && !shown['q-opened'], `visible: ${got}`);
      check(`People also ask${policy ? ' (AI Mode allowed)' : ''}: ordinary result untouched`, shown.result, `visible: ${got}`);
    }
    await browser.close();
  }
  server.close();
}

const blockedNavigation = async (page, url) => {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    return false;
  } catch (e) {
    return /ERR_BLOCKED_BY_CLIENT/.test(e.message);
  }
};

async function live() {
  fs.mkdirSync(OUT, { recursive: true });
  const { browser, newPage, version } = await launch('default');
  console.log(`\n== Live sites, default settings (${version}) ==`);
  const page = await newPage();
  const captcha = () => /\/sorry\//.test(page.url());

  await page.goto('https://www.google.com/search?udm=50&q=why+is+the+sky+blue&hl=en', { waitUntil: 'domcontentloaded' });
  if (captcha()) {
    // Google will not serve this browser, but its challenge page says which
    // address it was asked for, and that is the one after our redirect.
    const asked = new URL(new URL(page.url()).searchParams.get('continue') || 'about:blank');
    check('AI Mode address redirects to ordinary results (as seen by Google\'s challenge page)', asked.pathname === '/search' && !asked.searchParams.has('udm') && asked.searchParams.get('q') === 'why is the sky blue', asked.href.slice(0, 90));
    console.log('SKIP  Google answered with its "unusual traffic" page, so the page checks cannot run from this browser.');
    skipped++;
  } else {
    const u = new URL(page.url());
    check('AI Mode address redirects to ordinary results', u.pathname === '/search' && !u.searchParams.has('udm') && u.searchParams.get('q') === 'why is the sky blue', page.url().slice(0, 90));

    await page.goto('https://www.google.com/ai', { waitUntil: 'domcontentloaded' });
    check('google.com/ai lands on the home page', new URL(page.url()).pathname === '/' && !/udm=50/.test(page.url()), page.url().slice(0, 80));
    await sleep(1500);
    check('Home page: no AI Mode button', (await visible(page, 'button[jsname="B6rgad"], a[href*="udm=50"]')) === 0);
    await page.screenshot({ path: path.join(OUT, 'google-home.png') });

    await page.goto('https://www.google.com/search?q=how+do+volcanoes+form&hl=en', { waitUntil: 'networkidle2' });
    await sleep(2000);
    const present = await page.evaluate(() => ({
      links: document.querySelectorAll('a[href*="udm=50"]').length,
      overview: document.querySelectorAll('[data-attnms], [data-subtree="aimc"]').length,
      results: document.querySelectorAll('#rso a h3').length,
    }));
    console.log(`     page has ${present.links} AI Mode links, ${present.overview} AI Overview hooks, ${present.results} results`);
    check('Results: AI Mode links hidden', (await visible(page, 'a[href*="udm=50"]')) === 0);
    check('Results: AI Overview hidden', (await visible(page, '[data-attnms], [data-subtree="aimc"]')) === 0);
    check('Results: no AI-answered People also ask questions', (await visible(page, '[jsname="YrZdPb"][data-evn], .related-question-pair [data-subtree="aimc"]')) === 0);
    check('Results: "Ask anything" box hidden', (await visible(page, 'textarea[aria-label="Ask anything"]')) === 0);
    const leftovers = await page.evaluate(() =>
      [...document.querySelectorAll('h1, h2, [role="heading"], button, [role="button"]')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1 && /^(AI Overview|AI Mode|Dive deeper in AI Mode|Show more AI Overview)$/i.test((el.innerText || el.getAttribute('aria-label') || '').trim());
        })
        .map((el) => `${el.tagName.toLowerCase()}: ${(el.innerText || el.getAttribute('aria-label')).trim()}`)
    );
    check('Results: no visible AI Overview or AI Mode labels', leftovers.length === 0, leftovers.join('; '));
    check('Results: ordinary results still shown', present.results >= 5 && (await visible(page, '#rso a h3')) >= 5);
    await page.screenshot({ path: path.join(OUT, 'google-results.png') });
  }

  for (const url of ['https://chatgpt.com/', 'https://claude.ai/', 'https://gemini.google.com/', 'https://copilot.microsoft.com/', 'https://m365.cloud.microsoft/chat', 'https://www.bing.com/copilotsearch?q=sky']) {
    check(`Blocked: ${url}`, await blockedNavigation(page, url));
  }
  // A fresh tab: the old one is sitting on Chrome's error page.
  const fresh = await newPage();
  for (const url of ['https://www.bing.com/search?q=sky', 'https://search.brave.com/search?q=sky', 'https://m365.cloud.microsoft/']) {
    const blocked = await blockedNavigation(fresh, url);
    check(`Not blocked: ${url}`, !blocked && !fresh.url().startsWith('chrome-error:'), fresh.url().slice(0, 80));
  }
  await browser.close();

  // With the AI Overview left visible, drive the follow-up box, which enters
  // AI Mode without a page load. The answer request must be blocked and the
  // student returned to ordinary results.
  const o = await launch('overviews-on', { hide_google_ai_overviews: false });
  console.log('\n== Live Google, AI Overviews left visible ==');
  const p2 = await o.newPage();
  const blockedRequests = [];
  p2.on('requestfailed', (r) => {
    if (/\/async\/fol/.test(r.url())) blockedRequests.push(`${new URL(r.url()).pathname} ${r.failure()?.errorText}`);
  });
  await p2.goto('https://www.google.com/search?q=how+do+volcanoes+form&hl=en', { waitUntil: 'networkidle2' });
  if (/\/sorry\//.test(p2.url())) {
    console.log('SKIP  Google answered with its "unusual traffic" page.');
    skipped++;
  } else {
    await sleep(2000);
    check('AI Overview shown when the policy says so', (await visible(p2, '[data-attnms], [data-subtree="aimc"]')) > 0);
    check('AI Mode links still hidden', (await visible(p2, 'a[href*="udm=50"]')) === 0);
    const box = await p2.$('textarea[aria-label="Ask anything"]');
    if (!box) {
      console.log('     No follow-up box on this page today; skipping the in-page AI Mode check.');
    } else {
      // The stylesheet hides the box; un-hide it to act as a student whose
      // interface language the selector does not cover.
      await p2.addStyleTag({ content: 'textarea[aria-label="Ask anything"]{display:block !important}' });
      await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await box.click();
      await p2.keyboard.type('what about shield volcanoes');
      const reloaded = p2.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => null);
      await p2.keyboard.press('Enter');
      await reloaded;
      await sleep(2500);
      check('Follow-up box: answer request blocked', blockedRequests.some((r) => /ERR_BLOCKED_BY_CLIENT/.test(r)), blockedRequests.join(', ') || 'no /async/fol request seen');
      check('Follow-up box: student returned to ordinary results', !/[?&]udm=50/.test(p2.url()) && /[?&]q=/.test(p2.url()), p2.url().slice(0, 100));
      await p2.screenshot({ path: path.join(OUT, 'google-after-follow-up.png') });
    }
  }
  await o.browser.close();
}

await ruleTable();
await guard();
if (only !== 'rules') await live();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed, ${skipped} skipped.`);
process.exit(failed.length ? 1 : 0);
