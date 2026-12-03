'use strict';

// Runs on Google Search pages. The network rules in rules/google.json do the
// blocking; this script hides the buttons that lead to AI Mode (google.css)
// and gets the student out of AI Mode when Google switches to it without
// loading a page.
(() => {
  const MODE_CLASS = 'aib-mode';
  const OVERVIEWS_CLASS = 'aib-overviews';
  // Keep in step with AI_PARAMS in tools/build.mjs.
  const AI_PARAMS = ['udm', 'aep', 'mstk', 'csuir', 'mtid', 'aioh', 'ntc', 'stkp', 'zs'];
  const root = document.documentElement;
  let blockMode = true;

  // Storage reads are asynchronous, so the defaults go on straight away to
  // avoid a flash of AI Overview before the policy arrives.
  root.classList.add(MODE_CLASS, OVERVIEWS_CLASS);

  const inAiMode = () =>
    location.pathname === '/search' && new URLSearchParams(location.search).getAll('udm').includes('50');

  // The "Ask anything" box under an AI Overview turns the results page into
  // AI Mode by rewriting the address (history.replaceState), with no page
  // load for a network rule to redirect. The answer request is blocked, so
  // the student would be left on a dead chat screen; load the ordinary
  // results for the same search instead. replace() keeps Back from returning
  // to the dead screen.
  const leaveAiMode = () => {
    if (!blockMode || !inAiMode()) return;
    const url = new URL(location.href);
    for (const param of AI_PARAMS) url.searchParams.delete(param);
    url.hash = '';
    if (!url.searchParams.get('q')) {
      url.pathname = '/';
      url.search = '';
    }
    location.replace(url.href);
  };

  // Every setting comes only from managed policy (managed_schema.json), so
  // students have nothing to change. Unset values keep the defaults.
  const loadSettings = async () => {
    let managed = {};
    try {
      managed = await chrome.storage.managed.get(null);
    } catch {}
    blockMode = managed.block_google_ai_mode !== false;
    root.classList.toggle(MODE_CLASS, blockMode);
    root.classList.toggle(OVERVIEWS_CLASS, managed.hide_google_ai_overviews !== false);
    leaveAiMode();
  };

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'managed') loadSettings();
  });
  loadSettings();

  // The Navigation API reports address changes the page makes itself, which
  // popstate does not. The other two are for Back, Forward and pages restored
  // from the back/forward cache.
  if (window.navigation) navigation.addEventListener('currententrychange', leaveAiMode);
  window.addEventListener('popstate', leaveAiMode);
  window.addEventListener('pageshow', leaveAiMode);
})();
