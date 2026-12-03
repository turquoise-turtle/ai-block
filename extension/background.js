'use strict';

// The blocking itself is the static rules in rules/*.json, which Chrome
// applies without this worker running. The worker only wakes on install,
// browser start and policy changes, to switch rulesets off or add the
// administrator's own domains.

const ALLOW_RULE_ID = 1;
const BLOCK_RULE_ID = 2;

// "main_frame" has to be named: a rule without resourceTypes skips it.
const ALL_TYPES = [
  'main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object',
  'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'webtransport',
  'webbundle', 'other',
];

const HOSTNAME = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
// Allowing a Google Search domain would also allow every Google subdomain on
// it and quietly undo the AI Mode rules; that has its own setting.
const GOOGLE_SEARCH_HOST = /^(?:www\.)?google\.(?:[a-z]{2,3}|com?\.[a-z]{2})$/;

// Administrators paste all sorts: "https://Example.com/chat", "*.example.com".
// One malformed domain makes Chrome reject the whole rule, so anything that
// is not a plain hostname is dropped.
const toDomains = (value, { skipGoogleSearch = false } = {}) => {
  if (!Array.isArray(value)) return [];
  const domains = new Set();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const host = item
      .trim()
      .toLowerCase()
      .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
      .replace(/^\*\./, '')
      .replace(/[/?#:].*$/, '')
      .replace(/\.$/, '');
    if (!HOSTNAME.test(host)) {
      console.warn(`AI Block: ignoring "${item}", which is not a domain.`);
    } else if (skipGoogleSearch && GOOGLE_SEARCH_HOST.test(host)) {
      console.warn(`AI Block: ignoring "${item}" in allowed_domains; use block_google_ai_mode for Google Search.`);
    } else {
      domains.add(host);
    }
  }
  return [...domains];
};

const applyPolicy = async () => {
  let policy = {};
  try {
    policy = await chrome.storage.managed.get(null);
  } catch {}

  const rulesets = { google: policy.block_google_ai_mode !== false, sites: policy.block_ai_sites !== false };
  await chrome.declarativeNetRequest.updateEnabledRulesets({
    enableRulesetIds: Object.keys(rulesets).filter((id) => rulesets[id]),
    disableRulesetIds: Object.keys(rulesets).filter((id) => !rulesets[id]),
  });

  const allowed = toDomains(policy.allowed_domains, { skipGoogleSearch: true });
  const blocked = toDomains(policy.blocked_domains);
  const addRules = [];
  if (allowed.length) {
    addRules.push({
      id: ALLOW_RULE_ID,
      // Above every static rule, so an allowed domain always wins.
      priority: 100,
      action: { type: 'allow' },
      condition: { requestDomains: allowed, resourceTypes: ALL_TYPES },
    });
  }
  if (blocked.length) {
    addRules.push({
      id: BLOCK_RULE_ID,
      priority: 1,
      action: { type: 'block' },
      condition: { requestDomains: blocked, resourceTypes: ALL_TYPES },
    });
  }
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [ALLOW_RULE_ID, BLOCK_RULE_ID], addRules });
};

// One at a time, so an earlier run cannot finish last and leave stale rules.
let queue = Promise.resolve();
const queuePolicy = () => {
  queue = queue.then(applyPolicy).catch((error) => console.error('AI Block: could not apply policy.', error));
};

chrome.runtime.onInstalled.addListener(queuePolicy);
chrome.runtime.onStartup.addListener(queuePolicy);
// On a fresh install the policy can arrive a few seconds after the first run.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'managed') queuePolicy();
});
