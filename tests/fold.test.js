import { afterEach, beforeEach, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { runInNewContext } from 'node:vm'

const root = dirname(import.meta.dir)
let project

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'fold-audit-'))
})

afterEach(() => rmSync(project, { recursive: true }))

function audit(files, expectedStatus = 0) {
  for (const [name, contents] of Object.entries(files)) {
    const path = join(project, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, contents)
  }
  const result = spawnSync('uv', [
    'run', '--no-project', '--python', '3.12', join(root, 'scripts/audit_fold.py'),
    project, '--json', '--fail-on', 'medium'
  ], { encoding: 'utf8' })
  if (result.error) throw result.error
  expect(result.stderr).toBe('')
  expect(result.status).toBe(expectedStatus)
  return JSON.parse(result.stdout)
}

test('scans ArkTS and WeChat code and keeps line numbers', () => {
  const report = audit({
    'Player.ets': [
      '// region.creaseRects[0]',
      'const hinge = region?.creaseRects?.[0]',
      'const width = display.getDefaultDisplaySync().width',
      'const single = region.creaseRects[0] // fold-audit:ignore'
    ].join('\n'),
    'notes/app.json': '{"pages":["edit"],"window":{"resizable":true}}',
    'notes/app.wxss': '',
    'notes/edit.ts': 'const { screenWidth: width } = wx.getWindowInfo()\nwx.offFoldStateChange()',
    'notes/list.js': 'const h = wx.getSystemInfoSync().screenHeight\nwx.offWindowResize()'
  }, 1)
  expect(report.findings.map(f => [f.rule, f.line])).toEqual([
    ['arkui-first-crease', 2], ['arkui-display-size', 3], ['wechat-resizable', 1],
    ['wechat-screen-size', 1], ['wechat-remove-all-listeners', 2],
    ['wechat-screen-size', 1], ['wechat-remove-all-listeners', 2]
  ])
}, 30_000)

test('accepts local geometry and scoped callbacks and leaves unrelated apps alone', () => {
  const report = audit({
    'Player.ets': 'const inPane = region.creaseRects.filter(intersectsPane)',
    'notes/app.json': '{"pages":["edit"],"resizable":true}',
    'notes/project.config.json': '{}',
    'notes/edit.js': 'const { windowWidth } = wx.getWindowInfo()\nwx.offFoldStateChange(update)',
    'expo/app.json': '{"expo":{"name":"notes"}}',
    'other/app.json': '{"pages":["edit"]}'
  })
  expect(report.files_scanned).toBe(5)
  expect(report.findings).toEqual([])
}, 30_000)

const guide = readFileSync(join(root, 'references/wechat.md'), 'utf8')
const pageExample = guide.split('```js\n')[1].split('```')[0]

function examplePage(wx) {
  const data = { draft: '演唱会', selectedId: 7 }
  const page = runInNewContext(pageExample, { Page: options => options, wx })
  return { ...page, data, setData: patch => Object.assign(data, patch) }
}

test('WeChat example handles resize and fold independently without duplicate subscriptions', () => {
  let info = { windowWidth: 360, windowHeight: 480, safeArea: { left: 12 } }
  const listeners = []
  const page = examplePage({
    getWindowInfo: () => info,
    onFoldStateChange: callback => listeners.push(callback),
    offFoldStateChange(callback) {
      expect(listeners[0]).toBe(callback)
      listeners.shift()
    }
  })
  page.onShow()
  page.onShow()
  expect(listeners).toHaveLength(1)
  expect(page.data.foldState).toBe('unknown')
  expect(page.data.safeArea.left).toBe(12)
  info = { windowWidth: 820, windowHeight: 640 }
  page.onResize({ size: info })
  expect(page.data.windowWidth).toBe(820)
  expect(page.data.safeArea).toBeNull()
  info.foldState = 'partiallyFolded'
  listeners[0]({ foldState: info.foldState })
  expect(page.data.foldState).toBe('partiallyFolded')
  page.onHide()
  expect(listeners).toHaveLength(0)
  info.windowWidth = 420
  page.onShow()
  expect(page.data).toMatchObject({ windowWidth: 420, draft: '演唱会', selectedId: 7 })
  page.onUnload()
  expect(listeners).toHaveLength(0)
})

test('WeChat example falls back to resize data on older clients', () => {
  const page = examplePage({})
  page.onShow()
  page.onResize({ size: { windowWidth: 360, windowHeight: 480 } })
  expect(page.data).toMatchObject({ windowWidth: 360, foldState: 'unknown', draft: '演唱会' })
  page.onHide()
  page.onUnload()
})
