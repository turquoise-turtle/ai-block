# AGENTS.md

AI Block is a Manifest V3 Chrome extension for schools. Everything that ships is in `extension/` (`manifest.json`, `background.js`, `google.js`, `google.css`, `managed_schema.json`, `rules/`, `icons/`), and nothing else goes in there. It has no user-facing controls; every setting comes from managed policy. The shared rules in any parent `AGENTS.md` apply. Use Australian English in prose, and do not hard-wrap Markdown.

## Working on it

- `extension/manifest.json` and `extension/rules/*.json` are generated. Edit `lists/ai-sites.txt`, `lists/google-domains.txt` or `tools/build.mjs`, then run `node tools/build.mjs`. Bump `VERSION` in `tools/build.mjs` for a release.
- To add a site, add one line to `lists/ai-sites.txt` (the file's header explains the two entry forms), rebuild, and add a row to `RULE_TABLE` in `test/run.mjs`.
- Test with `cd test && npm ci && node run.mjs`. `node run.mjs rules` skips the live sites. Needs Node 22 or later. Google usually answers the automated browser with its "unusual traffic" page; the harness reports those checks as skipped. Do not work around that page; check Google by hand instead (README, Checking it works).
- The Web Store listing lives in `store/` (text and form answers in `store/listing.md`). `cd test && npm run assets` regenerates the icons, the promo tile and the blocked-site screenshot; `store/README.md` says how the Google Search screenshot is made. Keep `store/listing.md` in step with the manifest's permissions.
- Never add a popup, options page, or anything else a student could use to switch the extension off.
- Handover notes are in `.agent/STATE.md` and decisions in `.agent/DECISIONS.md` (git-ignored, like the sibling extensions).
- Keep the README, the store listing and anything else public to what the extension does and how to deploy it. What it does not cover, and which gap prompted it, stay in the local notes.
