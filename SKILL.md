---
name: fold-aware-design
description: Design, build, or review apps and websites for foldable devices (iPhone Duo, Pixel Fold, Galaxy Z Fold and Z Flip, trifolds) so they use the fold itself instead of shipping a stretched tablet layout. Use whenever a task mentions foldables, folding phones, hinges, creases, inner/outer or cover screens, half-open, tabletop, book, tent, laptop or Flex Mode postures, ArrangementView, ReservedRegion, onHingeChange, FoldingFeature, WindowManager posture, device-posture or viewport-segments, or asks why an app feels wrong when the phone is unfolded, even if the user only says "make it work on the new folding iPhone". Covers UX specs, SwiftUI/UIKit, Jetpack Compose/Views, web CSS/JS, and code audits. Not for "above the fold" marketing copy or for tablet-only responsive work with no folding device.
---

# Fold-aware design

A tablet is one rigid sheet. A foldable changes size, bends into two planes, stands up by itself, and has a second display. Layout that only reacts to width covers the first of those and ignores the rest.

**The fold test:** picture the same screen on a rigid tablet of the same size. If nothing about the design would change, the fold is doing no work. That is fine for some screens (a settings list) and a missed opportunity for others (a video call). Decide which one you have, and say so.

## Three layers, in order

Work bottom-up. A clever half-open layout on top of an app that letterboxes or loses its scroll position is worse than no fold work at all.

1. **Resizes.** Fills any window size, keeps state when the device opens, closes, folds, rotates, or enters split screen.
2. **Fold-safe.** When the device is partly folded, nothing people must read or tap sits in the bend.
3. **Fold-purposeful.** On the screens where it helps, the fold does a job: it separates watching from controlling, one page from the next, or a list from its detail.

Most apps need layers 1 and 2 everywhere, and layer 3 on one to three screens. Name those screens.

## Workflow

1. **Scope.** Which devices and platforms, which screens, and is the job a spec, an implementation, or a review? If the user has code, read it first. If the devices aren't stated, cover book-style foldables and mention what differs for flip phones.
2. **Give the fold a job per screen** using the table below.
3. **Read the platform reference** before writing code or naming an API. These APIs are recent and easy to misremember:
   - iPhone Duo, SwiftUI, UIKit → `references/ios.md`
   - Android, Compose, Views, Samsung, Pixel → `references/android.md`
   - Websites, PWAs → `references/web.md`
   - Flutter, React Native → use the method here, plus the native reference for what each platform expects
4. **For existing code, run the audit** to find layer 1 problems quickly:
   `python3 scripts/audit_fold.py <source-dir>` (add `--json` for machine output, `--fail-on high` for CI). It matches patterns, so open each hit before reporting it, and don't treat a clean run as proof.
5. **Design or implement**, then go through "Check before finishing".

## What job does the fold do here?

| The screen is mainly for | Job of the fold | Half open |
|---|---|---|
| Watching, calling, capturing while hands are busy or free | Separates viewing from controlling; the device is its own stand | Picture on the upright half, controls on the half lying flat |
| Reading long text or paged content | Page boundary, like a spine | Two pages or columns, one per side |
| Browsing a collection and opening items | Boundary between list and detail | Each pane takes one side |
| Working on one thing while consulting or adjusting another | Boundary between canvas and tools, or source and output | Canvas on one side, tools on the other |
| Panning a continuous canvas (map, whiteboard, sheet) | None for the canvas; it runs through | Only floating controls move off the bend |
| Scrolling a feed, article, form, or settings list | None | Leave it alone. Scrolling already brings content out of the bend |
| Two people facing each other, or camera framing | Uses the second display | Platform support is narrow; check the reference first |

"None" is a real answer. Splitting a settings list because the hinge bent makes the app worse, and reviewers should call it out.

## Rules that hold on every platform

**Every function works in every pose.** People fold for comfort, stands, or because a pocket demands it. Some can't easily hold a half-open pose at all. A pose may make something nicer; it must never be the only way to reach it.

**Opening shows more, not bigger, and closing loses nothing.** Opening can reveal one more level of hierarchy, such as list plus detail. Closing needs a defined landing: normally the detail the person was in, with back leading to the list.

**Move little.** When the hinge bends mid-task, people are looking at a control they are about to touch. Shift what the bend covers and keep the rest where it was. Rearrange a screen fully only if its fold job calls for two planes, and keep each control's identity so it slides rather than vanishes. The neatest way to do this is to give the flat, open layout the same two areas as the half-open one, so bending only moves the divider onto the fold.

