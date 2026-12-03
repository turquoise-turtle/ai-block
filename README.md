# AI Block

A minimal Manifest V3 Chrome extension for schools. It blocks the major AI chatbots, and it blocks AI Mode and hides AI Overviews in Google Search. There is no popup, options page or user-facing control, so students have nothing to switch off. Every setting comes from managed policy.

It is built to be cheap on low-end Chromebooks. The blocking is done by the browser's own network layer from static rule files, before any page script runs. The service worker wakes only on install, browser start and policy changes. The only page script is a few lines on Google Search.

## What gets blocked

| Situation | How it is handled |
| --- | --- |
| Opening an AI site: ChatGPT, Claude, Gemini, Copilot (personal and work), Perplexity, DeepSeek, Grok, Meta AI, Character.AI and the rest of the roughly 80 sites in [lists/ai-sites.txt](lists/ai-sites.txt) | A `declarativeNetRequest` rule blocks every request to the site. Chrome shows its own "blocked by an extension" page. The site never loads, and pages on other sites that embed it get nothing either. |
| The AI page of a site students otherwise need: `bing.com/copilotsearch`, `search.brave.com/ask`, `m365.cloud.microsoft/chat`, `office.com/chat`, `huggingface.co/chat`, `github.com/copilot`, `x.com/i/grok` | The same, for that path only. The rest of the site works. |
| Opening Google AI Mode by its address (`/search?udm=50`, `google.com/ai`), on any of Google's 187 country domains | A redirect rule sends the student to the ordinary results for the same search, or to the Google home page if there was no search. |
| Entering AI Mode from an ordinary results page without a page load (the "Ask anything" box under an AI Overview) | A rule blocks the requests that fetch AI Mode's answers (`/async/fol…`), so nothing comes back. The page script notices the address change and reloads the ordinary results. |
| The AI Mode tab, the AI Mode button in the search box, and links into AI Mode | Hidden by CSS, so students are not led to something that will not work. |
| The AI Overview box above the results | Hidden by CSS. |
| People also ask, whose answers are now AI Overviews | The questions that open an AI Overview are hidden by CSS, and the whole box with them when no other question is left. In practice that is the whole box. |

## Settings

Every setting comes from managed policy only. With no policy, everything in the table above is on. The schema is in [extension/managed_schema.json](extension/managed_schema.json).

| Policy | Type | Default | Effect |
| --- | --- | --- | --- |
| `block_ai_sites` | boolean | `true` | Block the built-in list of AI sites. |
| `block_google_ai_mode` | boolean | `true` | Block AI Mode in Google Search and hide the buttons that lead to it. |
| `hide_google_ai_overviews` | boolean | `true` | Hide the AI Overview box on Google results, and the People also ask questions that are answered by one. |
| `blocked_domains` | array of strings | empty | Extra domains to block, without waiting for a new version. Each entry covers the domain and its subdomains. |
| `allowed_domains` | array of strings | empty | Domains that are never blocked, even if listed. Each entry covers the domain and its subdomains. Google Search domains are ignored here; use `block_google_ai_mode`. |

Entries can be pasted as an address (`https://example.com/page`) or with a wildcard (`*.example.com`); only the domain is used. Anything that is not a domain is ignored, with a note in the service worker console.

There are two example files with the same settings, because the Google Admin console wants a different shape from everything else:

- [policy.admin-console.example.json](policy.admin-console.example.json) is for the Admin console. Each value is wrapped in an object with a `Value` key, spelled with a capital V.
- [policy.example.json](policy.example.json) has plain values, for a macOS configuration profile, the Linux policy file and the Windows registry.

Policy changes take effect without a restart, and on open Google tabs without a reload.

## Deployment

