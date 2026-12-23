# Android foldables: Compose, Views, WindowManager

Checked against developer.android.com on 22 December 2026 (sources at the end). Snippets are patterns written for this guide and were not compiled here. Items marked † come from general knowledge of the libraries, not pages read for this guide, so confirm them before relying on them.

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

Use the version the project can already build. Artifacts are `adaptive`, `adaptive-layout`, and `adaptive-navigation`; `FoldingFeature` comes from `androidx.window:window`. The samples below use 1.3.0 names.

```kotlin
val info = currentWindowAdaptiveInfoV2()
val twoPane = info.windowSizeClass.isWidthAtLeastBreakpoint(WIDTH_DP_MEDIUM_LOWER_BOUND)
val tabletop = info.windowPosture.isTabletop
```

**Many unfolded phones are medium width, not expanded.** The expanded breakpoint is 840 dp, and inner displays are often narrower than that in at least one rotation or at larger display-size settings. A two-pane layout that waits for expanded shows a single stretched pane on those devices, which is a common cause of "it looks like a big phone when I unfold it". Use the medium breakpoint (600 dp) for two panes on foldables, and check both rotations. Also require medium height (480 dp), or a phone or flip held sideways gets two cramped panes.

Choose panes and navigation from the window size class, then adjust for posture. Don't use device type, physical screen metrics, or orientation: in split screen a window on an unfolded phone is phone-sized.

## Reading the fold

`collectFoldingFeaturesAsState()` in Compose, `WindowInfoTracker` in Views.

```kotlin
val folds by collectFoldingFeaturesAsState()
val fold = folds.firstOrNull()

val halfOpen = fold?.state == FoldingFeature.State.HALF_OPENED
val tabletop = halfOpen && fold?.orientation == FoldingFeature.Orientation.HORIZONTAL
val book     = halfOpen && fold?.orientation == FoldingFeature.Orientation.VERTICAL
```

| Property | Meaning for layout |
|---|---|
| `state` | `FLAT` or `HALF_OPENED`. There is no closed value: closed, the window moves to the outer display and has no feature |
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

Video on the upright half, controls on the flat half, split at the real fold position:

```kotlin
@Composable
fun PlayerScreen(player: Player, fold: FoldingFeature?) {
    var top by remember { mutableIntStateOf(0) }
    val density = LocalDensity.current
    var height by remember { mutableIntStateOf(0) }
    val tabletop = fold != null && fold.isSeparating &&
        fold.orientation == FoldingFeature.Orientation.HORIZONTAL &&
        fold.bounds.top > top && fold.bounds.bottom < top + height   // the fold crosses this container

    Box(Modifier.fillMaxSize().onGloballyPositioned {
        top = it.positionInWindow().y.roundToInt()
        height = it.size.height
    }) {
        val upper = if (tabletop) with(density) { (fold!!.bounds.top - top).toDp() } else null
        val gap   = if (tabletop) with(density) { fold!!.bounds.height().toDp() } else 0.dp

        // Same call site in both postures, so the surface isn't recreated.
        VideoSurface(player, if (upper != null) Modifier.fillMaxWidth().height(upper) else Modifier.fillMaxSize())
        Controls(
            player,
            autoHide = !tabletop,
            modifier = if (upper != null) Modifier.padding(top = upper + gap).fillMaxSize()
                       else Modifier.align(Alignment.BottomCenter).fillMaxWidth(),
        )
    }
}
```

- Keep `VideoSurface` at one call site. Moving it between branches of an `if` recreates the surface and flashes black.
- Give controls room to become a real control deck, and stop auto-hiding them, since they no longer cover anything.
- **Give the player the whole window in tabletop.** If the list pane stays, the picture gets only part of the upright half. Drop to one pane while the fold is horizontal and separating, or put the list on the flat half beside the controls.
- **Don't let the keyboard switch layouts.** It covers most of the flat half. Pick the layout from the window size and the fold, not from a height the keyboard has already shrunk, keep the picture where it is, and let the controls half scroll to the focused field. Moving everything to the upright half squeezes the picture to a thumbnail.
- Book posture works the same way with left and right.
- Views: `ConstraintLayout` can follow the fold with a `ReactiveGuide`†, and `SlidingPaneLayout`† places panes around a separating fold.

