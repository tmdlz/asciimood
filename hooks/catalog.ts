// Every animation the app can play, and how each turns into a grid of
// coloured cells of any size. All of them are Asciimood's own.
import { ANIMS } from './anims.ts'
import type { Anim } from './anims.ts'
import type { AgentState } from '../types'

export type Entry = {
  id: string
  name: string
  /** One line saying what you see. */
  note: string
  /** Two hues (0-360) the picture is shaded between. */
  hues: [number, number]
  /** The drawing in ANIMS, where it differs from `id`. */
  anim?: string
  /** Seconds per loop. */
  dur: number
  /** One 0xRRGGBB ink for every character, in place of the hues. */
  ink?: number
  /** The 0xRRGGBB ground the picture was drawn on (the website's); the terminal keeps its own. */
  ground?: number
  /** Won from a chest on asciimood.com: this person's card. */
  won?: true
  /** Drawn on asciimood.com ahead of time and its frames fetched: the cards won, and free ones added since this release. */
  remote?: true
}

export const CATALOG: Entry[] = [
  { id: 'sleeping-cat', anim: 'cat', name: 'Sleeping cat', note: 'a cat asleep on a cushion, Zs drifting up', hues: [40, 85], dur: 6 },
  { id: 'orbits', name: 'Orbits', note: 'planets on their ellipses, a moon round the biggest', hues: [260, 300], dur: 12 },
  { id: 'char-rain', anim: 'rain', name: 'Character rain', note: 'streams of glyphs falling at three speeds', hues: [145, 120], dur: 6 },
  { id: 'helix', name: 'DNA helix', note: 'two strands turning, base pairs between them', hues: [170, 140], dur: 6 },
  { id: 'checker-tunnel', anim: 'tunnel', name: 'Tunnel', note: 'flying down a checkered tube', hues: [320, 260], dur: 6 },
  { id: 'fire', name: 'Fire', note: 'flames licking up from a hot bed', hues: [15, 45], dur: 3 },
  { id: 'ink-plasma', anim: 'plasma', name: 'Plasma', note: 'soft waves of ink folding into each other', hues: [25, 340], dur: 10 },
  { id: 'moire', name: 'Moiré', note: 'two sets of rings drifting through each other', hues: [280, 230], dur: 12 },
  { id: 'torus', name: 'Spinning torus', note: 'a lit doughnut turning on two axes', hues: [200, 160], dur: 6 },
  { id: 'waves', name: 'Waves', note: 'three layers of sea and a little boat', hues: [230, 190], dur: 8 },
  { id: 'lava', name: 'Lava lamp', note: 'wax blobs rising and sinking', hues: [15, 350], dur: 10 },
  { id: 'wire-cube', anim: 'cube', name: 'Cube', note: 'a wireframe cube tumbling', hues: [60, 100], dur: 8 },
  { id: 'gull', name: 'Gull', note: 'a gull head-on, gliding, then three wingbeats', hues: [195, 225], dur: 6 },
  { id: 'horse', name: 'Horse', note: "Muybridge's 1878 gallop, in ASCII", hues: [25, 45], dur: 1.6 },
  { id: 'white-cat', anim: 'dotcat', name: 'White cat', note: 'a white cat in dots, blinking', hues: [0, 0], ink: 0xf3f0e9, dur: 4 },
  { id: 'bolt', name: 'Bolt', note: 'a thick, leaning lightning bolt making one full turn on its axis', hues: [0, 0], ink: 0xeeece6, ground: 0x0b0b0e, dur: 6 },
  { id: 'cup-of-tea', anim: 'cup', name: 'Cup of tea', note: 'a steaming mug of tea in dense letters, rings spreading on the tea', hues: [0, 0], ink: 0xece8df, ground: 0x0b0b0e, dur: 6 },
  { id: 'vortex', name: 'Vortex', note: 'a whirlpool from above, bright crescents sliding round its rings', hues: [0, 0], ink: 0xc4c4c8, ground: 0x060607, dur: 8 },
  { id: 'yellow-blobs', anim: 'blobs', name: 'Yellow blobs', note: 'yellow lava-lamp blobs on black, merging and splitting, ringed by dotted contours', hues: [0, 0], ink: 0xf4d31f, ground: 0x0a0a08, dur: 8 },
  { id: 'chompers', name: 'Chompers', note: 'glowing fanged mouths in the dark, each snapping shut on its own beat', hues: [0, 0], ink: 0x47ff7a, ground: 0x070a1c, dur: 4 },
  { id: 'digit-globe', anim: 'globe', name: 'Digit globe', note: 'a globe of digits turning, a crease of packed numbers rolling across it', hues: [200, 165], dur: 14 },
  { id: 'radiation', name: 'Radiation', note: 'a radiation sign turning slowly while light pulses ripple out from its hub', hues: [0, 0], ink: 0xf2c21b, ground: 0x0b0b0e, dur: 6 },
  { id: 'binary-mask', anim: 'mask', name: 'Binary mask', note: 'a Guy Fawkes mask written in falling 0s and 1s, holding, then washed away by the rain', hues: [0, 0], ink: 0xeeece6, ground: 0x0b0b0e, dur: 9 },
  { id: 'money-rain', anim: 'moneyRain', name: 'Money rain', note: 'dollar bills raining down in three layers, some rocking or flipping, a heap growing below', hues: [48, 132], dur: 6 },
  { id: 'keep-going', anim: 'keepGoing', name: 'Keep going', note: 'KEEP GOING in bold block letters with a gleam, over a progress bar stuck at 99%', hues: [16, 36], dur: 8 },
  { id: 'never-rest', anim: 'neverRest', name: 'Never rest', note: 'NEVER REST in heavy block letters, each word shaking as it is yelled, sweat flying, sleep(8h) -> [ DENIED ] blinking below', hues: [355, 25], dur: 4 },
  { id: 'hero', name: 'ASCIIMOOD', note: 'the name, filled with plasma', hues: [30, 350], dur: 8 },
]

