# fold-aware-design

Design, build and review apps and websites for foldable devices, including iPhone Duo, Pixel Fold, Galaxy Z Fold and Z Flip, and trifolds. This skill works with Claude Code, OpenAI Codex, Gemini CLI and Google Antigravity.

**What should change when the screen bends?** A video player can keep the picture upright and move controls to the half resting on the table. A settings list can keep scrolling as usual. In both cases, opening or closing the phone should preserve the user's place.

## Quick install

Run the [Skills CLI](https://www.skills.sh/docs/cli) in your project directory.

```bash
bunx skills add gilzero/fold-aware-design
```

For a manual install, [download the latest `.skill` archive](https://github.com/gilzero/fold-aware-design/releases/latest/download/fold-aware-design.skill). Import it in an agent that accepts `.skill` files, or unzip it into a skills directory. For a Codex project, the resulting path should be `.agents/skills/fold-aware-design/SKILL.md`.

Start a new agent session in your project and try this review, or jump to the [recommended prompt](#recommended-prompt) and [example prompts](#example-prompts).

> Review this video lesson screen for Pixel Fold and iPhone Duo. What happens if I fold the phone while typing a note? Check playback, focus and the draft. Give me the three most important fixes with file and line numbers.

The optional code audit uses Python 3 and its standard library.

## Install for all your projects

The repository's installer detects supported agents in your home folder. Use one installation method per destination and stick with it for upgrades and removal. This installer leaves manual and Skills CLI copies untouched.

```bash
bunx github:gilzero/fold-aware-design
```

With Node.js 18 or later, the equivalent command is `npx --yes github:gilzero/fold-aware-design`. To pin [v1.0.2](https://github.com/gilzero/fold-aware-design/releases/tag/v1.0.2), use `bunx github:gilzero/fold-aware-design#v1.0.2`.

The following options apply to the repository's installer only.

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
7. Test with available simulators and capture screenshots.
8. Run QC and fix any issues.

Exercise your own design judgment. Avoid unnecessary layout changes.
Report what improved, what was tested and what still needs physical-device verification.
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
$fold-aware-design Optimize this Android app for Pixel Fold and Galaxy Z Fold.
Implement adaptive layouts, tabletop mode, book posture and seamless transitions between displays.
```

### Optimize a website

```text
$fold-aware-design Make this website work beautifully on foldable phones.
Support viewport segments and device posture where available, with responsive fallbacks for other browsers.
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
Test folding, unfolding, rotation, keyboard input and split-screen transitions.
Fix the issues you find and verify the results with screenshots.
```

## What it covers

- **Design specs:** a fold plan for each screen: closed, open, half open in both directions, and split screen
- **Implementation:** SwiftUI and UIKit, Jetpack Compose and Views, CSS and JavaScript
- **Reviews:** findings ranked by severity, plus a script that scans code for patterns that break on foldables

| Path | Purpose |
| --- | --- |
| `SKILL.md` | The method, shared rules and checklist |
| `references/ios.md` | iPhone Duo: arrangement views, reserved regions, hinge, vertical bars |
| `references/android.md` | Window size, posture, tabletop, pane scaffolds, state |
| `references/web.md` | Viewport segments and device posture |
| `scripts/audit_fold.py` | Read-only source scan, standard library only |
| `bin/install.js` | The installer |

## What has been checked

- The Swift samples typecheck against the iOS 27.3 SDK. An app built with this skill was run in the iPhone Duo simulator: closed, open, and half open in both directions.
- The Kotlin examples target Compose Material 3 Adaptive 1.3.0. The snippet check used `compileSdk` 36. A full app build with that library requires `compileSdk` 37 and Android Gradle Plugin 9.1.
- The web patterns were tried in Chromium with an emulated fold.
- Nothing has been tested on a physical foldable.

Platform facts were checked against vendor documentation in December 2026. These APIs are new, so each reference links its sources.

## License

[MIT](LICENSE)
