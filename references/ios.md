# iPhone Duo: SwiftUI and UIKit

Checked against Apple's pages on 22 December 2026 (sources at the end). The snippets typechecked in Swift 6 mode against the iOS 27.3 SDK on 24 December 2026. An earlier version of the split view pattern ran in the iPhone Duo simulator, folded both ways.

Contents: [Ground rules](#ground-rules) · [Choosing a tool](#choosing-a-tool) · [ArrangementView](#arrangementview) · [ReservedRegion](#reservedregion) · [List, detail, and video together](#list-detail-and-video-together) · [Hinge](#hinge) · [Vertical bars](#vertical-bars) · [State and windows](#state-and-windows) · [Camera and outer display](#camera-and-outer-display) · [Testing](#testing) · [Sources](#sources)

## Ground rules

- Two layouts cover the poses: compact width on the outer display, regular width on the inner. The inner display is regular in both directions. There is no separate idiom and no pose API.
- Same functions in every pose. The inner display may add one level of hierarchy.
- When folding, prefer small adjustments. Controls that vanish or jump are the failure Apple calls out.
- Folding, opening, and closing arrive as size and trait changes. The scene stays connected and the process keeps running.
- Build with the iOS 27.1 SDK for full edge-to-edge display. Apps built with older SDKs get less of the screen.
- These need iOS 27.1 and exist on every iPhone and iPad running it, so gate on OS version, not device: `ArrangementView`, `UIArrangementViewController`, `ReservedRegion`, `UIView.ReservedRegion`, `onHingeChange`, `UIHingeInteraction`, `toolbarVerticalEdge`, `verticalBarEdge`.

## Choosing a tool

| Situation | Use |
|---|---|
| List and detail, sidebar navigation | `NavigationSplitView` / `UISplitViewController`. Collapses on the outer display and evens its columns around the fold |
| Two views side by side or stacked (an `HStack` or `VStack` today) | `ArrangementView`, `.split` |
| One view layered over another, like controls on video (a `ZStack` today) | `ArrangementView`, `.overlay` |
| Floating palette, HUD, custom grid, custom `Layout` | `ReservedRegion` |
| Animation or sound that follows the bend | `onHingeChange` / `UIHingeInteraction` |
| Alerts, sheets, menus, popovers | Start with system placement. Check labels, hit areas and focus after a fold, including custom content inside the presentation |

## ArrangementView

Holds a primary and a secondary view and places them according to size and fold.

| Style | Closed or fully open | Partly folded |
|---|---|---|
| `.split` | Side by side when wider than tall, primary leading; stacked when taller, primary on top. **Closed in landscape, only the primary shows** | Same order, divided at the fold |
| `.overlay` | Primary on top of secondary | Separates: secondary goes leading or top, primary goes trailing or bottom |

**In an overlay, controls are the primary view and the video is the secondary view.** It reads backwards, but it is what puts the picture on the upright half and the controls on the flat half. Getting it wrong puts the video on the table. `.split` is the other way round: there the video is the primary view, because primary is leading or top. An app that uses both styles has to swap the roles.

```swift
struct PlayerScreen: View {
    @State private var model = PlayerModel()   // one player, owned above the arrangement

    var body: some View {
        if #available(iOS 27.1, *) {
            ArrangementView {
                PlayerControls(model: model)   // primary
            } secondary: {
                VideoSurface(model: model)     // secondary
            }
            .arrangementViewStyle(.overlay)
        } else {
            ZStack(alignment: .bottom) {
                VideoSurface(model: model)
                PlayerControls(model: model)
            }
        }
    }
}
```

- Limit the axis when only one direction makes sense: `.arrangementViewStyle(.split.axes(.horizontal))`. With that, a vertical layout shows only the primary view, so make sure the secondary's content is reachable another way.
- Because a closed phone in landscape hides the secondary view of a `.split`, never put the only copy of a control there.
- Keep navigation outside it. Don't nest it in a `NavigationSplitView`, `List`, `ScrollView`, or anything else that could leave a side unreachable.
- Controls designed as a thin strip over video look lost on half a display. Let them grow into the space: larger targets, a scrubber with room, chapters or comments.
- Auto-hiding controls should stop hiding once they have their own half, because nothing is underneath them any more. An active `.division` region is the signal.

UIKit:

```swift
let arrangement = UIArrangementViewController()
arrangement.setViewController(controlsVC, for: .primary)
arrangement.setViewController(videoVC, for: .secondary)
arrangement.updateArrangement(.overlay)
```

## ReservedRegion

Two kinds: `.division` (the fold) and `.occlusion` (cameras, Dynamic Island, window controls).

```swift
@available(iOS 27.1, *)
struct CanvasScreen: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let palette: CGRect

    var body: some View {
        GeometryReader { proxy in
            let folds = proxy.reservedRegions(kind: .division).filter(\.isActive).map(\.frame)
            CanvasView()
                .overlay(alignment: .topLeading) {
                    ToolPalette()
                        .frame(width: palette.width, height: palette.height)
                        .offset(x: palette.minX, y: palette.minY)
                        .offset(clearance(for: palette, folds: folds))
                        .animation(reduceMotion ? nil : .snappy, value: folds)
                }
        }
    }
}

/// Zero unless the frame overlaps the fold; otherwise the shortest slide to the nearer side.
func clearance(for frame: CGRect, folds: [CGRect]) -> CGSize {
    guard let fold = folds.first(where: { $0.intersects(frame) }) else { return .zero }
    if fold.height > fold.width {
        return CGSize(width: frame.midX < fold.midX ? fold.minX - frame.maxX : fold.maxX - frame.minX, height: 0)
    }
    return CGSize(width: 0, height: frame.midY < fold.midY ? fold.minY - frame.maxY : fold.maxY - frame.minY)
}
```

Check that the slid frame still fits its half. If it can't, change its shape (a vertical palette, say) and don't let it hang off the edge.

- **Active or not.** The fold's region is active when partly open and inactive when flat. The default query leaves inactive regions out. Pass `options: .includeInactive` when you want its position while flat, and then filter on `isActive` wherever you avoid the fold, for example to line up a grid gap.
- **Coordinates** are in the calling view's space, clipped to the window. Don't mix them with screen or scene coordinates.
- **`frame` already includes `margins`.** Use `frame` for controls. Decoration may go closer by insetting with `margins`.
- **Right-to-left** layouts get mirrored frames by default. Pass `.fixed` for physical positions.
- **No region means no fold here.** In Split View the app may sit entirely on one side.

UIKit: `view.reservedRegions(kind: .division, options: [])`, read in `layoutSubviews()`. Folding doesn't change `bounds`, so UIKit may not lay out again. Add a `UIHingeInteraction` whose handler calls `setNeedsLayout()` when the hinge *status* changes. This is a trigger to re-read regions, not a source of layout values.

## List, detail, and video together

`NavigationSplitView` handles list and detail, and `ArrangementView` can't go inside it. When a detail screen also needs two planes, read the fold inside the detail column and place the two views yourself:

```swift
@available(iOS 27.1, *)
struct LessonDetail<Video: View, Controls: View>: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ViewBuilder var video: Video
    @ViewBuilder var controls: Controls

    var body: some View {
        GeometryReader { proxy in
            let fold = proxy.reservedRegions(kind: .division).first(where: \.isActive)?.frame
            let size = proxy.size
            let isAcross = fold.map { $0.width > $0.height && $0.minY > 96 && size.height - $0.maxY > 96 } ?? false
            let top = isAcross ? fold!.minY : size.height * 0.6
            let gap = isAcross ? fold!.height : 0
            VStack(spacing: gap) {
                video.frame(height: top)
                ScrollView { controls }
                    .frame(height: max(size.height - top - gap, 0))
                    .defaultScrollAnchor(.bottom, for: .sizeChanges)
            }
            .animation(reduceMotion ? nil : .snappy, value: fold)
        }
    }
}
```

- `reservedRegions` works inside a split view column and reports the fold in that column's coordinates.
- With both columns showing and the fold running top to bottom, the split view moves its own column edge onto the fold. The detail needs no work there. With the list hidden, the detail spans the fold, so handle that direction too.
- The size checks matter: a fold that only grazes the column's edge leaves a sliver on one side. Use the larger side whole.
- Keep both views at one call site. With Reduce Motion on, apply the new geometry immediately. Reverse a fold mid-transition and verify the same field or action retains focus and a single tap fires once.
- Flat and upright, the inner display is taller than wide. Stack video over controls there; side by side squeezes the picture into a strip.
- A bottom scroll anchor alone cannot guarantee caret visibility. Keep the editor and its action reachable as the keyboard rises. If the lower pane disappears behind it, move the same editing controls into visible space above the keyboard.

## Hinge

```swift
.onHingeChange { _, new in
    guard let hinge = new.hinge else { bend = 0; return }   // nil: no hinge
    bend = hinge.status == .partiallyOpen ? hinge.angle.degrees : 0
}
```

- Status is `.closed`, `.partiallyOpen`, or `.fullyOpen`; UIKit adds `.unknown`. SwiftUI's angle is an `Angle`; UIKit's is radians.
- For effects and interactions only. Suppress decorative motion when `accessibilityReduceMotion` is true. Update rate and precision aren't guaranteed, so nothing should depend on hitting an exact angle.
- Layout code such as `if angle < 120 { twoPane }` should become an arrangement view or an active-region check.

## Vertical bars

On the outer display, and on the inner display in landscape, the system stacks the status bar, toolbar, and tab bar along the side. Inner portrait keeps horizontal bars. In Split View each app's bars go on its own outer edge, so they can be on the left.

- You get this from `.toolbar` inside `NavigationStack`, `NavigationSplitView`, or `TabView`, or from a navigation controller. Standalone `UIToolbar`, `UINavigationBar`, and `UITabBar` are left where they are.
- Give every item a title and a symbol. Items without a symbol, and custom views, can't go vertical.
- Order: Back or Close, then the prominent action, then the rest in groups. Set `visibilityPriority(_:)` so frequent actions overflow last, and use `ToolbarOverflowMenu` instead of a homemade "more" button.
- `toolbarVerticalCompressionBehavior(_:)` picks what survives when space is short: tab bar for navigation-heavy views, toolbar items for task-heavy ones.
- Content space is asymmetric. Respect each safe-area edge separately; doubling one inset or centering on the full width will be visibly off.
- Custom floating UI can follow the bars through `toolbarVerticalEdge` (environment) or `verticalBarEdge` (trait). It reports the preferred side even when no bar is showing, and is nil where vertical bars never occur.
- Avoid overriding the placement. Hero images can run under the bar with `backgroundExtensionEffect()`.

## State and windows

- Keep model objects above anything that switches with size class. An `if sizeClass == .regular { A() } else { B() }` gives A and B separate identities, so `@State` inside them resets on opening. This is the most common continuity bug.
- Text editing, scroll, and playback normally survive if view identity does.
- Use the scene's or container's size. `UIScreen.main`, `userInterfaceIdiom`, and interface orientation give wrong answers for layout here.
- Two instances of the app can be open side by side on the inner display. `UserDefaults` and `@AppStorage` are shared between them, so per-window state belongs in the scene.
- Games may lock orientation but should fill the screen in every pose, preferring a changed aspect ratio over bars.

## Camera and outer display

- "Front" and "back" change meaning when the device opens or flips. Choose cameras by direction with `AVCaptureDeviceDirectionCoordinator` (in AVKit) and rebuild its choice on change.
- While fully open and capturing with the rear camera, an app can show content on the outer display with a `CameraCaptureAccessory` inside `sceneAccessory(content:)`. The system decides whether it appears and can remove it at any time, so it can't hold anything essential.
- The pages read for this guide document no general way to draw on the outer display while the phone is open. Treat ideas like face-to-face translation as unavailable until the docs say otherwise.

## Testing

- Xcode 27.1 or later, Device Hub, iPhone Duo simulator: closed, open landscape, open portrait, partly folded in each rotation, tent, and Split View on both sides.
- UI tests can fold the simulator: `XCUIDevice.shared.hinge?.angle = 110 * .pi / 180` (radians; 0 is closed, `.pi` is flat), combined with `XCUIDevice.shared.orientation`. With the device in portrait orientation, the open window is wider than tall and the fold runs top to bottom.
- To check positions, publish the active region's frame from a debug overlay and compare control frames with it. Test open, close, and reopen with a half-typed note.
- The simulator has no camera. Capture, camera direction, and the capture accessory need a device.
- Resizable iPhone or iPhone Mirroring checks resizing, not the fold.
- Xcode 27.1 also ships an "App Resizability" agent skill. It suits layer 1 work and complements this one.

## Sources

- [SwiftUI Reduce Motion](https://developer.apple.com/documentation/swiftui/environmentvalues/accessibilityreducemotion)
- HIG, Designing for iPhone Duo: https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo
- Preparing your app for iPhone Duo: https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo
- Adjusting bar behavior on iPhone Duo: https://developer.apple.com/documentation/technologyoverviews/adjusting-bar-behavior-on-iphone-duo
- Apple group lab summary: https://developer.apple.com/forums/thread/847644
- Third-party, for region margins, clipping, and UIKit invalidation: https://bleepingswift.com/blog/reservedregion-swiftui-iphone-duo-fold
- Third-party, for hinge types and capture accessory: https://ecorpit.com/iphone-duo-sdk-new-apis-xcode-27-1-developer-guide-2026/

Appending `.md` to Apple documentation URLs returns readable text where the HTML page needs JavaScript.
