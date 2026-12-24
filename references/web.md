# Foldables on the web

Checked on 22 December 2026 (sources at the end). Items marked † come from general knowledge, not pages read for this guide.

[API overview](#what-each-api-tells-you) · [Layouts](#patterns) · [Native dialogs](#native-dialogs-and-floating-controls) · [Safari](#safari-on-iphone-duo) · [Testing](#testing)

## Start from responsive

A responsive layout is the baseline. A centered action can still land in a hinge gap. Enhance placement where the browser exposes segments and keep the ordinary layout usable without them.

| Browser | Device Posture | Viewport Segments |
|---|---|---|
| Chrome, Edge | 132+ | 138+ |
| Safari on iPhone Duo (27.1) | Behind a flag, developer preview | Behind a flag, developer preview |
| Firefox | No | No |

So on iPhone Duo, ordinary visitors get only the responsive layout. Never make content or an action depend on these APIs, and don't promise fold behavior in Safari.

Use container and width queries for the base. Don't sniff user agents or device names.

## What each API tells you

- **Device posture:** `@media (device-posture: folded)` or `continuous`. Folded means partly bent. Fully open *and* fully closed are both continuous, so it can't tell those apart.
- **Viewport segments:** how many pieces the viewport is in and where they are. This is the one for layout.
  - `(horizontal-viewport-segments: 2)`: side by side, book
  - `(vertical-viewport-segments: 2)`: stacked, laptop
  - `env(viewport-segment-width|height|top|right|bottom|left <column> <row>)`, zero-based from top left. Left is `0 0`, right is `1 0`; top is `0 0`, bottom is `0 1`.

## Patterns

Two panes that meet at the fold, on top of a normal responsive layout:

```css
.split { display: grid; grid-template-columns: 1fr; }

@media (width >= 50rem) {
  .split { grid-template-columns: minmax(16rem, 1fr) 2fr; }
}

@media (horizontal-viewport-segments: 2) {
  .split {
    grid-template-columns:
      env(viewport-segment-width 0 0, 1fr)
      env(viewport-segment-width 1 0, 1fr);
    column-gap: calc(env(viewport-segment-left 1 0, 0px) - env(viewport-segment-right 0 0, 0px));
  }
}
```

Player in laptop pose:

```css
@media (vertical-viewport-segments: 2) {
  .player { display: grid; grid-template-rows: env(viewport-segment-height 0 0, 1fr) env(viewport-segment-height 0 1, 1fr);
            row-gap: calc(env(viewport-segment-top 0 1, 0px) - env(viewport-segment-bottom 0 0, 0px)); }
  .player__controls { position: static; opacity: 1; }  /* own half, so no overlay and no auto-hide */
}
```

- A header above the grid takes space from the first row in laptop pose. Subtract its real height, including padding and borders, or the row boundary misses the fold.
- Segment values are measured from the viewport. The grid has to start at the viewport edge and span it, or you must subtract its offset. A centered `max-width` wrapper or a sidebar outside the grid puts the gap in the wrong place.
- Give every `env()` a fallback, even inside the media query. It costs nothing and survives copy and paste.
- Leave long scrolling articles alone. Splitting one into two columns makes people scroll up to continue reading. Two columns suit paged content.
- A fold can change the panes without a window `resize` event. Use a `ResizeObserver` on each map, chart, canvas or video container to trigger a redraw when its size changes. Preserve the DOM across states.

## Native dialogs and floating controls

Check every critical overlay, including HTML `<dialog>`. Inspect its labels, full hit areas and focus outlines. A modal can keep focus while a button sits in a gap. Leave room beside a zero-width crease too.

Keep the same labeled dialog and call `showModal()` once per opening. Prefer the opener's segment when it fits. Otherwise use the largest suitable segment and let long content scroll. With one segment or no API, return to ordinary placement.

```css
dialog:modal {
  position: fixed;
  box-sizing: border-box;
  margin: auto;
  inset: var(--pane-inset, 0);
  max-width: calc(var(--pane-width, 100%) - 2rem);
  max-height: calc(var(--pane-height, 100%) - 2rem);
  overflow: auto;
  scroll-padding: 0.5rem;
}
```

Call `openDialog(dialog, opener, fits)` from the trigger. Have `fits(rect)` check the minimum usable width and height of this dialog, including margins, in CSS pixels. If no segment fits, reflow the content for the largest one.

```js
function openDialog(dialog, opener, fits) {
  function place() {
    const panes = window.viewport?.segments ?? [];
    const style = dialog.style;
    if (panes.length < 2) {
      for (const key of ['inset', 'width', 'height']) style.removeProperty('--pane-' + key);
    } else {
      const rect = opener.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const usable = panes.filter(fits);
      const pane = usable.find(p => x >= p.left && x < p.right && y >= p.top && y < p.bottom)
        ?? (usable.length ? usable : panes).reduce((a, b) =>
          a.width * a.height >= b.width * b.height ? a : b);
      const edges = [pane.top, innerWidth - pane.right, innerHeight - pane.bottom, pane.left];
      style.setProperty('--pane-inset', edges.map(v => v + 'px').join(' '));
      style.setProperty('--pane-width', pane.width + 'px');
      style.setProperty('--pane-height', pane.height + 'px');
    }
    const focus = document.activeElement;
    if (dialog.contains(focus)) focus.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  place();
  dialog.showModal();
  const events = new AbortController();
  const options = { signal: events.signal };
  window.addEventListener('resize', place, options);
  navigator.devicePosture?.addEventListener('change', place, options);
  for (const axis of ['horizontal', 'vertical']) {
    matchMedia('(' + axis + '-viewport-segments: 2)').addEventListener('change', place, options);
  }
  dialog.addEventListener('close', () => events.abort(), { once: true });
}
```

Match scroll padding to the focus outline and its offset. This example watches two-pane transitions. For other segment counts, watch those queries too. Keep safe-area and keyboard insets in the usable bounds where needed. Check Tab, Escape and focus return on dismissal. If the trigger disappears, focus the next logical control.

## Old syntax to replace

`@media (spanning: ...)`, `screen-spanning`, `env(fold-*)`, `getWindowSegments()`, `screen-fold-posture`†, and `window.visualViewport.segments`† are from earlier drafts.

## Safari on iPhone Duo

- Page content doesn't extend behind the side controls on the outer display. Safari fills that strip with the page's background color, so set one on the root element.
- WebKit says `viewport-fit=cover` behavior there may change. If you use it, inset all four edges with `safe-area-inset-*`.
- CSS viewport sizes WebKit lists (width × small height / large height): outer portrait 382 × 580/618, outer landscape 594 × 368/406, inner portrait 669 × 867/902, inner landscape 951 × 585/620, two windows side by side 385 × 571/609. Use them to test, not as breakpoints.
- Outer landscape is only 368 tall. Sticky headers, cookie bars, and full-height heroes are the first things to break.

## Testing

- Open a native dialog, fold without resizing, then dismiss with Escape. Check placement and focus before and after as described in [interaction testing](interaction-testing.md). In Chromium 159 the sample kept Continue in the opener's pane and returned focus on Escape.
- Chrome DevTools device mode has foldable presets with a posture toggle†.
- To script it in Chromium (Playwright or Puppeteer), send the DevTools command `Emulation.setDeviceMetricsOverride` with `displayFeature: {orientation: "vertical", offset: 440, maskLength: 0}` and `devicePosture: {type: "folded"}`, then compare `getBoundingClientRect()` of the panes with the offset. `orientation: "vertical"` is book, `"horizontal"` is laptop. Try a nonzero `maskLength` too. Confirm that `window.viewport.segments.length` is 2 first, or the test proves nothing. The CSS patterns above passed this check.
- iPhone Duo simulator from Xcode 27.1 Device Hub. The flags are in Settings > Apps > Safari > Advanced > Feature Flags. Test with them off first, since that is what visitors have.

## Sources

- [Viewport segments](https://developer.mozilla.org/en-US/docs/Web/API/Viewport/segments)
- [Modal dialog keyboard and focus behavior](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- WebKit features for Safari 27.1: https://webkit.org/blog/18486/webkit-features-for-safari-27-1/
- Browser versions: https://azukiazusa.dev/en/blog/device-posture-viewport-segments/
