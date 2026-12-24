import { afterEach, beforeEach, expect, setDefaultTimeout, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { version } from '../package.json'

// Each installer case launches several CLI processes.
setDefaultTimeout(30_000)

const root = dirname(import.meta.dir)
let project
let target

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'fold-aware-test-'))
  target = join(project, '.agents', 'skills', 'fold-aware-design')
})

afterEach(() => rmSync(project, { recursive: true }))

function runFrom(source, ...args) {
  const result = spawnSync(process.execPath, [join(source, 'bin/install.js'), 'codex', '--project', project, ...args], {
    cwd: project,
    env: { ...process.env, HOME: project },
    encoding: 'utf8'
  })
  if (result.error) throw result.error
  return result
}

function run(...args) {
  return runFrom(root, ...args)
}

function copyInstaller(destination) {
  for (const name of ['bin', 'package.json', 'SKILL.md']) {
    cpSync(join(root, name), join(destination, name), { recursive: true })
  }
}

test('dry runs, installs, reinstalls and removes an intact copy', () => {
  expect(run('--dry-run').status).toBe(0)
  expect(existsSync(target)).toBe(false)
  expect(run().status).toBe(0)
  expect(readFileSync(join(target, '.version'), 'utf8').trim()).toBe(version)
  expect(run().status).toBe(0)
  expect(run('--uninstall', '--dry-run').status).toBe(0)
  for (const name of ['SKILL.md', 'LICENSE', 'agents/openai.yaml', 'scripts/audit_fold.py',
    'references/android.md', 'references/harmonyos.md', 'references/ios.md', 'references/web.md',
    'references/wechat.md', 'references/interaction-testing.md']) {
    expect(readFileSync(join(target, name))).toEqual(readFileSync(join(root, name)))
  }
  expect(run('--uninstall').status).toBe(0)
  expect(existsSync(target)).toBe(false)
})

for (const kind of ['unmanaged folder', 'unrelated version marker', 'extra file', 'edited skill']) {
  test(`preserves an ${kind} across install, link and uninstall`, () => {
    if (kind === 'edited skill' || kind === 'extra file') expect(run().status).toBe(0)
    else mkdirSync(target, { recursive: true })
    if (kind === 'unrelated version marker') writeFileSync(join(target, '.version'), '1.0.1\n')
    const localFile = join(target, kind === 'edited skill' ? 'SKILL.md' : 'notes.txt')
    writeFileSync(localFile, 'local changes')
    for (const flags of [[], ['--dry-run'], ['--force', '--link'], ['--uninstall', '--force']]) {
      const result = run(...flags)
      expect(result.status).toBe(1)
      expect(result.stderr).toContain('untouched')
      expect(readFileSync(localFile, 'utf8')).toBe('local changes')
    }
  })
}

test('does not remove the checkout running the installer', () => {
  copyInstaller(target)
  expect(runFrom(target, '--uninstall').status).toBe(1)
  expect(existsSync(join(target, 'bin/install.js'))).toBe(true)
})

test('a missing source file leaves the previous install intact', () => {
  expect(run().status).toBe(0)
  const broken = join(project, 'incomplete')
  copyInstaller(broken)
  expect(runFrom(broken).status).not.toBe(0)
  expect(readFileSync(join(target, 'SKILL.md'))).toEqual(readFileSync(join(root, 'SKILL.md')))
  expect(run('--uninstall').status).toBe(0)
})

test('refuses a symlink inside a managed copy even when its contents match', () => {
  expect(run().status).toBe(0)
  const file = join(target, 'SKILL.md')
  const external = join(project, 'external.md')
  cpSync(file, external)
  unlinkSync(file)
  symlinkSync(external, file)
  expect(run('--uninstall').status).toBe(1)
  expect(lstatSync(file).isSymbolicLink()).toBe(true)
  expect(existsSync(external)).toBe(true)
})

test('force changes only the link and preserves its destination', () => {
  const other = join(project, 'other')
  const checkout = join(project, 'checkout')
  copyInstaller(checkout)
  mkdirSync(other)
  writeFileSync(join(other, 'notes.txt'), 'keep')
  mkdirSync(dirname(target), { recursive: true })
  symlinkSync(other, target, 'dir')
  expect(run().status).toBe(1)
  expect(run('--uninstall').status).toBe(1)
  expect(realpathSync(target)).toBe(realpathSync(other))
  expect(runFrom(checkout, '--force', '--link').status).toBe(0)
  expect(realpathSync(target)).toBe(realpathSync(checkout))
  expect(runFrom(checkout, '--uninstall').status).toBe(0)
  expect(existsSync(target)).toBe(false)
  expect(existsSync(join(checkout, 'SKILL.md'))).toBe(true)
  expect(readFileSync(join(other, 'notes.txt'), 'utf8')).toBe('keep')
})
