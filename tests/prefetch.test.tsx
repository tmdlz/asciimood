// The frames fetched ahead as a session starts.
import { expect, mock, test } from 'claude-code/testing'

const SPINNER = {
  plugin: 'asciimood',
  surface: 'terminal',
  component: 'Spinner',
  requestId: 'main',
  props: { word: 'Doodling', message: null, suffix: '…', mode: 'tool-use' },
  viewport: { columns: 100, rows: 40 },
} as const

const DEVICE = '0b7c1a52-4d3e-4f7a-9c11-2a6b8e0d5f43'
const FREE7 = [
  { id: 'scanner', name: 'Scanner', note: 'a scanner', dur: 4, hues: [0, 0] },
  { id: 'robot', name: 'Robot', note: 'a robot typing', dur: 4, hues: [0, 0] },
  { id: 'robot-error', name: 'Robot error', note: 'a robot hit by an error', dur: 4, hues: [0, 0] },
  { id: 'robot-waiting', name: 'Robot waiting', note: 'a robot waiting', dur: 4, hues: [0, 0] },
  { id: 'loading-success', name: 'Loading success', note: 'a bar filling', dur: 4, hues: [0, 0] },
]
const loop = (ch: string) => [0, 1].map(() => Array.from({ length: 28 }, () => ch.repeat(96)).join('\n')).join('\f')

test('the free animation of every state is fetched ahead, before its state comes', async ($, on) => {
  mock.store(on, { device: DEVICE, sizes: ['96x28'], free: FREE7 })
  const clock = mock.clock(on)
  mock.env(on, {})
  const asked: string[] = []
  on('http.fetch', async (_, e) => {
    asked.push(e.url)
    if (e.url.includes('/api/pro/frames/')) return { value: { status: 200, ok: true, headers: {}, text: loop('S') } }
    return { value: { status: 404, ok: false, headers: {}, text: JSON.stringify({ free: { catalog: FREE7 } }) } }
  })
  on('command.register', async () => ({ value: undefined }))
  on("session.start", async (_, e) => ({ value: e, cwd: "/tmp" }))
  on("ui.blit", async () => ({ value: {} }))
  await $.session.start({ cwd: '/tmp' }) // the session starts; no turn, no tool call yet
  await clock.advance(1_200)
  for (const id of ['scanner', 'robot', 'robot-error', 'robot-waiting', 'loading-success']) {
    expect(asked).toContain(`https://asciimood.com/api/pro/frames/${id}/96x28?d=${DEVICE}&c=1`)
  }
  // each is asked once: the frames are kept
  await clock.advance(5_000)
  expect(asked.filter(url => url.includes('/frames/scanner/')).length).toBe(1)
})

test('frames that fail to come are asked again within seconds, not a minute later', async ($, on) => {
  mock.store(on, { device: DEVICE, sizes: ['96x28'], free: FREE7 })
  const clock = mock.clock(on)
  mock.env(on, {})
  let isDown = true
  const asked: string[] = []
  on('http.fetch', async (_, e) => {
    if (e.url.includes('/api/pro/frames/')) {
      asked.push(e.url)
      return isDown ? { value: { status: 503, ok: false, headers: {}, text: '' } } : { value: { status: 200, ok: true, headers: {}, text: loop('S') } }
    }
    return { value: { status: 404, ok: false, headers: {}, text: JSON.stringify({ free: { catalog: FREE7 } }) } }
  })
  on('command.register', async () => ({ value: undefined }))
  on("session.start", async (_, e) => ({ value: e, cwd: "/tmp" }))
  on("ui.blit", async () => ({ value: {} }))
  await $.session.start({ cwd: '/tmp' })
  const ui = await $.ui.mount(SPINNER)
  await clock.advance(1_200)
  const first = asked.filter(url => url.includes('/frames/robot-waiting/')).length
  expect(first).toBe(1)
  expect(await ui.find({ type: 'Text', text: /·  Bolt  ·|·  Robot waiting  ·/ })).toBeDefined()
  isDown = false
  await clock.advance(4_000)
  expect(asked.filter(url => url.includes('/frames/robot-waiting/')).length).toBe(2)
})

