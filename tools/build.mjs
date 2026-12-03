// Generates manifest.json and rules/*.json from lists/*.txt.
// Run after editing a list or the manifest template below:  node tools/build.mjs
// The generated files are kept in the folder so it loads unpacked as it is.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = '0.1.0';

const readList = (name) =>
  fs
    .readFileSync(path.join(ROOT, 'lists', name), 'utf8')
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim().toLowerCase())
    .filter(Boolean);

const writeJson = (file, value) =>
  fs.writeFileSync(path.join(ROOT, 'extension', file), JSON.stringify(value, null, 2) + '\n');

// "main_frame" has to be named: a rule without resourceTypes skips it.
const ALL_TYPES = [
  'main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object',
  'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'webtransport',
  'webbundle', 'other',
];

// ---- Google Search ---------------------------------------------------------

const googleHosts = readList('google-domains.txt').map((d) => `www.${d}`);

// AI Mode is the udm=50 search vertical on every Google domain. Google also
// accepts the digits percent-encoded, so the pattern covers udm=%35%30.
const AI_MODE = 'udm=(?:%3)?5(?:%3)?0';
const ANY_GOOGLE = '^https?://(?:[a-z0-9-]+\\.)*google\\.[a-z.]+';
const AI_MODE_URL = `${ANY_GOOGLE}/search\\?(?:[^#]*&)?${AI_MODE}(?:[&#]|$)`;
// The same, with a non-empty q on either side of udm.
const AI_MODE_URL_WITH_QUERY =
  `${ANY_GOOGLE}/search\\?(?:[^#]*&)?(?:q=[^&#]+(?:&[^#]*)?&${AI_MODE}(?:[&#]|$)|${AI_MODE}&(?:[^#]*&)?q=[^&#])`;

// Parameters that carry an AI Mode conversation. google.js strips the same
// ones; keep the two lists in step.
const AI_PARAMS = ['udm', 'aep', 'mstk', 'csuir', 'mtid', 'aioh', 'ntc', 'stkp', 'zs'];

const googleRules = [
  {
    // An AI Mode address with a question becomes the ordinary results for it.
    id: 1,
    priority: 3,
    action: { type: 'redirect', redirect: { transform: { queryTransform: { removeParams: AI_PARAMS } } } },
    condition: { regexFilter: AI_MODE_URL_WITH_QUERY, requestDomains: googleHosts, resourceTypes: ['main_frame'] },
  },
  {
    // An empty AI Mode page (google.com/ai lands here) becomes the home page.
    id: 2,
    priority: 2,
    action: { type: 'redirect', redirect: { transform: { path: '/', query: '' } } },
    condition: { regexFilter: AI_MODE_URL, requestDomains: googleHosts, resourceTypes: ['main_frame'] },
  },
  {
    // Redirects need host access, which the manifest asks for only on the
    // listed domains. Any other Google host is blocked outright instead.
    // It must exclude the listed domains: a redirect rule that matches but
    // lacks host access is dropped without falling back to a lower rule.
    id: 3,
    priority: 1,
    action: { type: 'block' },
    condition: { regexFilter: AI_MODE_URL, excludedRequestDomains: googleHosts, resourceTypes: ['main_frame'] },
  },
  {
    // The answers themselves. AI Mode can be entered from an ordinary results
    // page without a page load (the "Ask anything" box under an AI Overview),
    // so no navigation rule can catch it. Seen 3 December 2026: /async/folwr
    // for a first answer, /async/folif for a follow-up; other extensions
    // also list /async/folsrch.
    id: 4,
    priority: 1,
    action: { type: 'block' },
    condition: {
      regexFilter: `${ANY_GOOGLE}/async/fol`,
      resourceTypes: ALL_TYPES.filter((t) => t !== 'main_frame'),
    },
  },
];

// ---- AI sites --------------------------------------------------------------

const entries = readList('ai-sites.txt');
const badEntry = entries.find((e) => !/^[a-z0-9.-]+\.[a-z]{2,}(\/[a-z0-9/_.-]+)?$/.test(e));
if (badEntry) throw new Error(`lists/ai-sites.txt: cannot read "${badEntry}"`);

const wholeSites = entries.filter((e) => !e.includes('/'));
const pathEntries = entries.filter((e) => e.includes('/'));

const siteRules = [
  { id: 1, priority: 1, action: { type: 'block' }, condition: { requestDomains: wholeSites, resourceTypes: ALL_TYPES } },
  ...pathEntries.map((entry, i) => ({
    id: 100 + i,
    priority: 1,
    action: { type: 'block' },
    // "^" ends the path segment, so /chat does not also catch /chatter.
    condition: { urlFilter: `||${entry}^`, resourceTypes: ALL_TYPES },
  })),
];

// ---- Manifest --------------------------------------------------------------

const googlePatterns = googleHosts.map((host) => `*://${host}/*`);

const manifest = {
  manifest_version: 3,
  name: 'AI Block',
  version: VERSION,
  description:
    'Blocks AI chatbots, and AI Mode and AI Overviews in Google Search. Nothing for students to switch off; settings come from policy.',
  icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
  // 105 for :has() in google.css; the Navigation API used by google.js is older.
  minimum_chrome_version: '105',
  permissions: ['declarativeNetRequest', 'storage'],
  host_permissions: googlePatterns,
  storage: { managed_schema: 'managed_schema.json' },
  background: { service_worker: 'background.js' },
  declarative_net_request: {
    rule_resources: [
      { id: 'google', enabled: true, path: 'rules/google.json' },
      { id: 'sites', enabled: true, path: 'rules/sites.json' },
    ],
  },
  content_scripts: [
    { matches: googlePatterns, css: ['google.css'], js: ['google.js'], run_at: 'document_start' },
  ],
};

if (manifest.description.length > 132) throw new Error(`Description is ${manifest.description.length} characters; the Web Store allows 132.`);

writeJson('rules/google.json', googleRules);
writeJson('rules/sites.json', siteRules);
writeJson('manifest.json', manifest);
console.log(`Built ${VERSION}: ${googleHosts.length} Google domains, ${wholeSites.length} sites, ${pathEntries.length} path entries.`);
