# fold-aware-design

Design, build and review iOS, Android and HarmonyOS apps, websites and WeChat Mini Programs on foldable phones. Covers iPhone Duo, Pixel Fold, Galaxy Z Fold and Z Flip, Huawei, Xiaomi, vivo, HONOR and OPPO. Works with Claude Code, OpenAI Codex, Gemini CLI and Google Antigravity.

**What should change when the screen bends?** A video player can keep the picture upright and move controls to the half resting on the table. A settings list can keep scrolling as usual. In both cases, the user should be able to finish what they started.

**Version 1.0.4** adds [HarmonyOS](references/harmonyos.md) and [WeChat Mini Program](references/wechat.md) guidance, five source checks and [multitasking tests](references/android.md#manufacturer-window-modes) for Xiaomi, vivo, HONOR and OPPO.

## Quick install

Run the [Skills CLI](https://www.skills.sh/docs/cli) in your project directory.

```bash
bunx skills add gilzero/fold-aware-design
```

For a manual install, [download the latest published `.skill` archive](https://github.com/gilzero/fold-aware-design/releases/latest/download/fold-aware-design.skill). Published archives can lag the default branch. Import it in an agent that accepts `.skill` files, or unzip it so the Codex project path is `.agents/skills/fold-aware-design/SKILL.md`.

Start a new agent session in your project and try this review, or jump to the [recommended prompt](#recommended-prompt) and [example prompts](#example-prompts).

> Review this video lesson screen for Pixel Fold and iPhone Duo. What happens if I fold the phone while typing a note? Check playback, focus and the draft. Give me the three most important fixes with file and line numbers.

The optional audit uses Python 3 and its standard library. From a checkout, run `python3 scripts/audit_fold.py <source-dir> --json`. Review each match in context and [test the interaction](references/interaction-testing.md) on the target device.

## Install for all your projects

The repository's installer detects supported agents in your home folder. Use one installation method per destination and stick with it for upgrades and removal. This installer leaves manual and Skills CLI copies untouched.

```bash
bunx github:gilzero/fold-aware-design
```

With Node.js 18 or later, the equivalent command is `npx --yes github:gilzero/fold-aware-design`. To pin a version, append `#` and a [published tag](https://github.com/gilzero/fold-aware-design/tags) to the repository name. The options below apply only to this installer.

| Option | Effect |
| --- | --- |
| `claude` `codex` `gemini` `antigravity` `all` | Agents to install for. Default: those found in your home folder |
| `--project [dir]` | Install into a project (default: current directory) |
| `--link` | Symlink to a local checkout instead of copying, for developing the skill |
| `--force` | Replace or remove a symlink pointing elsewhere, leaving its destination intact |
| `--uninstall` | Remove the skill from the selected agents |
| `--dry-run` | Show what would change |

Upgrades and uninstalls check that the installed copy is intact. The installer leaves edited copies, extra files and unrecognized folders in place, even with `--force`. Move the folder aside to keep your changes before reinstalling. Codex and Gemini CLI share one copy, so removing it affects both.

## Recommended prompt

In Codex, paste this into an existing app project when you want the agent to review, implement and test the changes.

```text
$fold-aware-design

Make this app a first-class foldable experience.

1. Audit the existing code and UX.
2. Identify which screens would benefit from fold-specific interactions.
3. Design adaptive layouts for all supported postures.
4. Implement the improvements using native platform APIs.
5. Preserve navigation, drafts, playback, focus and scroll position.
6. Maintain the existing visual identity and ordinary phone experience.
7. Change posture mid-task in available simulators. Check focus, state, reachability and duplicate actions. Capture screenshots.
8. Run QC and fix any issues.

Exercise your own design judgment. Avoid unnecessary layout changes.
Report what improved. Separate observed results, inferences from code and untested cases.
```

## Example prompts

### Audit an existing app

```text
$fold-aware-design Audit this entire project for foldable device compatibility.
Identify UX issues, broken layouts, state loss and missed design opportunities.
Rank findings by severity. Don't change code yet.
```

### Make an iOS app fold-aware

```text
$fold-aware-design Make this SwiftUI app feel native on iPhone Duo.
Support closed, unfolded, partially folded and split-screen layouts.
Preserve the existing design language and backward compatibility.
```

### Improve an Android app

```text
$fold-aware-design Optimize this app for Pixel Fold, Galaxy Z Fold and vivo X Fold6.
Keep the selected note when the list collapses into a tile. Test tabletop mode and returning from another app.
```

### Review Chinese foldables

> $fold-aware-design Review the ArkUI app and WeChat Mini Program separately on Huawei Pura X Max and Mate XT. Start a Chinese draft on the cover. Open directly to the largest screen, then tap Save. Verify the same note, selection and one write. List any checks that still need hardware.

### Optimize a website

```text
$fold-aware-design Make this website work beautifully on foldable phones.
Support viewport segments and device posture where available, with responsive fallbacks for other browsers.
Fold with a native dialog open. Check the full button and focus ring, then dismiss with Escape and verify focus returns.
```

### Design a new product

```text
$fold-aware-design Design a foldable-first AI note-taking app.
Explain the layout and interaction model for every screen in closed, unfolded, book and tabletop modes.
Produce a UX specification before implementation.
```

### Discover creative opportunities

```text
$fold-aware-design Explore how this app could take advantage of a folding screen.
Find interactions that would be impossible or less useful on a rigid tablet.
Prioritize genuinely useful ideas and avoid gimmicks.
```

### Test and fix

```text
$fold-aware-design Run this app in the available foldable simulators.
Close mid-edit with the keyboard open, then continue on the cover or unlock and return.
Fix any lost drafts or focus. Verify that Save writes once and cancelling before submission writes nothing.
```

## What it covers

| Path | Purpose |
| --- | --- |
| [Skill](SKILL.md) | Design specs, implementation and reviews ranked by severity |
| [iOS](references/ios.md) | iPhone Duo, SwiftUI and UIKit |
| [Android](references/android.md) | Compose, Views, tabletop and manufacturer window modes |
| [HarmonyOS](references/harmonyos.md) | ArkUI, display changes, multiple creases and cover controls |
| [WeChat](references/wechat.md) | Mini Program sizing, optional fold APIs and verifying taps |
| [Web](references/web.md) | Viewport segments, native dialogs and device posture |
| [Interaction tests](references/interaction-testing.md) | Change posture mid-task and verify the outcome |
| [Source audit](scripts/audit_fold.py) | Read-only scan, including ArkTS and WeChat checks |

## What has been checked

- The Swift samples typecheck against the iOS 27.3 SDK. An app built with this skill was run in the iPhone Duo simulator: closed, open, and half open in both directions.
- Kotlin snippets compiled against Material 3 Adaptive 1.3.0 and the Android 36 platform jar with app-specific types stubbed. A full app build requires `compileSdk` 37 and Android Gradle Plugin 9.1.
- Chromium emulation covered dialog placement, keyboard focus, scrolling and dismissal. Physical foldables remain untested.
- The WeChat example ran with simulated client APIs in Bun and a Chromium test page. It retained text selection through five window changes. ArkUI guidance is based on documentation and source review.

Platform sources checked in December 2026. [Maintenance](AGENTS.md) · [MIT license](LICENSE)