export const BY_ID = new Map(CATALOG.map(entry => [entry.id, entry]))

/**
 * The free animations: one for each thing Claude does. Every other one is won from chests on
 * asciimood.com, one card per animation. Two are drawn in this plugin; the others are fetched
 * from asciimood.com, which sends them to every device.
 */
export const FREE_IDS: ReadonlySet<string> = new Set(['bolt', 'scanner', 'char-rain', 'robot', 'robot-error', 'loading-success', 'robot-waiting'])
/** The cards this device's account has won (asciimood.com sends them once the device is linked). */
let owned: ReadonlySet<string> = new Set()
export const ownedIds = (): ReadonlySet<string> => owned
/**
 * Whether this device may play `entry`: one of the seven, a card won, or a fetched one, which is
 * in the catalogue only when asciimood.com sent it (a free one, or a card of this account).
 */
export const isPlayable = (entry: Entry): boolean => FREE_IDS.has(entry.id) || owned.has(entry.id) || entry.remote === true

/**
 * The animations fetched from asciimood.com: their drawings are not in this plugin.
 * asciimood.com renders each loop ahead of time in a few sizes and sends the frames, so here such
 * an animation is its catalogue entry plus the frames fetched for it.
 */
export const FETCHED: Entry[] = []
// The sizes the frames come in (tools/pro/build.mjs): the biggest that fits is played, centred.
const PRO_COLS = [48, 64, 80, 96, 112, 128, 144, 160, 184, 208, 240]
const PRO_ROWS = [16, 20, 24, 28, 32, 40, 48, 56, 64]
const fitting = (sizes: number[], n: number): number => sizes.filter(s => s <= n).pop() ?? sizes[0] ?? n
export const proSize = (W: number, H: number): string => `${fitting(PRO_COLS, W)}x${fitting(PRO_ROWS, H)}`
/** Frames fetched from asciimood.com, by `<id>@<size>`: each frame's lines. */
export const proFrames = new Map<string, string[][]>()
/** Their colours, one per cell, when the animation is drawn in colour (a `#amc1` loop). */
export const proColors = new Map<string, { fg: Uint32Array; bgs: Uint32Array }[]>()
const NONE = 0x01000000

/**
 * Keeps a loop asciimood.com sent for `key` (`<id>@<W>x<H>`): plain text frames split by \f, or a
 * coloured loop (`#amc1`: a palette, then each frame's lines and its fg and bg colour runs, see
 * tools/pro/colorframes.mjs in the site's repo).
 */
