---
name: fold-aware-design
description: Design, build, or review iOS, Android, and web interfaces for foldable devices such as iPhone Duo, Pixel Fold, and Galaxy Z Fold or Flip. Use for hinge-aware layouts, tabletop or book postures, and keeping state across folding and unfolding.
---

# Fold-aware design

A foldable can change size, bend into two planes, stand up by itself or move an app to a cover display. Layout that only reacts to width covers the first of those and ignores the rest.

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
4. **When reviewing existing code**, run `python3 "<skill-dir>/scripts/audit_fold.py" <source-dir>` with the directory containing this SKILL.md. Use `--json` for machine output or `--fail-on high` for CI. Inspect each match in context. A clean scan still needs a manual review.
5. **Stay in the requested mode.** For each important task, start an action, change posture mid-action, then finish or cancel it. Use [interaction testing](references/interaction-testing.md) to choose a relevant case. For a spec, describe the expected result. For a review or implementation, report what you could verify.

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

**Keep actions available wherever the app can run.** Some people can't hold a half-open pose. Provide a flat-screen way to do the same task. Check what the cover display supports before promising a layout there.

**Plan for closing and returning.** Opening can reveal list and detail together. If the app continues on the cover, keep the current detail with Back leading to the list. If continuation requires a gesture, test both choices. If the app backgrounds or the device locks, respect its background policy and restore the task on return.

**Move little.** Keep the same controls and move only what the bend covers. For a two-plane layout, reuse the same areas when flat so only the divider needs to move. Respect reduced motion and handle a reversal before the transition finishes.

**Ask the platform where the fold is.** Get position, direction, and whether it is active from the API, every time the window changes. Don't assume the middle of the screen (the app may be in a split-screen half), don't infer fold direction from device orientation, and don't hardcode a crease width or a hinge-angle range. Published numbers like "75° to 135°" or "16 above, 40 below" come from particular vendors and don't transfer.

**Fold direction decides the pose.** A fold running left-right gives an upright half and a flat half (tabletop, laptop). A fold running top-bottom gives two side-by-side pages (book). Flip phones held normally are the first kind. Book-style phones can be either, depending on rotation, so handle both.

**Reserve space only where needed.** On single-panel foldables, treat the fold as a boundary while it is active or separating. Align column gaps with the reported fold when possible. On dual-screen devices a physical gap still matters when flat.

**Start with platform containers and verify the result.** Check the label, full hit area and focus ring of each critical action, including native dialogs, menus and floating controls. If they cross the bend or gap, fit the existing surface into a usable pane and preserve focus.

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
| Closed, app visible on cover (automatic or after a gesture) | | |
| Return after lock or backgrounding | | |
| Open, flat | | |
| Half open, fold left-right | | |
| Half open, fold top-bottom | | |
| Split screen beside another app | | |

Carries across every change: <scroll position, draft, playback time, selection, focus>
Platform notes: <where iPhone Duo and Android differ>
```

Mark unsupported cases as such. Write "same as open, flat" where that is true. Include one mid-task transition and its expected outcome for each important task.

Keep the spec to the length asked for; count words when there is a limit (a page is roughly 500). When space is tight, give full tables only to the screens where the fold has a job, cover the rest in one line each ("scrolls, no fold layout, resizes to N columns"), and drop API detail the engineers will find in the docs. Never drop the "carries across" line or the platform differences.

**For a review**, list findings most serious first. Include the layer (resizes, fold-safe, fold-purposeful), location, triggering transition, user impact and fix.

**For an implementation**, change the code and exercise the affected tasks. In both reviews and implementations label each result **observed** (name the environment), **inferred from code** (cite the location), or **untested** (give the next check).

## Check before finishing

- [ ] Open, half-fold, rotate and split screen preserve scroll, draft, selection, playback and focus. Close mid-edit and check continuation or restoration on return.
- [ ] For each mid-task change, record focus, surviving state, control reachability and action count. A single submission commits once. Cancelling before submission commits nothing.
- [ ] No layout decision reads physical screen size, device model, or orientation in place of window size.
- [ ] Half open in both fold directions, nothing tappable or essential sits in the bend.
- [ ] Actions work flat and on supported cover layouts. Check playback or recording against the app's background policy.
- [ ] Each layer 3 screen has a named job for the fold, and screens without one were left alone.
- [ ] In a split-screen half the layout still works, including when the fold isn't in the window.
- [ ] New APIs are gated by version or feature detection, with a working layout underneath.
- [ ] Largest text size and screen reader order checked in the half-open layout.

The platform references record when they were last checked and link their sources. If you can reach the docs and the task depends on a signature, confirm it there.