1. Zip the `extension` folder (see below) and publish it to the Chrome Web Store as an unlisted or private item, or self-host a packed `.crx` with an update manifest. Force installation needs one of these; the extension ID comes from the listing.
2. In the Google Admin console go to Devices, Chrome, Apps & extensions, Users & browsers, pick the organisational unit or group, add the extension by ID and set it to Force install.
3. Optionally open the extension's entry and paste settings into Policy for extensions, in the `Value`-wrapped shape. Without the wrapper the policy does not reach the extension.
4. Check `chrome://policy` on a managed device. Any settings should appear under the extension's ID with status OK.

Everything in `extension/` ships, and nothing outside it does:

```bash
(cd extension && zip -r ../ai-block.zip . -x '*.DS_Store')
```

The text, screenshots and form answers for the store listing are in [store/](store/README.md).

Recommended companion policies: `DeveloperToolsAvailability` set to 2, `IncognitoModeAvailability` set to 1 and `BrowserGuestModeEnabled` set to false, and `ExtensionInstallBlocklist` set to `*` with your own allow list so a second extension cannot interfere. Keep `AIModeSettings` and `GenAiDefaultSettings` as they are: they cover AI built into Chrome itself (the address bar, the new tab page, the side panel), which no extension can reach.

## Adding sites

For a quick fix, add the domain to `blocked_domains` in the Admin console. It applies within minutes and needs no new version.

To add it for good, put one line in [lists/ai-sites.txt](lists/ai-sites.txt), then:

```bash
node tools/build.mjs
```

`extension/manifest.json` and `extension/rules/*.json` are generated by that script; do not edit them by hand. Bump `VERSION` in [tools/build.mjs](tools/build.mjs), zip, and upload the new version.

## Files

| File | Purpose |
| --- | --- |
| `extension/manifest.json` | Generated. Permissions are `declarativeNetRequest` and `storage`, plus host access to `www.google.*` only (the redirect and the page script need it). |
| `extension/rules/google.json` | Generated. Four rules: two redirects for AI Mode addresses, a block for AI Mode on any other Google host, and a block for AI Mode's answer requests. |
| `extension/rules/sites.json` | Generated from `lists/ai-sites.txt`. |
| `extension/background.js` | Service worker. Turns policy into two extra rules (allowed and extra blocked domains) and switches the rule files on or off. Idle otherwise. |
| `extension/google.js`, `extension/google.css` | Run on `www.google.*`. Hide the AI Mode buttons and the AI Overview, and leave AI Mode when Google enters it without a page load. |
| `extension/managed_schema.json` | The settings an administrator can set. |
| `extension/icons/` | Generated from `store/icon.svg`. |
| `policy.*.example.json` | Example settings, in the two shapes described above. |
| `lists/` | The source lists: AI sites, and Google's country domains. |
| `tools/build.mjs` | Generates the manifest and rules from the lists. |
| `test/` | Checks against the latest stable Chrome for Testing, and the script that makes the icons and store images. |
| `store/` | Chrome Web Store listing: text, form answers, icon source, screenshots. |

## Checking it works

For a quick trial, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select the `extension` folder. Then, signed out of Google:

1. Open `chatgpt.com`, `claude.ai`, `gemini.google.com` and `copilot.microsoft.com`. Each should show Chrome's "blocked" page.
2. Search Google for something that usually gets an AI Overview, such as "how do volcanoes form". There should be no AI Overview, no AI Mode tab, no AI Mode button in the search box, and no People also ask box. The ordinary results should be unchanged.
3. Open `google.com/ai`. You should land on the Google home page. Open `google.com/search?udm=50&q=test`. You should land on ordinary results for "test".
4. Open `bing.com/copilotsearch?q=test`. It should be blocked, while an ordinary Bing search works.

The automated checks do the same, plus a table of 47 addresses checked against the rules without visiting them:

```bash
cd test && npm ci && node run.mjs
```

Google usually answers an automated browser with its "unusual traffic" page. The harness then reports the Google page checks as skipped and still confirms the redirect from the address Google says it was asked for. Steps 2 and 3 above are the check that matters for Google.

## Licence

MIT; see [LICENSE](LICENSE).