export function takeFrames(key: string, text: string): void {
  const [W = 0, H = 0] = (key.split('@')[1] ?? '').split('x').map(Number)
  proColors.delete(key)
  if (!text.startsWith('#amc1\n')) {
    proFrames.set(key, text.split('\f').map(frame => frame.split('\n')))
    return
  }
  const nl = text.indexOf('\n', 6)
  const palette = text.slice(6, nl).split(',').map(h => (h === '-' ? NONE : parseInt(h, 16)))
  const unrun = (line: string): Uint32Array => {
    const out = new Uint32Array(W * H).fill(NONE)
    let k = 0
    for (const tok of line.split(' ')) {
      const star = tok.indexOf('*')
      const c = palette[parseInt(star < 0 ? tok : tok.slice(0, star), 36)] ?? NONE
      for (let m = star < 0 ? 1 : parseInt(tok.slice(star + 1), 36); m > 0 && k < out.length; m--) out[k++] = c
    }
    return out
  }
  const frames = text.slice(nl + 1).split('\f').map(f => f.split('\n'))
  proFrames.set(key, frames.map(lines => lines.slice(0, H)))
  proColors.set(key, frames.map(lines => ({ fg: unrun(lines[H] ?? ''), bgs: unrun(lines[H + 1] ?? '') })))
}
/** Forgets a loop (the cache keeps the last few). */
export function dropFrames(key: string): void {
  proFrames.delete(key)
  proColors.delete(key)
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const ID = /^[a-z0-9-]{1,40}$/
/**
 * Takes what asciimood.com sent: the free animations added since this release, which every
 * device gets, and this account's cards ({ owned: ids, catalog: the fetched ones' entries }).
 * Each call replaces the last: a card taken back (a refund) stops playing.
 */
export function setRemote(free: unknown, cards: unknown): void {
  for (const entry of FETCHED.splice(0)) BY_ID.delete(entry.id)
  const c = (typeof cards === 'object' && cards !== null ? cards : {}) as { owned?: unknown; catalog?: unknown }
  owned = new Set(Array.isArray(c.owned) ? c.owned.filter((id): id is string => typeof id === 'string' && ID.test(id)) : [])
  take(free, false)
  take(c.catalog, true)
}
function take(raw: unknown, isWon: boolean): void {
  if (!Array.isArray(raw)) return
  for (const r of raw as Record<string, unknown>[]) {
    const { id, name, note, dur, hues, ink, ground } = r ?? {}
    if (typeof id !== 'string' || !ID.test(id) || BY_ID.has(id)) continue
    if (isWon && !owned.has(id)) continue
    if (typeof name !== 'string' || typeof note !== 'string' || !isNum(dur) || dur <= 0) continue
    const pair = Array.isArray(hues) && isNum(hues[0]) && isNum(hues[1]) ? ([hues[0], hues[1]] as [number, number]) : ([0, 0] as [number, number])
    const entry: Entry = { id, name: name.slice(0, 40), note: note.slice(0, 200), hues: pair, dur, remote: true, ...(isWon ? { won: true as const } : {}) }
    if (isNum(ink)) entry.ink = ink
    if (isNum(ground)) entry.ground = ground
    FETCHED.push(entry)
    BY_ID.set(id, entry)
  }
}

/** The animation each state plays until the person picks another on asciimood.com. */
export const DEFAULTS: Record<AgentState, string> = {
  idle: 'robot-waiting',
  think: 'bolt',
  read: 'scanner',
  write: 'char-rain',
  run: 'robot',
  error: 'robot-error',
  done: 'loading-success',
}
/** The free drawing built into the plugin that stands in while a state's own animation is not here yet (first seconds, offline). */
export const FALLBACK: Record<AgentState, string> = {
  idle: 'bolt',
  think: 'bolt',
  read: 'char-rain',
  write: 'char-rain',
  run: 'char-rain',
  error: 'bolt',
  done: 'bolt',
}

/**
 * A frame: one character and one 0xRRGGBB colour per cell, row by row, and a ground
 * colour behind them when the picture has its own; `bgs`, a ground per cell, wins over it.
 */
export type Frame = { chars: string[]; fg: Uint32Array; bg?: number; bgs?: Uint32Array }

const hsl = (h: number, s: number, l: number): number => {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const c = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))
  return (c(0) << 16) | (c(8) << 8) | c(4)
}
const DEFAULT_COLOR = 0x01000000
/** A white or grey ink, which the terminal's own text colour stands in for. */
const isNeutral = (c: number): boolean => {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255
  return Math.max(r, g, b) - Math.min(r, g, b) <= 0x18
}
/**
 * The picture on the terminal's own ground, no box around it. A white or grey ink takes the
 * terminal's text colour, so the drawing turns dark on a light terminal; coloured inks stay.
 */
const shaded = (chars: string[], entry: Entry, W: number, H: number): Frame => {
  const fg = new Uint32Array(W * H)
  // The website shades between the two colours themselves (a canvas gradient), not along the hue
  // wheel: 15 -> 350 stays warm instead of crossing green and blue (Lava lamp, Never rest, Plasma).
  const a = hsl(entry.hues[0], 0.75, 0.68), b = hsl(entry.hues[1], 0.75, 0.68)
  const mix = (k: number, shift: number): number => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k)
  const ink = entry.ink !== undefined && isNeutral(entry.ink) ? DEFAULT_COLOR : entry.ink
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = (x / W) * 0.6 + (y / H) * 0.4
      fg[y * W + x] = ink ?? ((mix(k, 16) << 16) | (mix(k, 8) << 8) | mix(k, 0))
    }
  }
  return { chars, fg }
}

