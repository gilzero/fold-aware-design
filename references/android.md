# Android foldables: Compose, Views, WindowManager

Checked against developer.android.com on 22 December 2026 (sources at the end). The Kotlin snippets illustrate individual patterns. Check the build requirements below before using them in an app. Verify items marked † against the library version in your project.

Contents: [Ground rules](#ground-rules) · [Window size, then posture](#window-size-then-posture) · [Reading the fold](#reading-the-fold) · [Tabletop](#tabletop) · [List and detail](#list-and-detail) · [State](#state) · [Rear and dual display](#rear-and-dual-display) · [Resizability rules and dates](#resizability-rules-and-dates) · [Device differences](#device-differences) · [Testing](#testing) · [Sources](#sources)

## Ground rules

- Google encourages posture-specific layouts. Its quality guidelines name the cases: tabletop for video calls and for video or audio playback, book for reading long text.
- Its tabletop test is concrete: media controls move to the half lying flat.
- Posture layouts count toward Tier 1 (differentiated). Filling the display without letterboxing is Tier 3 (ready) and comes first.

## Window size, then posture

Pick the adaptive library version before writing code, because the entry point changed:

| `androidx.compose.material3.adaptive` | Needs | Window info call |
|---|---|---|
| 1.2.0 | `compileSdk` 35, AGP 8.6 | `currentWindowAdaptiveInfo()` |
| 1.3.0 | `compileSdk` 37, AGP 9.1 | `currentWindowAdaptiveInfoV2()` |

Use the version the project can already build. The examples use Adaptive 1.3.0 (`adaptive`, `adaptive-layout` and `adaptive-navigation`), `FoldingFeature` from `androidx.window:window` and `androidx.window.core.layout.WindowSizeClass` for both breakpoints.

```kotlin
val info = currentWindowAdaptiveInfoV2()
val twoPane = info.windowSizeClass.isAtLeastBreakpoint(
    WindowSizeClass.WIDTH_DP_MEDIUM_LOWER_BOUND,
    WindowSizeClass.HEIGHT_DP_MEDIUM_LOWER_BOUND,
)
val tabletop = info.windowPosture.isTabletop
```

Many unfolded phones fall below the expanded width breakpoint (840 dp). For list and detail, try two panes from 600 dp wide and 480 dp high. At 700 × 400 dp keep one pane. At 700 × 600 dp use two only if the content fits on both sides, including with large text.

Choose panes and navigation from the window size class, then adjust for posture. Don't use device type, physical screen metrics, or orientation: in split screen a window on an unfolded phone is phone-sized.

## Reading the fold

`collectFoldingFeaturesAsState()` in Compose, `WindowInfoTracker` in Views.

```kotlin
val folds by collectFoldingFeaturesAsState()
val halfOpen = folds.filter { it.state == FoldingFeature.State.HALF_OPENED }
val tabletop = halfOpen.any { it.orientation == FoldingFeature.Orientation.HORIZONTAL }
val book = halfOpen.any { it.orientation == FoldingFeature.Orientation.VERTICAL }
```

| Property | Meaning for layout |
|---|---|
| `state` | `FLAT` or `HALF_OPENED`. There is no closed value. A missing feature alone cannot tell you whether the app continued on the cover |
| `orientation` | Direction of the fold line within the window. Always check it; half-open alone doesn't say which pose |
| `isSeparating` | The window is really two areas. Always true when half open, and true on dual-screen devices even when `FLAT` |
| `occlusionType` | `FULL` means content under the hinge can't be seen. `NONE` means it can |
| `bounds` | Where it is, in window coordinates. Often zero thickness |

- **Two-plane layout condition:** use `isSeparating` with `orientation`, not `HALF_OPENED` alone, or dual-screen devices get missed.
- **Bounds are in window coordinates.** Subtract your container's window position (`positionInWindow()`) before using them.
- **Zero thickness is normal.** The bend is still hard to tap, so leave ordinary touch-target spacing on each side of the line. No Android-wide crease width exists. The "16 vp above, 40 vp below" figures in circulation are HarmonyOS content spacing.
- **No feature** can mean a slab phone, the outer display, or a split-screen half without the fold. All three need the ordinary layout.
- **Hinge angle** isn't in `FoldingFeature`, and sensor range and accuracy vary. Use it, if at all, for decoration tuned per device.

In Compose, `info.windowPosture.hingeList` carries the same bounds, direction, and `isSeparating`, so an app already using the adaptive library doesn't need a second collector.

## Tabletop

This example assumes an edge-to-edge player filling the window with one horizontal divider. Read the window height before keyboard insets. Let the controls handle insets once, during layout. Pass the minimum usable height of the editor and its action at the current text size as `minRowHeight`.

```kotlin
@Composable
fun PlayerScreen(player: Player, folds: List<FoldingFeature>, editing: Boolean, minRowHeight: Dp) {
    val height = LocalWindowInfo.current.containerSize.height
    val split = folds.firstOrNull {
        it.isSeparating && it.orientation == FoldingFeature.Orientation.HORIZONTAL &&
            it.bounds.top > 0 && it.bounds.bottom < height
    }?.bounds
    val density = LocalDensity.current
    val safe = WindowInsets.safeDrawing
    Box(Modifier.fillMaxSize()) {
        val picture = if (split == null) Modifier.fillMaxSize()
            else Modifier.fillMaxWidth().height(with(density) { split.top.toDp() })
        VideoSurface(player, picture)
        Controls(
            player,
            autoHide = split == null && !editing,
            modifier = Modifier.fillMaxWidth().layout { measurable, constraints ->
                val bottom = minOf(constraints.maxHeight, height - safe.getBottom(this))
                val below = split != null && bottom - split.bottom >= minRowHeight.roundToPx()
                val start = if (split != null && below) split.bottom else safe.getTop(this)
                val end = if (split != null && !below) minOf(bottom, split.top) else bottom
                val room = (end - start).coerceAtLeast(0)
                val controls = measurable.measure(constraints.copy(minHeight = 0, maxHeight = room))
                layout(constraints.maxWidth, constraints.maxHeight) {
                    controls.placeRelative(0, end - controls.height)
                }
            }.windowInsetsPadding(safe.only(WindowInsetsSides.Horizontal))
                .verticalScroll(rememberScrollState()),
        )
    }
}
```

- Keep the surface and controls at stable call sites. While editing or separated, keep controls visible. Give the editor normal touch spacing and scroll its focused field and action into view.
- **Give the player the whole window in tabletop.** If the list pane stays, the picture gets only part of the upright half. Drop to one pane while the fold is horizontal and separating, or put the list on the flat half beside the controls.
- **Keep posture independent of the keyboard.** In an 840 px window with the fold at y = 420, a keyboard that leaves 400 px visible should only move the controls. If a row no longer fits below the fold, overlay the same scrollable controls above it. Keep the video frame fixed and check the caret and action after the move.
- Avoid applying `imePadding()` to the parent as well. For a nested player, use its pre-inset bounds in window coordinates, check the fold actually crosses it and convert the visible edges to local coordinates.
- Book posture works the same way with left and right.
- Views: `ConstraintLayout` can follow the fold with a `ReactiveGuide`†, and `SlidingPaneLayout`† places panes around a separating fold.

## List and detail

`ListDetailPaneScaffold` and `SupportingPaneScaffold` place panes around a vertical hinge according to a policy. `NavigationSuiteScaffold` adapts the navigation controls.

For a medium-width split, reuse `info` and `twoPane` from above. Set `contentFits` from the minimum usable pane sizes, including the hinge gap and current text scale.

```kotlin
val directive = calculatePaneScaffoldDirectiveWithTwoPanesOnMediumWidth(
    info, verticalHingePolicy = HingePolicy.AvoidSeparating,
)
val navigator = rememberListDetailPaneScaffoldNavigator<ItemId>(
    scaffoldDirective = if (twoPane && contentFits) directive
                        else directive.copy(maxHorizontalPartitions = 1),
)
```

**Pass `navigator.scaffoldValue` to the scaffold, not `scaffoldState`.** `ListDetailPaneScaffold(directive = navigator.scaffoldDirective, value = navigator.scaffoldValue, ...)` follows a changed directive. In 1.2.0 and 1.3.0 `scaffoldState` only updates on navigation, so a bend that doesn't recreate the activity leaves the old panes in place.

**A lone pane is also kept to one side of a separating vertical fold.** If that pane does its own split, such as a player, give the scaffold `directive.copy(excludedBounds = emptyList())`.

The standard `calculatePaneScaffoldDirective(...)` defaults to one pane at medium width. Opt in to `ExperimentalMaterial3AdaptiveApi` on the enclosing composable if your version requires it.

`AvoidSeparating` is the sensible default hinge policy. `AlwaysAvoid` keeps a pane boundary on the fold even when flat, which suits galleries of cards and wastes space for text. The library is still changing, with parts marked experimental, so check its release notes for the version in use.

## State

- Folding, unfolding and rotating can resize the window or recreate the activity. Use `rememberSaveable` for small UI state, a `ViewModel` for configuration changes and saved state or persistent storage for drafts that must survive process death.
- On Pixel Fold, test **Always**, **Swipe up to continue** (accept and let it time out) and **Never**. If the app stays visible, check the cover layout. If the device locks or the app backgrounds, check the selected item, draft and playback position when the user returns.
- Own the player in a `ViewModel` or media service, never in the composition or activity.
- A visible activity can be paused, including in picture-in-picture. Distinguish configuration changes from loss of visibility. Apply the app's background and privacy policies for playback, recording and camera access. Restore position without duplicating a session or resuming against the user's intent.
- When closing leaves a two-pane layout, land on the detail being viewed, with back going to the list. The scaffold navigators do this if the selection is saved.
- Camera: rebind the preview on window change, and test preview orientation folded, unfolded, and in both rotations.

## Rear and dual display

`WindowAreaController` in Jetpack WindowManager offers rear display mode (the activity moves to the outer screen, for selfies with the main camera) and dual-screen mode (different content on both). Support varies by device and OS, so check the capability status on each window area and hide the entry point where it's unavailable. Users can end the mode by closing the phone, so save state first. The API is experimental in parts; follow the guide in Sources.

## Resizability rules and dates

- Targeting API 36: on displays with smallest width 600 dp or more, `screenOrientation`, `setRequestedOrientation()`, `resizeableActivity`, and min/max aspect ratio are ignored, with a temporary opt-out.
- Targeting API 37: the opt-out is gone. Games declared with `android:appCategory="game"` are exempt.
- Google has announced August 2027 for targeting API 37 on Play, and April 2027 for meeting at least Tier 3 of the adaptive quality guidelines on foldables. Confirm both in Sources before quoting them in a plan.
- The outer display of most foldables is under 600 dp, so an orientation lock still works there. An app that is locked closed and free when open feels broken on every unfold. Remove the lock instead of relying on the platform to ignore it.

## Device differences

- **Book-style (Pixel Fold line, Galaxy Z Fold).** The fold is usually vertical as held, so tabletop needs a rotation. Inner displays vary from near-square to wide.
- **Flip-style (Galaxy Z Flip, Razr).** The fold is horizontal as held. Open, it's a tall phone with compact width, so tabletop is the only posture that matters and list-detail rarely fits. The outer screen is small and has its own rules; check the maker's documentation.
- **Trifolds.** Check every reported feature against your container. A narrower window can see zero, one or multiple dividers. The tabletop sample above handles one horizontal divider only.
- **Other runtimes.** Follow the code running the page. See [native HarmonyOS](harmonyos.md) or [WeChat Mini Programs](wechat.md) where applicable.

### Manufacturer window modes

Use these as device tests. The system owns the gestures. Keep app layout driven by the current window and relevant folding features. Record the OS build, feature settings and whether the app is eligible. Labels and behavior below come from mainland China product pages checked 24 December 2026.

| Target | Transition to exercise | Expected app behavior |
|---|---|---|
| [Xiaomi 18 Fold](https://www.mi.com/prod/xiaomi-18-fold/specs) | Type on the short cover, unfold into the wide window, rotate, then resize with another app. | Allow an extra pane only if both dimensions and content fit. Keep the focused field and action reachable with large text and the keyboard open. |
| [vivo X Fold6](https://www.vivo.com.cn/vivo/xfold6/) | Swipe in from the bottom right for 串行模式. A slight bend or three-finger swipe up can switch to 多分屏. The system prioritizes up to four active, eligible apps. | Let the list collapse while the current detail stays selected. Try both remaining visible in a tile and returning after the app is left out. Preserve the draft and Back destination. |
| [HONOR Magic V6](https://www.honor.com/cn/phones/honor-magic-v6/tips/) | In 自由屏 drag a divider to the edge, then recall the parked app. Repeat after swapping panes. | Recheck bounds and overlays even if posture stays the same. On return, restore the item and selection without stealing focus from a different active app. |
| [OPPO Find N6](https://www.oppo.com/cn/smartphones/series-find-n/find-n6/) | In 全景自由窗 resize a floating app. With the floating-window gesture and swap option enabled, double-tap to exchange it with the full-screen app and back. | Keep one session and check that taps follow the new bounds. Some apps lack free resizing or swapping. Record unsupported cases separately. |

Repeat a resize with an external keyboard. Check Tab and Shift+Tab order, directional focus and TalkBack separately. Use the [Compose focus traversal guide](https://developer.android.com/develop/ui/compose/touch-input/focus/focus-traversal) for keyboard behavior. An emulator resize tests the app's response to bounds changes. Verify the manufacturer's gestures on the target software.

## Testing

- Android Studio's foldable emulators switch between closed, half open, and flat.
- Unit tests: `androidx.window:window-testing` can publish a fake `FoldingFeature` with `WindowLayoutInfoPublisherRule`†. Cover horizontal and vertical half-open, flat, and none.
- An emulator can be folded from a script: `adb emu sensor set hinge-angle0 100` for half open, `0` closed, `180` flat, plus `settings put system user_rotation 1` for tabletop on a book-style device. Look for a second player being created in the log, which means playback restarted.
- Google's test IDs work as acceptance criteria: `T-Foldables_Postures`, `T-Foldables_Camera`, `T-Foldables_PiP`, `T-Foldables_Attachments`, `T-Foldables_Multi-Instance`.
- Google publishes an `adaptive` agent skill (`android skills add adaptive`) for Compose apps. It suits layer 1 work and complements this one.

## Sources

- [Pixel Fold continuity settings](https://support.google.com/pixelphone/answer/6111557?hl=en)
- [Window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes)
- [WindowInfo container size](https://developer.android.com/reference/kotlin/androidx/compose/ui/platform/WindowInfo#containerSize())
- [Compose inset handling](https://developer.android.com/develop/ui/compose/system/insets-ui)
- Make your app fold aware: https://developer.android.com/develop/adaptive-apps/guides/foldables/make-your-app-fold-aware
- Learn about foldables: https://developer.android.com/develop/adaptive-apps/guides/foldables/learn-about-foldables
- Foldable display modes: https://developer.android.com/develop/adaptive-apps/guides/foldables/support-foldable-display-modes
- Foldables quality guidelines: https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/experiences/foldables
- Android 17 resizability: https://developer.android.com/blog/posts/prepare-your-app-for-the-resizability-and-orientation-changes-in-android-17
- Play quality requirement: https://developer.android.com/blog/posts/google-play-adaptive-quality-standards
- Compose Material 3 Adaptive releases: https://developer.android.com/jetpack/androidx/releases/compose-material3-adaptive
