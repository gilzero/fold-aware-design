#!/usr/bin/env node
// @file: install.js
// @desc: install skill into coding agents
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const SKILL_NAME = 'fold-aware-design'
const SKILL_ROOT = path.resolve(__dirname, '..')
const SKILL_FILES = ['SKILL.md', 'references', 'scripts', 'agents', 'LICENSE']
const SKILL_VERSION = require('../package.json').version
const VERSION_FILE = '.version'
const CHECKSUM_FILE = '.fold-aware-design.sha256'
// Copies from v1.0.0, v1.0.1 and 7c89fed only carried a generic .version file.
const LEGACY_DIGESTS = new Set([
  'fff3e7d1caea110fc20a6c0e84dd0068e8f7900ff9fbaf1bb12f7e4160242927',
  'eeece67b9880d20409af09c04f33e6019a941e01be50690e744a9f19f9e78ba5',
  'fedb2fa1c41de423ecb84b40d3a1e7b83ca02784e331fc40273b58c1f2cb3a11'
])

// Documented skill folders, checked 2026-12-07. `home` detects the agent; `user` and `project` hold skills.
// Codex and Gemini CLI both read .agents/skills, so one copy there serves both.
const AGENTS = {
  claude: { label: 'Claude Code', home: '.claude', user: '.claude/skills', project: '.claude/skills' },
  codex: { label: 'OpenAI Codex', home: '.codex', user: '.agents/skills', project: '.agents/skills' },
  gemini: { label: 'Gemini CLI', home: '.gemini', user: '.agents/skills', project: '.agents/skills' },
  antigravity: {
    label: 'Google Antigravity',
    home: '.gemini/antigravity',
    user: '.gemini/config/skills',
    project: '.agents/skills'
  }
}

const USAGE = `Install the ${SKILL_NAME} skill into coding agents.

Usage: install [agent...] [options]
       Run it again at any time to upgrade to the latest version.

Agents: ${Object.keys(AGENTS).join(', ')}, all
        With none named, installs for every agent found on this machine.

Options:
  --project [dir]  install into a project (default: current directory) instead of your user folder
  --link           symlink to this checkout instead of copying (for developing the skill)
  --force          replace or remove a symlink that points elsewhere
  --uninstall      remove the skill from the selected agents
  --dry-run        show what would change without changing anything
  --version        print the version this installer carries
  -h, --help       show this help`

class UsageError extends Error {}
class InstallConflict extends Error {}

function parseArguments(argv) {
  const options = { agents: [], projectDirectory: null, link: false, force: false, uninstall: false, dryRun: false, help: false, version: false }
  const flags = { '--link': 'link', '--force': 'force', '--uninstall': 'uninstall', '--dry-run': 'dryRun', '--help': 'help', '-h': 'help', '--version': 'version', '-v': 'version' }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--project') {
      const next = argv[index + 1]
      const hasDirectory = next !== undefined && !next.startsWith('-') && !(next in AGENTS) && next !== 'all'
      options.projectDirectory = path.resolve(hasDirectory ? next : '.')
      if (hasDirectory) index += 1
    } else if (argument in flags) {
      options[flags[argument]] = true
    } else if (argument === 'all') {
      options.agents = Object.keys(AGENTS)
    } else if (argument in AGENTS) {
      options.agents.push(argument)
    } else {
      throw new UsageError(`Unknown argument: ${argument}`)
    }
  }
  return options
}

function selectAgents(options) {
  if (options.agents.length > 0) return [...new Set(options.agents)]
  // In a project every agent is a candidate; for a user install, only those already set up.
  if (options.projectDirectory) return Object.keys(AGENTS)
  return Object.keys(AGENTS).filter((name) => fs.existsSync(path.join(os.homedir(), AGENTS[name].home)))
}