## List and detail

`ListDetailPaneScaffold`, `SupportingPaneScaffold`, and `NavigationSuiteScaffold` cover most apps. The scaffolds place panes around a vertical hinge according to a policy:

```kotlin
@OptIn(ExperimentalMaterial3AdaptiveApi::class)
val navigator = rememberListDetailPaneScaffoldNavigator<ItemId>(
    scaffoldDirective = calculatePaneScaffoldDirective(
        currentWindowAdaptiveInfoV2(),
        verticalHingePolicy = HingePolicy.AvoidSeparating,
    )
)
```

**Pass `navigator.scaffoldValue` to the scaffold, not `scaffoldState`.** `ListDetailPaneScaffold(directive = navigator.scaffoldDirective, value = navigator.scaffoldValue, ...)` follows a changed directive. In 1.2.0 and 1.3.0 `scaffoldState` only updates on navigation, so a bend that doesn't recreate the activity leaves the old panes in place.

**A lone pane is also kept to one side of a separating vertical fold.** If that pane does its own split, such as a player, give the scaffold `directive.copy(excludedBounds = emptyList())`.

This default directive gives one pane at medium width. For two panes on narrower inner displays, use `calculatePaneScaffoldDirectiveWithTwoPanesOnMediumWidth(...)`, which takes the same arguments.

`AvoidSeparating` is the sensible default hinge policy. `AlwaysAvoid` keeps a pane boundary on the fold even when flat, which suits galleries of cards and wastes space for text. The library is still changing, with parts marked experimental, so check its release notes for the version in use.

## State

- Folding, unfolding, and rotating are configuration changes. UI state goes in `rememberSaveable`, everything else in a `ViewModel` or lower.
- Own the player in a `ViewModel` or media service, never in the composition or activity.
- A visible activity can be paused: in picture-in-picture, under a translucent activity, or beside another app before Android 10. Release or pause media in `onStop`, not `onPause`, so video on screen keeps playing, and skip it when `activity.isChangingConfigurations` is true. Unfolding also stops the activity, and playback should carry on through that.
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
- **Trifolds.** More than one fold can be reported. Don't assume `firstOrNull()` is the only one; pick the fold that crosses your container.
- **HarmonyOS.** A separate platform with its own APIs (`FolderStack`, `FoldSplitContainer`, crease region queries). This file doesn't cover it.

## Testing

- Android Studio's foldable emulators switch between closed, half open, and flat.
- Unit tests: `androidx.window:window-testing` can publish a fake `FoldingFeature` with `WindowLayoutInfoPublisherRule`†. Cover horizontal and vertical half-open, flat, and none.
- An emulator can be folded from a script: `adb emu sensor set hinge-angle0 100` for half open, `0` closed, `180` flat, plus `settings put system user_rotation 1` for tabletop on a book-style device. Look for a second player being created in the log, which means playback restarted.
- Google's test IDs work as acceptance criteria: `T-Foldables_Postures`, `T-Foldables_Camera`, `T-Foldables_PiP`, `T-Foldables_Attachments`, `T-Foldables_Multi-Instance`.
- Google publishes an `adaptive` agent skill (`android skills add adaptive`) for Compose apps. It suits layer 1 work and complements this one.

## Sources

- Make your app fold aware: https://developer.android.com/develop/adaptive-apps/guides/foldables/make-your-app-fold-aware
- Learn about foldables: https://developer.android.com/develop/adaptive-apps/guides/foldables/learn-about-foldables
- Foldable display modes: https://developer.android.com/develop/adaptive-apps/guides/foldables/support-foldable-display-modes
- Foldables quality guidelines: https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/experiences/foldables
- Android 17 resizability: https://developer.android.com/blog/posts/prepare-your-app-for-the-resizability-and-orientation-changes-in-android-17
- Play quality requirement: https://developer.android.com/blog/posts/google-play-adaptive-quality-standards
- Compose Material 3 Adaptive releases: https://developer.android.com/jetpack/androidx/releases/compose-material3-adaptive
