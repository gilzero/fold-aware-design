# fold-aware-design

An agent skill for designing, building and reviewing apps and websites on foldable devices: iPhone Duo, Pixel Fold, Galaxy Z Fold and Z Flip, and trifolds. It asks one question of every screen: if this were a rigid tablet of the same size, would anything about the design change? The agent then gives the fold a job, or says plainly that it has none.

It follows the open `SKILL.md` format, so the same folder works in Claude Code, OpenAI Codex, Gemini CLI and Google Antigravity.

## Quick install

```bash
npx --yes github:gilzero/fold-aware-design
```

This installs the skill for every supported agent found on your computer. Start a new agent session, open your project and ask:

> Make this app work well on the iPhone Duo and Pixel Fold.

To upgrade, run the same command again. `bunx github:gilzero/fold-aware-design` works the same way. If it says no supported agent was found, name yours, for example by adding `claude` to the end.

You need Node.js 18 or later, or Bun, for the installer, and `python3` for the audit script.

## Install options

```bash
npx --yes github:gilzero/fold-aware-design claude codex
npx --yes github:gilzero/fold-aware-design --project
npx --yes github:gilzero/fold-aware-design#v1.0.2
```

| Option | Effect |
| --- | --- |
| `claude` `codex` `gemini` `antigravity` `all` | Agents to install for. Default: those found in your home folder |
| `--project [dir]` | Install into a project (default: current directory) |
| `--link` | Symlink to a local checkout instead of copying, for developing the skill |
| `--force` | Replace or remove a symlink pointing elsewhere, leaving its destination intact |
| `--uninstall` | Remove the skill from the selected agents |
| `--dry-run` | Show what would change |

Upgrades and uninstalls check that the installed copy is intact. The installer leaves edited copies, extra files and unrecognized folders in place, even with `--force`. Move the folder aside to keep your changes before reinstalling. Codex and Gemini CLI share one copy, so removing it affects both.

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
