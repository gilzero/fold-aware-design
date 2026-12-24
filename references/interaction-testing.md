# Change posture during a task

Choose one transition per important task. Start in a known state, change posture before the action finishes, then finish or cancel. Repeat the risky step in reverse. Use the platform reference for simulator setup and API availability.

| Start | Interrupt | Check |
|---|---|---|
| Open a dialog by keyboard | Fold while its primary button has focus | The label, hit area and focus ring fit in one pane. Tab stays inside the modal. Escape dismisses it and returns focus to the opener or the next logical control. |
| Select text in a draft while video plays | Enter tabletop and open the keyboard, then hide it | The same field retains text, selection and focus. The caret and action are reachable even if the keyboard covers the lower pane. The player keeps its position and controls stay visible. |
| Press a button or drag a scrubber | Reverse the fold before the movement finishes, then release | The original action completes once or cancels cleanly. The drag ends and neighboring controls stay idle. Repeat with reduced motion. |
| Edit a detail in two panes | Close with automatic continuation, accept or skip a continuation gesture, or lock and return | On supported covers the detail stays open with Back to the list. After unlock, restore the intended session, selection and draft. Respect playback, recording and authentication policies. |
| Submit a change | Fold while the request is pending, then complete it or fail and retry | A layout change sends no extra request. Only the current result applies. Success commits once. Errors keep the draft and a reachable retry. |
| Navigate with large text or a screen reader | Move between one and two panes, including an empty result | Reading order and focus follow the task. Labels and the next action remain reachable. Check the empty state's action too. |

## Test the same draft across window changes

For mainland China coverage without a specified device list, start with Pura X Max for the wide cover and vivo X Fold6 for a bend that can change the app window. Add a trifold or restricted cover when the task depends on those states. Run only the builds the product supports.

Choose the rows that apply. On a test record, open a long note, select Chinese text and begin an edit. Record the item ID, selection, draft and intended Back destination. Check committed text separately from an unfinished input-method composition.

| Case | Interrupt the edit | Check after the change |
|---|---|---|
| Wide fold | Start on a short cover with the keyboard visible, open wide, then reverse before the layout settles. | The same editor is reachable. The action stays above the keyboard or scrolls into view. A second pane appears only if both panes fit. |
| System multitasking | Shrink the app into a tile without bending, then change posture. Park or replace it and return. | Retain the selected note if the list disappears. Check Back, keyboard focus and hit areas when restored. See [Android window modes](android.md#manufacturer-window-modes). |
| Trifold | On supported hardware, go single → double → triple and back. Also jump directly between the smallest and largest states. Move the window across the second crease. | Compare every active crease with the current pane. Check the actual tap on the moved button. Verify supported states per model using the [HarmonyOS cases](harmonyos.md#huawei-cases-to-exercise). |
| Restricted cover | Close onto a task card, notification, lock screen or guest view, then reopen. | Only supported actions and intended content appear. The full task is recoverable after unlock or reopening. Guest controls stop when sharing ends. |
| WeChat Mini Program | Try resize alone, fold alone, then hide and show the page twice. Repeat without fold APIs. | Recheck the window and safe area. Verify the same visible action still targets the original item. Check for duplicate callbacks using the [WeChat guide](wechat.md). |

Finish once and count one write. In separate runs cancel before submission (zero writes) and fail a save (draft retained, retry reachable). A screenshot can establish which item is visible. Verify input, focus and effects independently.

## Reproduce the boundary cases

These are test inputs. Derive layout from the actual window and content.

- **Web** — Try a 744 × 480 CSS pixel viewport with a gap from x = 360 to 384. A centered button at x = 372 is in the gap even if it has focus. Centering in the left pane puts it at x = 180. Check the full button rectangle and outline, including after scrolling long content. Repeat with a zero-width crease, stacked panes and an ordinary viewport.
- **Android** — At 700 × 400 dp expect one list/detail pane. At 700 × 600 dp try two if content fits at large text sizes. In a separate 840 px high window with a horizontal fold at y = 420, let the keyboard leave 400 px visible. The fold still divides the window.
- **iOS** — Enable Reduce Motion, move the divider and reverse direction mid-change. Check the final control position, focus and action count. Repeat with normal motion.

## Record evidence

For each case, give the starting state, transition, expected result and evidence. Record focus, preserved state, reachability and the number of effects. A cancelled submission should produce zero writes.

- **Observed** — Name the device, simulator or browser and what you measured. A screenshot can show placement. Use focus inspection and an event or request count to check behavior.
- **Inferred from code** — Cite the relevant file and line. State which behavior the code suggests.
- **Untested** — Name the missing environment or input and how to check it. An emulated gap alone cannot establish physical touch behavior.
