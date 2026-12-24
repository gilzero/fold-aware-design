# WeChat Mini Programs on foldables

Use this for WeChat pages on iOS, Android and HarmonyOS. Inspect the Mini Program source root, renderer, base library and client version. For a generated project, change the source configuration. For a `web-view`, check the host page and the [embedded website](web.md) separately.

Checked 24 December 2026 against [WeChat's foldable guide](https://developers.weixin.qq.com/miniprogram/dev/framework/FoldableScreenAdaptation.html) and the API entries below. This guidance covers ordinary Mini Program pages. The fold listener APIs exclude Mini Program plugins.

## Adapt to the available window

1. Merge `"resizable": true` into the **root** of the Mini Program's `app.json`. Keep existing pages, navigation and unrelated settings. `pageOrientation` controls rotation separately.
2. Use WXSS wrapping, flexible widths and media queries for the base layout. Check full-width designs sized in `rpx` for oversized fields or fixed footers on wider screens. Keep the same input mounted and key lists by record ID.
3. Refresh `windowWidth`, `windowHeight` and safe-area data in `onShow` (including the first display) and `onResize`. A component can use `pageLifetimes.resize`. Check the navigation bar, capsule, keyboard and tab bar before positioning a fixed action. Avoid counting an inset twice.
4. Add posture events only when they change the experience. WeChat documents base library **3.18.2+** and clients **8.0.81+ on iOS and Android**, **8.0.25+ on HarmonyOS** for the new fold capabilities. Check each API at runtime. Earlier clients still need responsive layout.

The initial state must be queried. The fold listener skips repeated states and `unknown`. Treat absent `foldState` as unknown. Neither `partiallyFolded` nor `isFoldable` tells you the crease coordinates, the active screen or the available width. A resize can arrive without a fold event and vice versa.

## Page example

Merge the relevant hooks into the existing page. This example updates only layout fields. Bind the layout to available space and use posture as an optional hint. Keep normal WXSS behavior when window information is unavailable.

```js
Page({
  onShow() {
    this.refreshWindow()
    if (!this.foldListener && typeof wx.onFoldStateChange === 'function' &&
        typeof wx.offFoldStateChange === 'function') {
      this.foldListener = () => this.refreshWindow()
      wx.onFoldStateChange(this.foldListener)
    }
  },
  onResize(event) {
    this.refreshWindow(event.size)
  },
  refreshWindow(size) {
    const info = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : size
    if (!info) return
    this.setData({
      windowWidth: info.windowWidth,
      windowHeight: info.windowHeight,
      safeArea: info.safeArea || null,
      foldState: info.foldState || 'unknown'
    })
  },
  stopWatchingFold() {
    if (!this.foldListener) return
    wx.offFoldStateChange(this.foldListener)
    this.foldListener = null
  },
  onHide() { this.stopWatchingFold() },
  onUnload() { this.stopWatchingFold() }
})
```

For a size-only layout omit the fold subscription. If using `wx.onWindowResize` instead of page hooks, also remove that exact callback. Calling either `off` API without its callback removes other listeners too.

During review, check `app.json` manually even after a clean scan. The audit recognizes a pages array alongside a sibling `app.wxss` or `project.config.json`. It cannot follow every generated configuration or trace cached measurements across files.

## Check the actual tap

Huawei [documents clipped content and unresponsive buttons](https://consumer.huawei.com/cn/support/content/zh-cn16017454/) after a direct single-to-triple transition on Mate XT. Reproduce without restarting the page.

- Select an item, start a Chinese draft and unfold. After rendering, inspect the action's rectangle using a selector query with `boundingClientRect` and `exec`. Compare it with the visible page in the same coordinate space. Check for stale overlay, canvas or gesture bounds.
- Tap the visible action on a test record. Verify its handler targets the original item and produces one write. Repeat with cancellation (zero writes), reversal, a resize alone and background/return. Check draft and selection separately from the keyboard's uncommitted composition.
- Record host OS, WeChat version, base library, renderer and observed events. Simulator resizing can verify reflow. Leave physical fold events and touch mapping marked untested until exercised on the client.

## API sources

[Window information](https://developers.weixin.qq.com/miniprogram/dev/api/base/system/wx.getWindowInfo.html) · [Page and component resizing](https://developers.weixin.qq.com/miniprogram/dev/framework/view/resizable.html) · [Fold listener](https://developers.weixin.qq.com/miniprogram/dev/api/base/system/wx.onFoldStateChange.html) · [Fold cleanup](https://developers.weixin.qq.com/miniprogram/dev/api/base/system/wx.offFoldStateChange.html) · [Resize cleanup](https://developers.weixin.qq.com/miniprogram/dev/api/ui/window/wx.offWindowResize.html) · [Node bounds](https://developers.weixin.qq.com/miniprogram/dev/api/wxml/NodesRef.boundingClientRect.html)