**Ask the platform where the fold is.** Get position, direction, and whether it is active from the API, every time the window changes. Don't assume the middle of the screen (the app may be in a split-screen half), don't infer fold direction from device orientation, and don't hardcode a crease width or a hinge-angle range. Published numbers like "75° to 135°" or "16 above, 40 below" come from particular vendors and don't transfer.

**Fold direction decides the pose.** A fold running left-right gives an upright half and a flat half (tabletop, laptop). A fold running top-bottom gives two side-by-side pages (book). Flip phones held normally are the first kind. Book-style phones can be either, depending on rotation, so handle both.

**A flat screen has no gutter to respect.** On single-panel foldables, treat the fold as a boundary only while it is active or separating. Reserving a permanent empty strip wastes the display people paid for. Lining up a column gap with the fold is good; an even number of grid columns does this for free. Devices with a physical gap between two screens are the exception, and the platform reports them as separating even when flat.

**Containers first, geometry second.** System split views, pane scaffolds, sheets, menus, and alerts already avoid the fold. Hand-placed geometry is for custom surfaces: floating palettes, players, game HUDs, custom grids.

**Reading order follows the task.** With content on two planes, check that VoiceOver or TalkBack finishes one side before crossing, and that large text still fits in a half-height pane.

## Where Apple and Google differ

The two platforms want different things. One spec for both needs a column for each.

| | iPhone Duo | Android foldables |
|---|---|---|
| Official stance | Design for size classes, not poses. Small adjustments when folding | Posture-specific layouts are encouraged and are part of the top quality tier |
| Getting two planes | `ArrangementView` (split or overlay) reacts to the fold for you | You detect tabletop or book posture and choose the layout |
| Custom avoidance | `ReservedRegion` with kind `.division` | `FoldingFeature` bounds, `isSeparating`, `occlusionType` |
| Hinge angle | Available, for effects and never for layout | Not part of `FoldingFeature`; accuracy varies by device |
| Navigation bars | System moves them to the side; keep standard bars | Rail or bar chosen by window size, e.g. `NavigationSuiteScaffold` |
| Second display while open | Documented for camera capture only, and the system decides when | Rear and dual display modes, on devices that report support |

So on iPhone Duo, "use the fold" usually means picking the right arrangement container and deciding what is primary. On Android it means designing the posture. A custom per-pose layout switch on iPhone Duo goes against Apple's guidance; if a user asks for one, explain that and offer the arrangement version.

## What to deliver

**For a design or spec**, give each important screen a fold plan, then the reasoning in a few sentences:

```markdown
### <Screen>
Job of the fold: <one phrase, or "none, because ...">

| State | What people see | What moved from the previous state |
|---|---|---|
| Closed (outer display) | | |
| Open, flat | | |
| Half open, fold left-right | | |
| Half open, fold top-bottom | | |
| Split screen beside another app | | |

Carries across every change: <scroll position, draft, playback time, selection, focus>
Platform notes: <where iPhone Duo and Android differ>
```

Write "same as open, flat" where that is true. It usually is for several rows, and saying so stops someone from inventing a layout.

Keep the spec to the length asked for; count words when there is a limit (a page is roughly 500). When space is tight, give full tables only to the screens where the fold has a job, cover the rest in one line each ("scrolls, no fold layout, resizes to N columns"), and drop API detail the engineers will find in the docs. Never drop the "carries across" line or the platform differences.

**For a review**, list findings most serious first. Each one has the location, the pose or transition that triggers it, what the person experiences, and the fix. Label each with its layer (resizes, fold-safe, fold-purposeful) so teams can fix the floor first. Separate what you confirmed in the code from what needs a device or simulator.

**For an implementation**, change the code, then say which poses you reasoned through and which still need a simulator run. Without one you can't claim it was tested.

## Check before finishing

- [ ] Open, close, half-fold, rotate, and split screen each keep scroll position, drafts, selection, playback, and focus. The easy one to miss is closing mid-edit.
- [ ] No layout decision reads physical screen size, device model, or orientation in place of window size.
- [ ] Half open in both fold directions, nothing tappable or essential sits in the bend.
- [ ] Every action available half open is also available flat and closed.
- [ ] Each layer 3 screen has a named job for the fold, and screens without one were left alone.
- [ ] In a split-screen half the layout still works, including when the fold isn't in the window.
- [ ] New APIs are gated by version or feature detection, with a working layout underneath.
- [ ] Largest text size and screen reader order checked in the half-open layout.

The platform references record when they were last checked and link their sources. If you can reach the docs and the task depends on a signature, confirm it there.
