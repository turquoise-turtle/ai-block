# Store assets

Files for the Chrome Web Store listing. The text of the listing and the answers for the dashboard's forms are in [listing.md](listing.md).

| File | Use | How it is made |
| --- | --- | --- |
| [icon.svg](icon.svg) | Source of the icon. | By hand. |
| [icon-128.png](icon-128.png) | Store icon. The same file as `extension/icons/icon-128.png`. | `npm run assets` |
| [promo-small-440x280.png](promo-small-440x280.png) | Small promo tile, 440 × 280. | `npm run assets` |
| [screenshot-1-blocked-site.png](screenshot-1-blocked-site.png) | An AI site blocked: Chrome's own page, which is all the extension shows. 1280 × 800. | `npm run assets` |
| [screenshot-2-google-search.png](screenshot-2-google-search.png) | Google results with no AI Mode tab, AI Overview or People also ask. 1280 × 800. | By hand, below. |

To rebuild the generated ones after changing the extension or the icon:

```bash
cd test && npm ci && npm run assets
```

The blocked-site screenshot is the real extension on the real site, in Chrome for Testing.

## The Google Search screenshot

This one cannot be generated. Google answers the automated browser with its "unusual traffic" page, and that page is not to be worked around. Take it in an ordinary Chrome with the extension loaded (unpacked from `extension/`, or installed):

1. Signed out of Google, search for "how do volcanoes form".
2. Open DevTools and switch on the device toolbar (Cmd+Shift+M, or Ctrl+Shift+M).
3. In the toolbar choose **Responsive**, set the size to 1280 × 800 and the zoom to 100%. From the toolbar's three-dot menu choose **Add device type** and set it to **Desktop**, then reload so Google serves the desktop page.
4. From the same three-dot menu choose **Capture screenshot**.
5. Save the file here as `screenshot-2-google-search.png`. If it has an alpha channel (`sips -g hasAlpha` says yes), redraw it without one before uploading.

The store takes 1280 × 800 or 640 × 400 only, as PNG without transparency or JPEG.

## The icon

An original design from plain shapes: a four-pointed sparkle under a prohibition sign on a dark rounded square. It uses no third-party artwork or fonts.