/** The picture `entry` shows `t` seconds in, sized W x H. */
export const render = (entry: Entry, t: number, W: number, H: number): Frame => {
  const p = (t / entry.dur) % 1
  if (entry.remote === true) {
    const size = proSize(W, H)
    const key = `${entry.id}@${size}`
    const loop = proFrames.get(key) ?? []
    const at = Math.floor(p * loop.length)
    const lines = loop[at] ?? []
    const [bw = W, bh = H] = size.split('x').map(Number)
    const top = Math.floor((H - bh) / 2), pad = Math.max(0, Math.floor((W - bw) / 2)), left = ' '.repeat(pad)
    const chars = Array.from({ length: H }, (_, y) => (left + (lines[y - top] ?? '')).padEnd(W).slice(0, W))
    const colors = proColors.get(key)?.[at]
    if (colors === undefined) return shaded(chars, entry, W, H)
    // its own colours, cell by cell, centred like the characters (no swap for the terminal's text colour)
    const fg = new Uint32Array(W * H).fill(NONE), bgs = new Uint32Array(W * H).fill(NONE)
    for (let y = 0; y < bh; y++) {
      const ty = y + top
      if (ty < 0 || ty >= H) continue
      for (let x = 0; x < bw && x + pad < W; x++) {
        fg[ty * W + x + pad] = colors.fg[y * bw + x] ?? NONE
        bgs[ty * W + x + pad] = colors.bgs[y * bw + x] ?? NONE
      }
    }
    return { chars, fg, bgs }
  }
  const anim: Anim | undefined = ANIMS[entry.anim ?? entry.id]
  // a drawing in colour gives its own cells (characters and a colour each), used as they are
  const cells = (anim as unknown as { cells?: (p: number, W: number, H: number) => { chars: string[]; fg: ArrayLike<number>; bgs?: ArrayLike<number> } } | undefined)?.cells
  if (typeof cells === 'function') {
    const c = cells(p, W, H)
    return { chars: Array.from({ length: H }, (_, y) => (c.chars[y] ?? '').padEnd(W).slice(0, W)), fg: Uint32Array.from({ length: W * H }, (_, i) => c.fg[i] ?? NONE), bgs: Uint32Array.from({ length: W * H }, (_, i) => c.bgs?.[i] ?? NONE) }
  }
  if (anim === undefined) return shaded(Array.from({ length: H }, () => ' '.repeat(W)), entry, W, H)
  return shaded(anim(p, W, H).split('\n').map(l => l.padEnd(W).slice(0, W)), entry, W, H)
}

const hash = (i: number): number => {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Part way (k from 0 to 1) from one frame to the next, cell by cell. */
export const dissolve = (from: Frame, to: Frame, k: number, W: number): Frame => {
  const fg = new Uint32Array(to.fg.length)
  const bgs = new Uint32Array(to.fg.length)
  const chars = to.chars.map((line, y) => {
    let row = ''
    for (let x = 0; x < line.length; x++) {
      const i = y * W + x
      const r = hash(i)
      const old = r >= k + 0.08
      row += r < k ? line[x] : !old ? '░' : (from.chars[y]?.[x] ?? ' ')
      const f = old ? from : to
      fg[i] = f.fg[i] ?? DEFAULT_COLOR
      bgs[i] = f.bgs?.[i] ?? f.bg ?? DEFAULT_COLOR
    }
    return row
  })
  return { chars, fg, bgs }
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const base64 = (bytes: Uint8Array): string => {
  let out = ''
  const at = (i: number): number => bytes[i] ?? 0
  const ch = (n: number): string => B64.charAt(n)
  let i = 0
  for (; i + 2 < bytes.length; i += 3) {
    const n = (at(i) << 16) | (at(i + 1) << 8) | at(i + 2)
    out += ch(n >>> 18) + ch((n >>> 12) & 63) + ch((n >>> 6) & 63) + ch(n & 63)
  }
  if (i < bytes.length) {
    const n = (at(i) << 16) | (at(i + 1) << 8)
    out += ch(n >>> 18) + ch((n >>> 12) & 63) + (i + 1 < bytes.length ? ch((n >>> 6) & 63) : '=') + '='
  }
  return out
}

/** A frame as a Raster's `cells`: [codePoint, foreground, background] per cell. */
export const toCells = (frame: Frame, W: number, H: number): string => {
  const words = new Uint32Array(W * H * 3)
  for (let y = 0; y < H; y++) {
    const line = frame.chars[y] ?? ''
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const code = line.charCodeAt(x)
      words[i * 3] = code >= 0x20 && code < 0xd800 ? code : 0x20
      words[i * 3 + 1] = frame.fg[i] ?? DEFAULT_COLOR
      words[i * 3 + 2] = frame.bgs?.[i] ?? frame.bg ?? DEFAULT_COLOR
    }
  }
  return base64(new Uint8Array(words.buffer))
}
