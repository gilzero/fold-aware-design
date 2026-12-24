# Maintaining fold-aware-design

This repository ships an agent skill, a standalone installer and a read-only source audit. The Apple and WeChat examples are reference material. There is no Xcode app target, deployable Mini Program or database migration here.

## Where changes belong

- Keep the shared workflow, three design layers and completion checklist in [SKILL.md](SKILL.md). Preserve the distinction between a specification, a review and an implementation.
- Put platform APIs, version requirements, examples and sources in [iOS](references/ios.md), [Android](references/android.md), [HarmonyOS](references/harmonyos.md), [WeChat](references/wechat.md) or [web](references/web.md). Route by the runtime that owns the screen. Record when you checked the sources and which SDK, client or browser you used.
- Keep cross-platform scenarios in [interaction testing](references/interaction-testing.md). Use sample dimensions as test cases. Read actual fold geometry and window bounds for layout.
- Keep [README.md](README.md) focused on installation, prompts and verified behavior. Keep README.md and AGENTS.md at or below 150 lines each.
- Update `agents/openai.yaml` when the skill's name, description or default prompt changes.

## Checks

Run `bun qc` for installer tests, audit fixtures, the WeChat example and Ruff. Tests use Bun and uv with Python 3.12. The installer reads its version from `package.json`. Check it with `bun bin/install.js --version`.

For a fresh project install, use a temporary directory so the check leaves existing installations untouched.

```sh
project="$(mktemp -d)"
bun bin/install.js codex --project "$project"
bun bin/install.js codex --project "$project" --uninstall
```

- Preserve the installer's safeguards for edited files, extra files, unrecognized directories and symlinks. Exercise changes in `tests/install.test.js`.
- Keep `scripts/audit_fold.py` read-only and standard-library only. Exercise changed rules against small fixtures with `uv run --no-project --python 3.12 scripts/audit_fold.py --json <source-dir>`. Inspect matches in context.
- Keep the WeChat page example runnable. `tests/fold.test.js` exercises the documented hooks with simulated APIs. Record real-client evidence separately, especially touch alignment and keyboard composition.
- For the ArkTS and WeChat audit rules, keep positive and negative fixtures. Include missing crease data, multiple creases, a resize without a fold event, and an unrelated `app.json` when checking coverage.
- For skill changes, try a representative request with the working copy. Confirm the answer identifies the affected action, what survives the posture change and how to verify it.
- For changed examples, typecheck or compile the snippets where possible. Test the affected interaction in an available browser, simulator or device. Distinguish observed behavior, code inference and untested cases.

## Packaging

The package version lives in `package.json`. Keep README version notes aligned with it. Only link a specific tag or release asset once it exists.

Run `bun run package:skill` after committing. It archives `HEAD` into `fold-aware-design.skill` with a single `fold-aware-design/` folder containing `SKILL.md`, `agents/`, `references/`, `scripts/` and `LICENSE`. If the payload changes, keep the archive command, installer file list and install tests aligned.

Verify the archive with `unzip -t fold-aware-design.skill`. Compare the extracted references against a fresh installer copy and confirm every local link in `SKILL.md` resolves inside the bundle. Publishing the archive to GitHub is a separate release step.
