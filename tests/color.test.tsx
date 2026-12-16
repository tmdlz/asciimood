// Animations in colour: a loop asciimood.com sends with a colour per cell (#amc1) plays in its own
// colours, through the Raster; a plain loop is shaded as before.
import { expect, mock, test } from 'claude-code/testing'
import { render, setRemote, takeFrames, toCells } from '../hooks/catalog.ts'
import { FLAG_96x28 } from './fixtures/flag.ts'

const DEVICE = '0b7c1a52-4d3e-4f7a-9c11-2a6b8e0d5f43'
const NONE = 0x01000000
const FLAG = { id: 'test-flag-halfblock', name: 'Test flag', note: 'a French flag in half-block pixels', dur: 2, hues: [0, 0], color: true }
const words = (b64: string): Uint32Array => {
  const bin = atob(b64), bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Uint32Array(bytes.buffer)
}
const kinds = (w: Uint32Array) => {
  let blue = 0, white = 0, red = 0, halves = 0
  for (let i = 0; i < w.length; i += 3) {
    if (w[i] === 0x2580 || w[i] === 0x2584) halves++
    for (const c of [w[i + 1]!, w[i + 2]!]) {
      if (c === NONE) continue
      const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255
      if (b > 120 && r < 40) blue++
      else if (r > 225 && g > 225 && b > 225) white++
      else if (r > 180 && g < 110 && b < 100) red++
    }
  }
  return { blue, white, red, halves }
}

test('a coloured loop from asciimood.com plays in its own colours, through the Raster', async ($, on) => {
  mock.store(on, { device: DEVICE, key: 'ab'.repeat(32) })
  const clock = mock.clock(on)
  mock.env(on, {})
  on('process.run', async () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('ui.toast', async () => ({ value: undefined }))
  const asked: string[] = []
  on('http.fetch', async (_, e) => {
    asked.push(e.url)
    if (e.url.includes('/api/pro/frames/')) return { value: { status: 200, ok: true, headers: {}, text: FLAG_96x28 } }
    if (e.url.endsWith('/api/device/state')) return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify({ linked: true, chests: 0, owned: ['test-flag-halfblock'], catalog: [FLAG], tokens: { bank: 0, per: 100000, today: 0, cap: 3 } }) } }
    return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify({ setup: { mode: 'one', one: 'test-flag-halfblock', perState: {}, isHidingTools: true } }) } }
  })
  await $.command.run({ command: 'asciimood', args: 'setup' })
  await clock.advance(3_500)
  const ui = await $.ui.mount({ plugin: 'asciimood', surface: 'terminal', component: 'Spinner', requestId: 'main', props: { word: 'Doodling', message: null, suffix: '…', mode: 'tool-use' }, viewport: { columns: 100, rows: 40 } })
  expect(await ui.find({ type: 'Text', text: /Test flag/ })).toBeDefined()
  await clock.advance(200)
  expect(asked).toContain(`https://asciimood.com/api/pro/frames/test-flag-halfblock/96x28?d=${DEVICE}&c=1`)
  await clock.advance(200)
  const ui2 = await $.ui.mount({ plugin: 'asciimood', surface: 'terminal', component: 'Spinner', requestId: 'main2', props: { word: 'Doodling', message: null, suffix: '…', mode: 'tool-use' }, viewport: { columns: 100, rows: 40 } })
  const art = await ui2.find({ type: 'Raster', key: 'art' })
  const W = art?.props?.columns as number, H = art?.props?.rows as number
  const k = kinds(words(String(art?.props?.cells)))
  expect(k.halves).toBeGreaterThan(W * H * 0.1)
  expect(k.blue).toBeGreaterThan(100)
  expect(k.white).toBeGreaterThan(100) // a true white reaches the Raster: no swap for the terminal's text colour
  expect(k.red).toBeGreaterThan(100)
})

test('a coloured loop is centred in a bigger pane, the rest left to the terminal', () => {
  setRemote([FLAG], undefined)
  takeFrames('test-flag-halfblock@96x28', FLAG_96x28)
  const f = render({ ...FLAG, remote: true, hues: [0, 0] } as never, 0, 100, 30)
  // 96x28 in 100x30: 2 columns and 1 row of margin all round
  expect(f.fg[0]).toBe(NONE)
  expect(f.bgs?.[0]).toBe(NONE)
  expect(f.chars[0]).toBe(' '.repeat(100))
  const k = kinds(words(toCells(f, 100, 30)))
  expect(k.blue > 0 && k.white > 0 && k.red > 0).toBe(true)
})

test('a plain loop of the same animation (an older build) is still shaded in one ink', () => {
  setRemote([{ ...FLAG, ink: 0xffffff }], undefined)
  takeFrames('test-flag-halfblock@96x28', [0, 1].map(() => Array.from({ length: 28 }, () => 'X'.repeat(96)).join('\n')).join('\f'))
  const f = render({ ...FLAG, remote: true, ink: 0xffffff, hues: [0, 0] } as never, 0, 96, 28)
  expect(f.bgs).toBeUndefined()
  expect(f.fg[0]).toBe(NONE) // a white ink: the terminal's own text colour, as before
})
