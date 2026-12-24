# HarmonyOS foldables with ArkUI

Use this for native ArkTS and ArkUI pages. Check the project's SDK, Stage model, system capabilities and actual client build first. For WeChat use [Mini Programs](wechat.md). For a browser use [web](web.md). An Android build on Huawei hardware still follows [Android](android.md).

Checked 24 December 2026 against the linked OpenHarmony API docs, engine source and Huawei product guides. API levels below refer to those docs. Verify availability in the target HarmonyOS SDK before using a signature.

## Follow the window, display and posture separately

| Question | Initial read | What invalidates it |
|---|---|---|
| How much of this window can I use? | Measure the page or pane. The app window's `getWindowProperties().windowRect` gives its screen-relative bounds (API 9+ for the getter). | Component `onAreaChange`, window `windowRectChange` (API 12+) or a return to the foreground. On older targets use `windowSizeChange` for size and recheck position before placing overlays. |
| What is physically bent? | `display.getFoldStatus()` (API 10+) | `display.on('foldStatusChange', callback)` |
| Which display mode is active? | `display.getFoldDisplayMode()` (API 10+) | `display.on('foldDisplayModeChange', callback)` |
| Which creases could cross this pane? | `display.getCurrentFoldCreaseRegion()` (API 10+) includes `displayId` and `creaseRects`. It can be absent. | Requery when any of the above changes, including rotation or moving a floating window. |

Read once on entry. Keep one set of listeners per owning window, remove each with the same callback when its owner goes away, and discard stale results on rapid reversals. Keep the draft, selected ID, scroll anchor and player outside the changing layout. A fold event must never resubmit a form.

For a custom overlay, compare the region's display ID with the window's `displayId` (API 12+). If geometry is absent, stale or belongs to another screen, remove stale exclusions and keep the ordinary layout. Requery for the active display. Treat an unknown state as inconclusive.

1. Put the reported rectangles, window and pane into the same coordinate space. Check the SDK's rotation and unit conventions. Convert px to ArkUI vp once using the current UI context.
2. Check **every** crease against the actual pane. For screen-relative coordinates subtract the window origin and the pane's offset inside the window. Clip to local bounds. Include a line that crosses the pane even if it has zero thickness.
3. Move a critical target only when an active division or obstruction affects it. Include the label, hit area and focus outline. A fully flat continuous surface needs no permanent gap. If only one side fits, use that side and keep Back reachable.

## Tabletop video

For a supported full-window, single-hinge Stage page, start with `FolderStack` (API 11+). Give the video child a stable ID and list that ID in `upperItems`. Group the controls in the lower child. In the ordinary stacked layout they can overlay the video. Keep the same player and controls mounted.

- Keep the container at a stable location. The API guide warns that a directly enclosing conditional rendering node disables hover behavior.
- The examined engine checks for a full window, a half fold and a horizontal crease. A narrow pane, vertical fold or trifold needs its own usable fallback. Where supported, use `onHoverStatusChange` and `isHoverMode` (API 12+) to keep the controls visible when separated. The physical fold status alone cannot confirm the layout.
- Open the keyboard while editing. Let the controls scroll or reposition the editor if the lower pane is covered. Reverse the fold before the transition settles. Respect reduced motion and avoid adding a second timer to the system transition.

## Huawei cases to exercise

| Device or feature | What to verify |
|---|---|
| [Pura X Max](https://consumer.huawei.com/cn/phones/pura-x-max/specs/) and [Mate X8](https://consumer.huawei.com/cn/phones/mate-x8/specs/) | Compare a short, wide cover with a taller one. Start a Chinese draft with the keyboard up. Open into detail, resize the window, then close. Check the same item, text, selection and Save action on return. |
| [Mate XT](https://consumer.huawei.com/cn/phones/mate-xt-ultimate-design/specs/) | Exercise single, double and triple display states in both directions and skip the middle state. On dual-hinge devices `FOLD_STATUS_EXPANDED` can mean only the first hinge is open. Check supported combined states (API 15+) and the live window. |
| [Mate XT 2](https://consumer.huawei.com/cn/phones/mate-xt-2-ultimate-design/specs/) | Huawei lists the folded and fully open displays. Verify intermediate modes on the target before requiring them. Never infer three usable panes from two hinges. |
| [nova Flip](https://consumer.huawei.com/cn/support/content/zh-cn16011585/) | Check eligibility for cover cards. Test a supported control and a notification that hands off to the full screen. Provide a way to finish unsupported actions after opening. |
| [Pura X family translation](https://consumer.huawei.com/cn/support/content/zh-cn16042962/) | The owner and guest get different speaking controls. Treat this as a system-app example. Verify third-party access before promising a second UI, and end guest access on dismissal. |

## Technical sources

- [Display status, mode and crease APIs](https://github.com/openharmony/docs/blob/f41b9345badd47c7ab0c263344cd7f4b5a549afb/zh-cn/application-dev/reference/apis-arkui/js-apis-display.md) · [Window events](https://github.com/openharmony/docs/blob/f41b9345badd47c7ab0c263344cd7f4b5a549afb/zh-cn/application-dev/reference/apis-arkui/arkts-apis-window-Window.md) · [Window properties](https://github.com/openharmony/docs/blob/f41b9345badd47c7ab0c263344cd7f4b5a549afb/zh-cn/application-dev/reference/apis-arkui/arkts-apis-window-i.md#L242-L263) · [Area changes](https://github.com/openharmony/docs/blob/master/zh-cn/application-dev/reference/apis-arkui/arkui-ts/ts-universal-component-area-change-event.md)
- [FolderStack contract](https://github.com/openharmony/docs/blob/f41b9345badd47c7ab0c263344cd7f4b5a549afb/zh-cn/application-dev/reference/apis-arkui/arkui-ts/ts-container-folderstack.md) · [Hover eligibility](https://github.com/openharmony/arkui_ace_engine/blob/21b150e7bb1d5308846f8e5be8ef0482fb433315/frameworks/core/components_ng/pattern/folder_stack/folder_stack_layout_algorithm.cpp#L314-L338) · [Reversal and animation](https://github.com/openharmony/arkui_ace_engine/blob/21b150e7bb1d5308846f8e5be8ef0482fb433315/frameworks/core/components_ng/pattern/folder_stack/folder_stack_pattern.cpp#L148-L247)