function existingEntry(target) {
  try {
    return fs.lstatSync(target)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

// Null for a dangling symlink, which has no real path.
function realPathOrNull(target) {
  try {
    return fs.realpathSync(target)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

function copyDigest(directory, root = directory) {
  const hash = createHash('sha256')
  for (const name of fs.readdirSync(directory).sort()) {
    if (directory === root && name === CHECKSUM_FILE) continue
    const file = path.join(directory, name)
    const entry = fs.lstatSync(file)
    if (!entry.isDirectory() && !entry.isFile()) throw new InstallConflict(`unexpected link or special file at ${file}`)
    const digest = entry.isDirectory()
      ? copyDigest(file, root)
      : createHash('sha256').update(fs.readFileSync(file)).digest('hex')
    hash.update(JSON.stringify([name, entry.isDirectory(), digest]))
  }
  return hash.digest('hex')
}

function managedVersion(target) {
  const versionFile = path.join(target, VERSION_FILE)
  const checksumFile = path.join(target, CHECKSUM_FILE)
  const marker = existingEntry(checksumFile)
  if (!existingEntry(versionFile)?.isFile() || (marker && !marker.isFile())) {
    throw new InstallConflict('unrecognized installation')
  }
  const version = fs.readFileSync(versionFile, 'utf8').trim()
  if (!marker && version !== '1.0.0' && version !== '1.0.1') {
    throw new InstallConflict('missing installation checksum')
  }
  const digest = copyDigest(target)
  const intact = marker ? fs.readFileSync(checksumFile, 'utf8').trim() === digest : LEGACY_DIGESTS.has(digest)
  if (!intact) throw new InstallConflict('modified or unrecognized copy')
  return version
}

function createCopy(target) {
  for (const name of SKILL_FILES) {
    fs.cpSync(path.join(SKILL_ROOT, name), path.join(target, name), { recursive: true })
  }
  fs.writeFileSync(path.join(target, VERSION_FILE), `${SKILL_VERSION}\n`)
  fs.writeFileSync(path.join(target, CHECKSUM_FILE), `${copyDigest(target)}\n`)
}

function installInto(target, entry, link) {
  const parent = path.dirname(target)
  fs.mkdirSync(parent, { recursive: true })
  const staging = fs.mkdtempSync(path.join(parent, `.${SKILL_NAME}-`))
  const next = path.join(staging, 'next')
  const previous = path.join(staging, 'previous')
  try {
    if (link) fs.symlinkSync(SKILL_ROOT, next, 'dir')
    else createCopy(next)
    if (entry) fs.renameSync(target, previous)
    try {
      fs.renameSync(next, target)
    } catch (error) {
      if (entry) fs.renameSync(previous, target)
      throw error
    }
    if (entry) fs.rmSync(previous, { recursive: true })
  } finally {
    // Keep the backup if restoring the old installation also failed.
    if (!existingEntry(previous)) fs.rmSync(staging, { recursive: true })
  }
}

function changeInstallation(target, options) {
  const entry = existingEntry(target)
  let previousVersion
  if (entry) {
    const pointsHere = realPathOrNull(target) === fs.realpathSync(SKILL_ROOT)
    if (entry.isSymbolicLink()) {
      if (pointsHere && !options.uninstall) return 'already linked to this checkout'
      if (!pointsHere && !options.force) throw new InstallConflict('different or broken symlink (use --force to change the link)')
    } else {
      if (pointsHere && !options.uninstall) return 'already this checkout'
      if (pointsHere || !entry.isDirectory()) throw new InstallConflict('protected checkout or file')
      previousVersion = managedVersion(target)
    }
  }
  if (options.uninstall) {
    if (!entry) return 'not installed'
    if (options.dryRun) return 'would remove'
    if (entry.isSymbolicLink()) fs.unlinkSync(target)
    else fs.rmSync(target, { recursive: true })
    return 'removed'
  }
  if (options.dryRun) {
    if (options.link) return 'would link'
    return entry ? `would replace ${previousVersion ?? 'symlink'} with ${SKILL_VERSION}` : `would install ${SKILL_VERSION}`
  }
  installInto(target, entry, options.link)
  if (options.link) return 'linked'
  if (!previousVersion) return `installed ${SKILL_VERSION}`
  if (previousVersion === SKILL_VERSION) return `reinstalled ${SKILL_VERSION}`
  return `updated ${previousVersion} to ${SKILL_VERSION}`
}

function main() {
  const options = parseArguments(process.argv.slice(2))
  if (options.help) {
    console.log(USAGE)
    return
  }
  if (options.version) {
    console.log(SKILL_VERSION)
    return
  }
  const agentNames = selectAgents(options)
  if (agentNames.length === 0) {
    throw new UsageError('No supported agent found in your home folder. Name one, for example: install claude')
  }
  const scope = options.projectDirectory ? 'project' : 'user'
  const base = options.projectDirectory ?? os.homedir()
  const labelsByTarget = new Map()
  for (const name of agentNames) {
    const target = path.join(base, AGENTS[name][scope], SKILL_NAME)
    labelsByTarget.set(target, [...(labelsByTarget.get(target) ?? []), AGENTS[name].label])
  }
  for (const [target, labels] of labelsByTarget) {
    try {
      const outcome = changeInstallation(target, options)
      console.log(`${labels.join(' + ')}: ${outcome} (${target})`)
    } catch (error) {
      if (!(error instanceof InstallConflict)) throw error
      console.error(`${labels.join(' + ')}: left ${target} untouched (${error.message}). Move it aside before retrying.`)
      process.exitCode = 1
    }
  }
  if (!process.exitCode && !options.uninstall && !options.dryRun) console.log('Restart the agent or start a new session to load the skill.')
}

try {
  main()
} catch (error) {
  if (!(error instanceof UsageError)) throw error
  console.error(`${error.message}\n\n${USAGE}`)
  process.exitCode = 2
}
