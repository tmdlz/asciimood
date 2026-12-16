// Playlists from asciimood.com: a state plays its playlist in turn, each new task or every N minutes,
// in order or at random; only what this device may play; kept for offline.
import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import { cleanSetup, fromPlaylist } from '../hooks/register.tsx'

const DEVICE = '0b7c1a52-4d3e-4f7a-9c11-2a6b8e0d5f43'
const SPINNER = {
  plugin: 'asciimood', surface: 'terminal', component: 'Spinner', requestId: 'main',
  props: { word: 'Doodling', message: null, suffix: '…', mode: 'tool-use' }, viewport: { columns: 100, rows: 40 },
} as const
const host = (on: On, setup: unknown) => {
  mock.store(on, { device: DEVICE, key: 'ab'.repeat(32) })
  const clock = mock.clock(on)
  mock.env(on, {})
  on('process.run', async () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('ui.toast', async () => ({ value: undefined }))
  on('tool.call', async () => ({ result: 'ok', text: 'ok' }))
  on('http.fetch', async (_, e) => {
    if (e.url.endsWith('/api/device/state')) return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify({ linked: true, chests: 0, owned: ['lava'], catalog: [], tokens: { bank: 0, per: 100000, today: 0, cap: 3 } }) } }
    return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify({ setup, account: true }) } }
  })
  return clock
}
const LIST = (extra: Record<string, unknown> = {}) => ({ abc123: { name: 'Mix', items: ['bolt', 'char-rain', 'lava'], every: 'task', order: 'seq', ...extra } })

test('a playlist on a state: the next animation each time Claude enters that state, in order', async ($, on) => {
  const clock = host(on, { mode: 'auto', perState: { write: 'pl:abc123' }, isHidingTools: true, playlists: LIST() })
  await $.command.run({ command: 'asciimood', args: 'setup' })
  await clock.advance(3_500)
  const ui = await $.ui.mount(SPINNER)
  const seen: string[] = []
  for (let i = 0; i < 4; i++) {
    await $.tool.call({ tool: 'Edit', tool_use_id: `e${i}`, input: { file_path: '/x/a.ts', old_string: 'a', new_string: 'b' } }) // Claude enters "writing code"
    for (const n of ['Bolt', 'Character rain', 'Lava lamp']) if (await ui.find({ type: 'Text', text: new RegExp(`·  ${n}  ·`) })) seen.push(n)
    await $.tool.call({ tool: 'Read', tool_use_id: `r${i}`, input: { file_path: '/x/a.ts' } }) // and leaves it
  }
  expect(seen).toEqual(['Bolt', 'Character rain', 'Lava lamp', 'Bolt'])
})

test('a timed playlist follows the clock: the same item for N minutes, then the next', () => {
  const list = { name: 'Mix', items: ['bolt', 'char-rain'], every: 5, order: 'seq' } as const
  const t0 = 1_000 * 5 * 60_000 // the start of a 5-minute slot
  expect(fromPlaylist('abc', 'think', list, t0)).toBe(fromPlaylist('abc', 'think', list, t0 + 4 * 60_000))
  expect(fromPlaylist('abc', 'think', list, t0)).not.toBe(fromPlaylist('abc', 'think', list, t0 + 5 * 60_000))
  const random = { ...list, items: ['bolt', 'char-rain'], order: 'random' } as const
  const picks = new Set(Array.from({ length: 40 }, (_, i) => fromPlaylist('abc', 'think', random, t0 + i * 5 * 60_000)))
  expect(picks.size).toBe(2) // both come up, in no set order
})

test('a playlist plays only what this device may play; with none of it, the state\'s free animation', () => {
  expect(fromPlaylist('abc', 'read', { name: 'x', items: ['dragon', 'skull'], every: 'task', order: 'seq' })).toBe('scanner')
  expect(fromPlaylist('abc', 'read', { name: 'x', items: ['dragon', 'bolt'], every: 'task', order: 'seq' })).toBe('bolt')
  expect(fromPlaylist('nope', 'idle', undefined)).toBe('robot-waiting')
})

test('a random playlist never plays the same one twice in a row', async ($, on) => {
  const clock = host(on, { mode: 'auto', perState: { write: 'pl:abc123' }, isHidingTools: true, playlists: LIST({ order: 'random', items: ['bolt', 'char-rain'] }) })
  await $.command.run({ command: 'asciimood', args: 'setup' })
  await clock.advance(3_500)
  const ui = await $.ui.mount(SPINNER)
  let last = ''
  for (let i = 0; i < 6; i++) {
    await $.tool.call({ tool: 'Edit', tool_use_id: `e${i}`, input: { file_path: '/x/a.ts', old_string: 'a', new_string: 'b' } }) // Claude enters "writing code"
    const now = (await ui.find({ type: 'Text', text: /·  Bolt  ·/ })) ? 'Bolt' : 'Character rain'
    if (i > 0) expect(now).not.toBe(last)
    last = now
    await $.tool.call({ tool: 'Read', tool_use_id: `r${i}`, input: { file_path: '/x/a.ts' } })
  }
})

test('the setup keeps a playlist only if it exists; playlists are cleaned', () => {
  const s = cleanSetup({ mode: 'auto', perState: { think: 'pl:abc123', read: 'pl:gone', write: 'bolt' }, playlists: { abc123: { name: 'Mix', items: ['bolt', 'BAD id', 'lava'], every: 999, order: 'odd' }, 'not-hex!': { items: [] } } })!
  expect(s.perState).toEqual({ think: 'pl:abc123', write: 'bolt' })
  expect(s.playlists).toEqual({ abc123: { name: 'Mix', items: ['bolt', 'lava'], every: 240, order: 'seq' } })
})

test('offline, the last setup with its playlist keeps playing', async ($, on) => {
  mock.store(on, {
    device: DEVICE, key: 'ab'.repeat(32),
    prefs: { mode: 'auto', one: 'bolt', perState: { idle: 'pl:abc123' }, isHidingTools: true, playlists: { abc123: { name: 'Mix', items: ['char-rain'], every: 'task', order: 'seq' } } },
  })
  mock.clock(on)
  mock.env(on, {})
  on('http.fetch', async () => { throw new Error('offline') })
  on('command.register', async () => ({ value: undefined }))
  on('session.start', async (_, e) => ({ value: e, cwd: '/tmp' }))
  on('ui.blit', async () => ({ value: {} }))
  await $.session.start({ cwd: '/tmp' })
  const ui = await $.ui.mount(SPINNER)
  expect(await ui.find({ type: 'Text', text: /·  Character rain  ·/ })).toBeDefined()
})
