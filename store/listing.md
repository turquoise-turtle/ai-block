# Chrome Web Store listing

Text and answers to paste into the Developer Dashboard. Keep this in step with `extension/manifest.json`: a new permission needs a new justification here and in the dashboard.

## Package

```bash
(cd extension && zip -r ../ai-block.zip . -x '*.DS_Store')
```

## Store listing tab

**Name** (from the manifest): AI Block

**Summary** (from the manifest, 129 of 132 characters): Blocks AI chatbots, and AI Mode and AI Overviews in Google Search. Nothing for students to switch off; settings come from policy.

**Category:** Education

**Language:** English

**Description:**

```text
AI Block is for schools and other managed fleets that need AI chatbots out of reach in Chrome. It is meant to be force-installed from the Google Admin console. It has no popup, no options page and no switch of any kind, so there is nothing for a student to turn off. Every setting comes from managed policy.

WHAT IT BLOCKS

• AI chatbot sites: ChatGPT, Claude, Gemini, Microsoft Copilot (personal and work), Perplexity, DeepSeek, Grok, Meta AI, Character.AI and about 70 more, including homework solvers, AI writing tools and image, video and voice generators. Chrome shows its usual "blocked" page.
• The AI page of sites students otherwise need, leaving the rest of the site alone: Bing's Copilot Search, Brave Search's Ask, Copilot chat in Microsoft 365, Hugging Face chat, GitHub Copilot chat and Grok on X.
• Google AI Mode, on all of Google's country domains. Opening it by address goes to the ordinary results for the same search. Entering it from the box under an AI Overview is stopped as well.
• The AI Mode tab and buttons, the AI Overview box, and the People also ask questions that are answered by an AI Overview are hidden on Google Search.

Ordinary Google Search, Google Workspace, Bing, Brave Search and Microsoft 365 keep working.

SETTINGS (MANAGED POLICY ONLY)

• block_ai_sites: block the built-in list of AI sites (default on).
• block_google_ai_mode: block AI Mode in Google Search (default on).
• hide_google_ai_overviews: hide AI Overviews on Google Search (default on).
• blocked_domains: extra sites to block, without waiting for an update.
• allowed_domains: sites to leave alone, for example a tool your school has approved.

With no policy set, everything is on. Policy changes apply without a restart.

LIGHT ON CHROMEBOOKS

The blocking is done by Chrome itself from rule files inside the extension, before a page loads. The extension's background script runs only on install, at browser start and when policy changes.

PRIVACY

Nothing is collected, stored or sent anywhere. The extension has no server, no analytics and downloads nothing. It never sees which pages are visited.

Source code, deployment steps and the full site list: https://github.com/turquoise-turtle/ai-block
```

**Graphic assets:**

| Slot | File |
| --- | --- |
| Store icon, 128 × 128 | `store/icon-128.png` (the same file as `extension/icons/icon-128.png`) |
| Screenshot 1, 1280 × 800 | `store/screenshot-1-blocked-site.png` |
| Screenshot 2, 1280 × 800 | `store/screenshot-2-google-search.png` (taken by hand; see `store/README.md`) |
| Small promo tile, 440 × 280 | `store/promo-small-440x280.png` |

**Homepage URL:** `https://github.com/turquoise-turtle/ai-block`

**Support URL:** `https://github.com/turquoise-turtle/ai-block/issues`

## Privacy practices tab

**Single purpose:**

```text
AI Block has one purpose: to stop AI chatbots being used in a managed Chrome browser. It blocks a list of AI sites and blocks and hides the AI features of Google Search (AI Mode and AI Overviews). It has no other function and no user interface.
```

**declarativeNetRequest justification:**

```text
This is how the blocking is done. Static rules in the package block requests to the listed AI sites, redirect Google AI Mode addresses (search?udm=50) to the ordinary results for the same search, and block the requests that fetch AI Mode answers. Two dynamic rules add the extra blocked domains and the allowed domains that an administrator sets by managed policy. The extension does not observe or log requests.
```

**storage justification:**

```text
Used only to read chrome.storage.managed, the settings an administrator applies by policy (which features are on, extra domains to block, domains to allow). The extension writes nothing to any storage area.
```

**Host permission justification:**

```text
Host access is limited to Google Search: www.google.com and the same host on Google's other country domains (the 187 domains Google publishes at google.com/supported_domains). It is needed for two things. First, declarativeNetRequest only applies a redirect rule where the extension has host access, and the extension redirects Google AI Mode addresses to ordinary search results. Second, a small content script and stylesheet on those pages hide the AI Mode buttons and AI Overview, and reload ordinary results if Google switches the page into AI Mode without a navigation. The script reads only the page's own address and the managed settings. It does not read search queries or page content for any other purpose and sends nothing anywhere. Sites on the block list need no host access, because blocking does not require it.
```

**Are you using remote code?** No. All code and rules are in the package.

**Data usage:** tick none of the data types. The extension collects no user data.

**Certifications:** tick all three (does not sell or transfer user data to third parties; does not use or transfer it for unrelated purposes; does not use or transfer it for creditworthiness or lending).

**Privacy policy URL:** `https://github.com/turquoise-turtle/ai-block/blob/main/PRIVACY.md`

## Distribution tab

- **Visibility:** Unlisted is enough for force installation by ID. Private restricts it to the Workspace domain. Public also works; the extension is harmless to others, but an ordinary user who installs it cannot change any setting.
- **Regions:** all.
- **Pricing:** free.

## Test instructions tab

```text
No account or sign-in is needed. With no managed policy the extension runs with everything on.
1. Open https://chatgpt.com or https://claude.ai. Chrome shows its "blocked by an extension" page.
2. Open https://www.google.com/search?udm=50&q=test. You land on the ordinary results for "test". Open https://www.google.com/ai. You land on the Google home page.
3. Signed out, search Google for "how do volcanoes form". There is no AI Mode tab, no AI Overview and no People also ask box; the ordinary results are unchanged.
4. Open https://www.bing.com/copilotsearch?q=test. It is blocked, while https://www.bing.com/search?q=test works.
The extension has no popup or options page by design: it is force-installed by school administrators and configured through managed policy (see managed_schema.json).
```
