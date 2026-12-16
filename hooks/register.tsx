import { atom, read, update } from 'claude-code'
import type { BoxProps, ElementConstructor, EngineInterface, LinkProps, RasterProps, Register, RenderChildren, TextProps, Timer } from 'claude-code'

import { BY_ID, CATALOG, DEFAULTS, FALLBACK, FETCHED, dissolve, dropFrames, isPlayable, proFrames, proSize, render, setRemote, takeFrames, toCells } from './catalog.ts'
import type { Entry, Frame } from './catalog.ts'
import type { AgentState, AsciimoodAgent, AsciimoodPlaylist, AsciimoodPrefs, AsciimoodView } from '../types'

const PANE = 'asciimood'
const FPS = 15
const FADE_MS = 450
const DONE_TO_IDLE_MS = 45_000
// The stage (filming) asks for as much room as the layout spares.
const PANE_ROWS = 200
const SITE_URL = 'https://asciimood.com'
// The setup is chosen on the website and read back from it: every few seconds
// for a while after `/asciimood` opens the page, else now and then.
const FAST_POLL_MS = 3_000
const FAST_POLL_FOR_MS = 10 * 60_000
const SLOW_POLL_MS = 10 * 60_000

const INITIAL_PREFS: AsciimoodPrefs = { mode: 'auto', one: DEFAULTS.idle, perState: {}, isHidingTools: true }
const agent = atom({ plugin: 'asciimood', key: 'agent' } as const, { state: 'idle', detail: '' } as AsciimoodAgent)
const prefs = atom({ plugin: 'asciimood', key: 'prefs' } as const, INITIAL_PREFS)
const view = atom({ plugin: 'asciimood', key: 'view' } as const, {} as AsciimoodView)

const LABELS: Record<AgentState, string> = {
  idle: 'waiting for you',
  think: 'thinking…',
  read: 'reading files',
  write: 'writing code',
  run: 'running a command',
  error: 'hit an error',
  done: 'done',
}
const STATE_COLORS: Record<AgentState, string> = {
  idle: '#8a8578',
  think: '#c4b5fd',
  read: '#93c5fd',
  write: '#86efac',
  run: '#fcd34d',
  error: '#f87171',
  done: '#fdba74',
}
const STATES = Object.keys(LABELS) as AgentState[]
const READS = new Set(['Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch', 'ToolSearch'])
const WRITES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const THINKS = new Set(['Agent', 'Task', 'TodoWrite'])
// Tools whose row is a question for the person: never folded away.
const ASKS = new Set(['AskUserQuestion', 'ExitPlanMode'])

export const stateForTool = (tool: string): AgentState =>
  READS.has(tool) ? 'read' : WRITES.has(tool) ? 'write' : THINKS.has(tool) ? 'think' : 'run'

export const detailFor = (tool: string, input: unknown): string => {
  const i = (input ?? {}) as Record<string, unknown>
  const path = i.file_path ?? i.notebook_path ?? i.path
  if (typeof path === 'string') return `${tool} ${path.split('/').pop()}`
  if (typeof i.command === 'string') return `${tool} ${(i.command.split('\n')[0] ?? '').slice(0, 40)}`
  if (typeof i.pattern === 'string') return `${tool} "${i.pattern.slice(0, 30)}"`
  if (typeof i.description === 'string') return `${tool} ${i.description.slice(0, 40)}`
  return tool
}

const elapsed = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

type Els = { Box: ElementConstructor<BoxProps>; Text: ElementConstructor<TextProps>; Link: ElementConstructor<LinkProps> }

/**
 * The picture in a rounded frame with `asciimood` set into its top edge, as on
 * the website; the frame turns red while Claude is stuck on an error.
 */
function framed({ Box, Text }: Els, picture: RenderChildren, W: number, state: AgentState) {
  return (
    <Box key="frame" borderStyle="round" borderColor={state === 'error' ? '#f87171' : '#4a4652'} flexDirection="column">
      {picture}
      <Box position="absolute" top={-1} left={Math.max(1, W - 10)}>
        <Text color="#f0a24a">{' asciimood '}</Text>
      </Box>
    </Box>
  )
}

/** The line under the picture: what Claude is doing, for how long, and what plays. */
function statusLine({ Box, Text }: Els, state: AgentState, detail: string, hint: string) {
  return (
    <Box key="status">
      <Text color={STATE_COLORS[state]}>● </Text>
      <Text bold>{LABELS[state]}</Text>
      <Text dimColor>{detail === '' ? '' : `  ${detail}`}</Text>
      <Text dimColor>{`  ·  ${elapsed(Date.now() - turnStartedAt)}  ·  ${current().name}${hint === '' ? '' : `  ·  ${lockedName() === undefined ? hint : `${lockedName()} ${say('locked')}`}`}`}</Text>
    </Box>
  )
}

/**
 * The chests, in one quiet line under the status: how many wait to be opened (a link that opens
 * asciimood.com already logged in), and the tokens counted toward the next free chest.
 */
function chestLine({ Box, Text, Link }: Els) {
  const t = chests.tokens
  const bank = Math.min(t.per, t.bank + pendingTokens)
  const progress = t.today >= t.cap && bank >= t.per
    ? say('capped', { cap: t.cap })
    : `${'▰'.repeat(Math.floor((bank / t.per) * 10))}${'▱'.repeat(10 - Math.floor((bank / t.per) * 10))} ${say('tokens', { n: kilo(bank), per: kilo(t.per) })}`
  if (!chests.linked) {
    return (
      <Box key="chests">
        <Text dimColor>{`🎁 ${say('link')}  ·  ${progress}`}</Text>
      </Box>
    )
  }
  return (
    <Box key="chests">
      {chests.chests > 0 ? <Text color="#f0a24a">{`🎁 ${say(chests.chests === 1 ? 'one' : 'many', { n: chests.chests })} → `}</Text> : <Text dimColor>🎁 </Text>}
      {chests.chests > 0 ? <Link key="open" href={chests.openUrl ?? `${SITE_URL}/pack/`} label="asciimood.com/pack" /> : <Text dimColor>{say('none')}</Text>}
      <Text dimColor>{`  ·  ${progress}`}</Text>
    </Box>
  )
}
const kilo = (n: number): string => (n >= 1000 ? `${Math.floor(n / 1000)}k` : String(n))

/** The few words the plugin says about chests, in English or (a French terminal) in French. */
const WORDS = {
  en: {
    one: 'one chest to open', many: '{n} chests to open', none: 'no chest to open',
    tokens: '{n}/{per} tokens to the next chest', capped: '{cap}/{cap} token chests today',
    link: 'Win animations from chests: /asciimood link', locked: 'is in chests: /asciimood chests',
  },
  fr: {
    one: 'un coffre à ouvrir', many: '{n} coffres à ouvrir', none: 'aucun coffre à ouvrir',
    tokens: '{n}/{per} tokens avant le prochain coffre', capped: "{cap}/{cap} coffres de tokens aujourd'hui",
    link: 'Gagnez des animations dans des coffres : /asciimood link', locked: 'est dans les coffres : /asciimood chests',
  },
}
let lang: 'en' | 'fr' = 'en'
const say = (k: keyof typeof WORDS.en, v: Record<string, string | number> = {}): string =>
  WORDS[lang][k].replace(/\{(\w+)\}/g, (_, x: string) => String(v[x] ?? ''))

/** What asciimood.com said of this device's account: chests waiting, tokens, the login link. */
type Chests = { linked: boolean; chests: number; openUrl?: string; tokens: { bank: number; per: number; today: number; cap: number } }
const NO_CHESTS: Chests = { linked: false, chests: 0, tokens: { bank: 0, per: 100_000, today: 0, cap: 3 } }
let chests: Chests = NO_CHESTS
/** Tokens counted in this session and not yet reported (kept in the store till they are). */
let pendingTokens = 0
const TOKEN_REPORT_MS = 60_000
const MAX_PENDING = 2_000_000

/** One place the animation is drawn: the working line, or the stage. */
type Site = { requestId: string; W: number; H: number; isMounted: boolean; shown?: Frame; shownId: string; fade?: { from: Frame; at: number } }

// What the frame clock reads. Drawings read the atoms, so they redraw on a
// change; these mirror them for the timer, which runs outside any hook. A
// hot reload loads the module afresh and session.start fills them again.
let now: AsciimoodAgent = { state: 'idle', detail: '' }
let chosen: AsciimoodPrefs = INITIAL_PREFS
let device = ''
/** A secret this install made for itself: proves to asciimood.com that it is this device. */
let deviceKey = ''
let shuffled: string | undefined
let playhead = 0
let lastTick = Date.now()
let turnStartedAt = Date.now()
let idleTimer: Timer | undefined
let fastPoll: Timer | undefined
let fastPollUntil = 0
// Filming: `/asciimood demo` plays a made-up session, `/asciimood tour` walks the
// library. Both run in the plugin alone (no model, no tokens), leave the person's
// setup untouched, and stop at `/asciimood stop` or when a real turn starts.
let reel: Timer | undefined
let isPaneOpen = false
let touring: string | undefined
// `clean` hides the frame and the status line, so the animation fills the stage.
let isClean = false
const DEMO: [AgentState, string, number][] = [
  ['think', '', 3500], ['read', 'Read Dashboard.tsx', 3500], ['write', 'Edit theme.css', 4000], ['run', 'Bash npm test', 4000],
  ['error', '1 test failed', 3000], ['think', '', 2500], ['write', 'Edit Dashboard.tsx', 3000], ['run', 'Bash npm test', 3000], ['done', '', 5000],
]
const sites = new Map<string, Site>()

/** What the setup asks for in `state`, playable on this device or not. */
const wantedId = (state: AgentState = now.state): string => {
  if (touring !== undefined) return touring
  if (chosen.mode === 'one') return chosen.one
  if (chosen.mode === 'shuffle' && shuffled !== undefined) return shuffled
  const pick = chosen.perState[state] ?? DEFAULTS[state]
  return pick.startsWith('pl:') ? fromPlaylist(pick.slice(3), state) : pick
}
const playable = (id: string): Entry | undefined => {
  const entry = BY_ID.get(id)
  return entry !== undefined && isPlayable(entry) ? entry : undefined
}
/** The built-in free drawing that always plays: the last resort for a state. */
const fallback = (state: AgentState = now.state): Entry => BY_ID.get(FALLBACK[state]) ?? wrapAt(CATALOG, 0)
/** What plays: the choice if this device may play it, else the state's free animation. */
const currentId = (): string => (playable(wantedId()) ?? playable(DEFAULTS[now.state]) ?? fallback()).id
/** The name of an animation the setup asks for that this device has not won. */
const lockedName = (): string | undefined => {
  const entry = BY_ID.get(wantedId())
  return entry !== undefined && !isPlayable(entry) ? entry.name : undefined
}
/** The item `i` places along `list`, wrapping round both ends. */
const wrapAt = <T,>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length] as T
const current = (): Entry => BY_ID.get(currentId()) ?? fallback()

// Frames asked of asciimood.com, by `<id>@<size>`: when, and how many times without success.
// A failed ask is tried again soon, then less and less often; a refusal (a card not won) waits the longest.
const asked = new Map<string, { at: number; tries: number; isPending: boolean }>()
const RETRY_MS = [2_000, 5_000, 15_000, 60_000]
const PRO_KEEP = 32

/** Whether a fetched animation's frames for `size` are here; if not, asks for them. */
function hasFrames($: EngineInterface, entry: Entry, size: string): boolean {
  const key = `${entry.id}@${size}`
  if (proFrames.has(key)) return true
  const was = asked.get(key)
  if (was !== undefined && (was.isPending || Date.now() - was.at < (RETRY_MS[Math.min(was.tries, RETRY_MS.length) - 1] ?? 0))) return false
  const ask = { at: Date.now(), tries: (was?.tries ?? 0) + 1, isPending: true }
  asked.set(key, ask)
  // c=1: a coloured loop where the animation has one (older plugins don't ask, and get plain text)
  void $.http.fetch(`${SITE_URL}/api/pro/frames/${entry.id}/${size}?d=${device}&c=1`).then(got => {
    ask.isPending = false
    ask.at = Date.now()
    if (!got.ok) {
      if (got.status === 403 || got.status === 404) ask.tries = RETRY_MS.length // not for this device, or not built: no hurry
      return
    }
    asked.delete(key)
    const oldest = proFrames.keys().next()
    if (proFrames.size >= PRO_KEEP && oldest.done !== true) dropFrames(oldest.value)
    takeFrames(key, got.text)
  }).catch(() => {
    ask.isPending = false
    ask.at = Date.now()
  })
  return false
}

// The sizes the animation was last drawn at, kept between sessions: frames are fetched for them
// as the session starts, before the first turn needs them.
const sizes: string[] = []
/**
 * Fetches ahead the frames of every state's animation (the choice and the free default), at each size
 * in use, so a change of state plays at once instead of waiting for its first frame to be asked.
 */
function prefetch($: EngineInterface) {
  const want = new Set<string>()
  for (const state of STATES) {
    want.add(touring === undefined ? wantedId(state) : touring)
    want.add(DEFAULTS[state])
  }
  for (const id of want) {
    const entry = playable(id)
    if (entry?.remote !== true) continue
    for (const size of sizes) hasFrames($, entry, size)
  }
}
function noteSize($: EngineInterface, size: string) {
  if (sizes[0] === size) return
  const at = sizes.indexOf(size)
  if (at >= 0) sizes.splice(at, 1)
  sizes.unshift(size)
  sizes.splice(3)
  void $.store.set('sizes', [...sizes])
  prefetch($)
}

const frameFor = ($: EngineInterface, site: Site): Frame => {
  const size = proSize(site.W, site.H)
  noteSize($, size)
  // A fetched animation plays once its frames for this size are here: till then the state's free
  // animation if that one is here, else the drawing built into the plugin.
  let entry = current()
  if (entry.remote === true && !hasFrames($, entry, size)) {
    const usual = playable(DEFAULTS[now.state])
    entry = usual !== undefined && (usual.remote !== true || hasFrames($, usual, size)) ? usual : fallback()
  }
  const frame = render(entry, playhead, site.W, site.H)
  if (site.shown !== undefined && entry.id !== site.shownId) site.fade = { from: site.shown, at: Date.now() }
  site.shownId = entry.id
  let out = frame
  if (site.fade !== undefined) {
    const k = (Date.now() - site.fade.at) / FADE_MS
    if (k >= 1) site.fade = undefined
    else out = dissolve(site.fade.from, frame, k, site.W)
  }
  site.shown = out
  return out
}

/** The site for a drawing of `requestId` at W x H, started afresh on a resize. */
const siteFor = (requestId: string, W: number, H: number): Site => {
  const had = sites.get(requestId)
  if (had !== undefined && had.W === W && had.H === H) {
    had.isMounted = true
    return had
  }
  const site: Site = { requestId, W, H, isMounted: true, shownId: '' }
  sites.set(requestId, site)
  return site
}

let lastSecond = 0
async function tick($: EngineInterface) {
  const at = Date.now()
  // The status line shows the turn's elapsed time: redraw it once a second.
  const second = Math.floor(at / 1000)
  if (second !== lastSecond && now.state !== 'idle' && now.state !== 'done') $.ui.invalidate('ui.render')
  if (second !== lastSecond) prefetch($) // cheap: only what is missing and due is asked
  lastSecond = second
  playhead += (at - lastTick) / 1000
  lastTick = at
  for (const site of sites.values()) {
    if (!site.isMounted) continue
    const { W, H } = site
    const blitted = await $.ui.blit({ requestId: site.requestId, key: 'art', columns: W, rows: H, cells: toCells(frameFor($, site), W, H) })
    if (blitted.deny !== undefined) sites.delete(site.requestId)
  }
}

/**
 * Playlists: where each state is in the playlist it plays (`task` rotation moves on each time Claude enters the
 * state; a timed one follows the clock, so it is the same in every window).
 */
const rotation = new Map<string, { list: string; at: number }>()
const slotHash = (n: number): number => {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
/** What a playlist plays now in `state`: one of its items this device may play, else the state's default. */
export function fromPlaylist(id: string, state: AgentState, list: AsciimoodPlaylist | undefined = chosen.playlists?.[id], at = Date.now()): string {
  const items = (list?.items ?? []).filter(item => playable(item) !== undefined)
  if (list === undefined || items.length === 0) return DEFAULTS[state]
  if (list.every !== 'task') {
    const slot = Math.floor(at / (Math.max(1, list.every) * 60_000))
    return items[(list.order === 'random' ? slotHash(slot + id.length * 7919) : slot) % items.length] as string
  }
  const r = rotation.get(state)
  return items[(r?.list === id ? r.at : 0) % items.length] as string
}
/** Claude enters `state`: a playlist that turns at each task moves on. */
function turnPlaylist(state: AgentState) {
  const pick = chosen.perState[state]
  if (pick === undefined || !pick.startsWith('pl:')) return
  const id = pick.slice(3), list = chosen.playlists?.[id]
  if (list === undefined || list.every !== 'task') return
  const n = list.items.filter(item => playable(item) !== undefined).length
  const r = rotation.get(state)
  if (r === undefined || r.list !== id) { rotation.set(state, { list: id, at: list.order === 'random' ? Math.floor(Math.random() * Math.max(1, n)) : 0 }); return }
  if (n < 2) return
  let next = r.at + 1
  if (list.order === 'random') do next = Math.floor(Math.random() * n); while (next === r.at % n)
  rotation.set(state, { list: id, at: next })
}

async function setAgent($: EngineInterface, state: AgentState, detail = '') {
  if (state !== now.state) turnPlaylist(state)
  if (state !== now.state && chosen.mode === 'shuffle') {
    const others = [...CATALOG, ...FETCHED].filter(entry => isPlayable(entry) && entry.id !== currentId())
    shuffled = wrapAt(others, Math.floor(Math.random() * others.length)).id
  }
  now = { state, detail }
  await update($, agent, () => now)
  idleTimer?.cancel()
  idleTimer = undefined
  if (state === 'done') {
    idleTimer = $.clock.after(DONE_TO_IDLE_MS, () => {
      if (now.state === 'done') void setAgent($, 'idle')
    })
  }
}

function stopReel() {
  reel?.cancel()
  reel = undefined
  touring = undefined
  isClean = false
}
function playDemo($: EngineInterface, i = 0) {
  const [state, detail, ms] = wrapAt(DEMO, i)
  void setAgent($, state, detail)
  reel = $.clock.after(ms, () => playDemo($, i + 1))
}
function playTour($: EngineInterface, list: Entry[], ms: number, i = 0) {
  touring = wrapAt(list, i).id
  void setAgent($, now.state, wrapAt(list, i).name)
  reel = $.clock.after(ms, () => playTour($, list, ms, i + 1))
}

/**
 * A setup as asciimood.com stores it, made safe: only known modes, states and
 * animations get through, and anything else keeps its default.
 */
export function cleanSetup(raw: unknown): AsciimoodPrefs | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  const mode = r.mode === 'one' || r.mode === 'shuffle' ? r.mode : 'auto'
  const perState: Record<string, string> = {}
  const per = (typeof r.perState === 'object' && r.perState !== null ? r.perState : {}) as Record<string, unknown>
  // playlists: their items are kept as named (a card may arrive after the setup); what plays is checked then
  const playlists: Record<string, AsciimoodPlaylist> = {}
  const lists = (typeof r.playlists === 'object' && r.playlists !== null ? r.playlists : {}) as Record<string, unknown>
  for (const [id, raw] of Object.entries(lists).slice(0, 50)) {
    if (!/^[0-9a-f]{1,32}$/.test(id) || typeof raw !== 'object' || raw === null) continue
    const l = raw as Record<string, unknown>
    const items = Array.isArray(l.items) ? l.items.filter((x): x is string => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x)).slice(0, 100) : []
    const every = typeof l.every === 'number' && Number.isFinite(l.every) && l.every >= 1 ? Math.min(240, l.every) : 'task' as const
    playlists[id] = { name: typeof l.name === 'string' ? l.name.slice(0, 40) : '', items, every, order: l.order === 'random' ? 'random' : 'seq' }
  }
  for (const state of STATES) {
    const id = per[state]
    if (typeof id === 'string' && (BY_ID.has(id) || (id.startsWith('pl:') && playlists[id.slice(3)] !== undefined))) perState[state] = id
  }
  const one = typeof r.one === 'string' && BY_ID.has(r.one) ? r.one : INITIAL_PREFS.one
  return { mode, one, perState, isHidingTools: r.isHidingTools !== false, ...(Object.keys(playlists).length > 0 ? { playlists } : {}) }
}

/** This install's anonymous id, made once: the website keeps the setup under it. And its secret. */
async function ensureDevice($: EngineInterface): Promise<string> {
  if (device !== '' && deviceKey !== '') return device
  const saved = (await $.store.get('device')) as unknown
  device = typeof saved === 'string' && /^[0-9a-f-]{36}$/.test(saved) ? saved : crypto.randomUUID()
  if (device !== saved) await $.store.set('device', device)
  const key = (await $.store.get('key')) as unknown
  deviceKey = typeof key === 'string' && /^[0-9a-f]{64}$/.test(key) ? key : [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('')
  if (deviceKey !== key) await $.store.set('key', deviceKey)
  return device
}
const deviceHeaders = (): Record<string, string> => ({ 'x-asciimood-device': device, 'x-asciimood-key': deviceKey })

const setupUrl = (): string => `${SITE_URL}/setup/#d=${device}`

/** The free catalogue and this account's cards asciimood.com sent, kept for the next session (and offline). */
async function takeRemote($: EngineInterface, free: unknown, cards: unknown) {
  const was = JSON.stringify([(await $.store.get('free')) ?? null, (await $.store.get('cards')) ?? null])
  if (JSON.stringify([free ?? null, cards ?? null]) === was) return
  setRemote(free, cards)
  await $.store.set('free', free ?? null)
  await $.store.set('cards', cards ?? null)
  prefetch($)
  $.ui.invalidate('ui.render') // what may play has changed (a card won, or taken back): redraw the line
}

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
/** What asciimood.com says of this device's account, made safe. */
function cleanChests(raw: unknown): Chests | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  const t = (typeof r.tokens === 'object' && r.tokens !== null ? r.tokens : {}) as Record<string, unknown>
  const tokens = {
    bank: isNumber(t.bank) ? Math.max(0, t.bank) : 0,
    per: isNumber(t.per) && t.per > 0 ? t.per : NO_CHESTS.tokens.per,
    today: isNumber(t.today) ? t.today : 0,
    cap: isNumber(t.cap) ? t.cap : NO_CHESTS.tokens.cap,
  }
  const openUrl = typeof r.openUrl === 'string' && r.openUrl.startsWith(`${SITE_URL}/`) ? r.openUrl : undefined
  return { linked: r.linked === true, chests: isNumber(r.chests) ? Math.max(0, Math.floor(r.chests)) : 0, tokens, ...(openUrl === undefined ? {} : { openUrl }) }
}
async function setChests($: EngineInterface, next: Chests) {
  if (JSON.stringify(next) === JSON.stringify(chests)) return
  chests = next
  await $.store.set('chests', chests)
  $.ui.invalidate('ui.render')
}

/**
 * This device's cards and chests (asciimood.com/api/device/state): resolves the cards to play
 * ({ owned, catalog }), or undefined when asciimood.com could not be asked (offline: keep the last).
 */
async function pullCards($: EngineInterface): Promise<unknown> {
  try {
    const got = await $.http.fetch(`${SITE_URL}/api/device/state`, { headers: deviceHeaders() })
    if (!got.ok) return undefined
    const body = JSON.parse(got.text) as { linked?: boolean; owned?: unknown; catalog?: unknown }
    const next = cleanChests(body)
    if (next !== undefined) await setChests($, next)
    return body.linked === true ? { owned: body.owned ?? [], catalog: body.catalog ?? [] } : { owned: [], catalog: [] }
  } catch {
    return undefined
  }
}

/** Sends asciimood.com the tokens counted since the last report; they become free chests there. */
async function reportTokens($: EngineInterface) {
  if (pendingTokens <= 0) return
  await ensureDevice($)
  const delta = Math.min(pendingTokens, MAX_PENDING)
  try {
    const got = await $.http.fetch(`${SITE_URL}/api/device/tokens`, { method: 'POST', headers: { 'content-type': 'application/json', ...deviceHeaders() }, body: JSON.stringify({ delta }) })
    if (!got.ok) return
    const body = JSON.parse(got.text) as { linked?: boolean; bank?: number; today?: number; per?: number; cap?: number; chests?: number }
    pendingTokens = Math.max(0, pendingTokens - delta)
    await $.store.set('tokensPending', pendingTokens)
    const tokens = { bank: body.bank ?? chests.tokens.bank, per: body.per ?? chests.tokens.per, today: body.today ?? chests.tokens.today, cap: body.cap ?? chests.tokens.cap }
    await setChests($, { ...chests, linked: body.linked === true, tokens, chests: body.chests ?? chests.chests })
  } catch {
    // offline: the tokens wait in the store for the next report
  }
}

/** Starts linking this Claude Code to an account: the page that confirms it, and its code. */
async function link($: EngineInterface): Promise<string> {
  await ensureDevice($)
  try {
    const got = await $.http.fetch(`${SITE_URL}/api/link/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device, key: deviceKey }) })
    const body = JSON.parse(got.text) as { code?: string; url?: string }
    if (!got.ok || typeof body.url !== 'string' || !body.url.startsWith(`${SITE_URL}/`)) return 'Asciimood: could not start the link. Try again in a minute.'
    const isOpen = await openInBrowser($, body.url)
    pollFast($)
    return `Asciimood: ${isOpen ? 'in the page that just opened' : 'open this page'}, log in and confirm the code ${body.code ?? ''}. Your cards then play here.\n${body.url}`
  } catch {
    return 'Asciimood: could not reach asciimood.com. Try again in a minute.'
  }
}

/** Reads this device's setup from asciimood.com; resolves whether it changed. */
async function pull($: EngineInterface): Promise<boolean> {
  await ensureDevice($)
  let next: AsciimoodPrefs | undefined
  try {
    const got = await $.http.fetch(`${SITE_URL}/api/setup/${device}`)
    const body = JSON.parse(got.text) as { setup?: unknown; free?: { catalog?: unknown } }
    const cards = await pullCards($)
    await takeRemote($, body.free?.catalog, cards === undefined ? await $.store.get('cards') : cards)
    if (!got.ok) return false
    next = cleanSetup(body.setup)
  } catch {
    return false // offline: keep what we have
  }
  if (next === undefined || JSON.stringify(next) === JSON.stringify(chosen)) return false
  chosen = next
  shuffled = undefined
  await update($, prefs, () => chosen)
  await $.store.set('prefs', chosen)
  prefetch($) // the new picks, before the next change of state needs them
  return true
}

function pollFast($: EngineInterface) {
  fastPollUntil = Date.now() + FAST_POLL_FOR_MS
  if (fastPoll !== undefined) return
  fastPoll = $.clock.every(FAST_POLL_MS, () => {
    if (Date.now() > fastPollUntil) {
      fastPoll?.cancel()
      fastPoll = undefined
      return
    }
    void pull($).then(changed => {
      if (changed) $.ui.toast(`Asciimood: your setup from asciimood.com is on (${describe()}).`)
    })
  })
}

const describe = (): string =>
  chosen.mode === 'one' ? `${BY_ID.get(chosen.one)?.name ?? 'your pick'} for everything`
  : chosen.mode === 'shuffle' ? 'shuffle'
  : `${BY_ID.get(chosen.perState.think ?? DEFAULTS.think)?.name ?? 'your picks'} while thinking…`

/** Opens the setup page in the person's browser; resolves whether it could. */
async function openInBrowser($: EngineInterface, url: string): Promise<boolean> {
  const isWindows = (await $.env.get('OS')) === 'Windows_NT'
  const tries: string[][] = isWindows ? [['cmd', '/c', 'start', '', url]] : [['open', url], ['xdg-open', url]]
  for (const argv of tries) {
    try {
      if ((await $.process.run(argv, { timeoutMs: 5_000 })).exitCode === 0) return true
    } catch {
      // not on this system: try the next
    }
  }
  return false
}

async function closeStage($: EngineInterface) {
  await update($, view, () => ({ isOpen: false }))
  if (isPaneOpen) await $.ui.close({ id: PANE })
  isPaneOpen = false
}

/** The stage while filming: the framed animation and its line, or (clean) the animation alone, filling the room. */
async function stage($: EngineInterface, els: Els & { Raster: ElementConstructor<RasterProps> }, requestId: string, columns: number, rows: number) {
  const { state, detail } = await read($, agent)
  const { Box, Raster } = els
  const art = (W: number, H: number) => {
    const site = siteFor(requestId, W, H)
    return <Raster key="art" columns={W} rows={H} cells={toCells(site.shown ?? frameFor($, site), W, H)} />
  }
  if (isClean) {
    const W = Math.max(20, Math.min(512, columns))
    const H = Math.max(6, Math.min(254, rows))
    return <Box key="clean">{art(W, H)}</Box>
  }
  const W = Math.max(20, Math.min(512, columns - 2))
  const H = Math.max(6, Math.min(254, rows - 3))
  return (
    <Box flexDirection="column">
      {framed(els, art(W, H), W, state)}
      {statusLine(els, state, detail, '/asciimood stop to end')}
    </Box>
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    setRemote(await $.store.get('free'), await $.store.get('cards')) // before the setup, which may play them
    chests = cleanChests(await $.store.get('chests')) ?? NO_CHESTS
    const pending = (await $.store.get('tokensPending')) as unknown
    pendingTokens = typeof pending === 'number' && Number.isFinite(pending) ? Math.min(MAX_PENDING, Math.max(0, pending)) : 0
    lang = /^fr/i.test(((await $.env.get('LANG')) ?? '') as string) ? 'fr' : 'en'
    const saved = (await $.store.get('prefs')) as unknown
    chosen = cleanSetup(saved) ?? (await read($, prefs))
    await update($, prefs, () => chosen)
    now = await read($, agent)
    await ensureDevice($)
    const lastSizes = (await $.store.get('sizes')) as unknown
    if (Array.isArray(lastSizes)) sizes.splice(0, sizes.length, ...lastSizes.filter((v): v is string => typeof v === 'string' && /^\d{2,3}x\d{2}$/.test(v)).slice(0, 3))
    prefetch($)
    await $.command.register({
      name: 'asciimood',
      description: 'Open your Asciimood chests on asciimood.com (or: setup to choose your animations, link to join your account, logout to leave it; demo, tour, stop to film)',
      argumentHint: '[setup|link|logout|demo|tour [seconds] [clean]|stop]',
    })
    $.clock.every(TOKEN_REPORT_MS, () => void reportTokens($))
    $.clock.every(Math.round(1000 / FPS), () => void tick($))
    $.clock.every(SLOW_POLL_MS, () => void pull($))
    void pull($)

    return next(e)
  })

  on('command.run', { command: 'asciimood' }, async ($, e) => {
    // an old Pro key, as the Pro email said to type it: Pro is no longer sold
    if (/\bASCIIMOOD[-_][0-9A-Za-z-]{8,}/i.test(e.args) || /^\s*activate\s+\S{8,}/i.test(e.args)) {
      return { text: 'Asciimood Pro is no longer sold: every animation beyond the free seven is won from chests now. /asciimood link joins your account, /asciimood chests opens them.' }
    }
    const [verb = '', ...rest] = e.args.trim().toLowerCase().split(/\s+/)
    if (verb === 'link') return { text: await link($) }
    // 16/12 (Tom: « je veux que ça arrive directement sur les coffres »): /asciimood alone opens the chests; the studio
    // where the animations are chosen is /asciimood setup
    if (verb === '' || verb === 'chests' || verb === 'coffres') {
      await ensureDevice($)
      await pull($)
      const url = chests.openUrl ?? `${SITE_URL}/pack/`
      const isOpen = await openInBrowser($, url)
      return { text: `${isOpen ? 'Asciimood: your chests are in the page that just opened.' : 'Asciimood: open your chests here:'}\n${chests.linked ? url : `${SITE_URL}/pack/  (then /asciimood link to play your cards here)`}` }
    }
    // 16/12 (Tom: « que le plugin permette de se déconnecter du compte »): this Claude Code leaves the account. The
    // server needs the site's login to unlink, so the plugin forgets its own id and secret instead: the old id stays
    // linked to an install that no longer exists, and this one starts over as new. The cards stay on the account.
    if (verb === 'logout' || verb === 'unlink') {
      device = ''
      deviceKey = ''
      await $.store.set('device', null)
      await $.store.set('key', null)
      await takeRemote($, await $.store.get('free'), null)
      await setChests($, NO_CHESTS)
      pendingTokens = 0
      await $.store.set('tokensPending', 0)
      chosen = INITIAL_PREFS
      shuffled = undefined
      await update($, prefs, () => chosen)
      await $.store.set('prefs', chosen)
      await ensureDevice($)
      return { text: 'Asciimood: logged out. This Claude Code is no longer joined to your account and plays the free animations again. Your cards stay on your account: /asciimood link brings them back.' }
    }
    if (verb === 'stop') {
      stopReel()
      await setAgent($, 'idle')
      await closeStage($)
      return { text: 'Asciimood: filming stopped.' }
    }
    if (verb === 'demo' || verb === 'tour') {
      stopReel()
      if (verb === 'demo') playDemo($)
      else {
        const seconds = Number(rest.find(word => /^\d+(\.\d+)?$/.test(word)) ?? 4)
        isClean = rest.includes('clean')
        playTour($, [...CATALOG, ...FETCHED].filter(isPlayable), Math.max(1, seconds) * 1000)
      }
      if (e.presentation?.isFullscreen !== true) {
        await update($, view, () => ({ isOpen: true }))
        return { text: 'Asciimood is filming above the prompt: /asciimood stop to end.' }
      }
      const opened = await $.ui.open({ id: PANE, title: 'Asciimood', rows: PANE_ROWS, columns: Math.max(80, (e.presentation?.columns ?? 120) - 4) })
      isPaneOpen = true
      return { text: opened.isPlaced ? 'Asciimood is filming: /asciimood stop to end.' : 'Asciimood is waiting for a wider terminal.' }
    }
    if (verb !== 'setup' && verb !== 'studio') return { text: `Asciimood is set up on the website now: /asciimood setup opens it (${setupUrl()}). /asciimood alone opens your chests.` }

    await ensureDevice($)
    const isOpen = await openInBrowser($, setupUrl())
    pollFast($)
    return {
      text: isOpen
        ? `Asciimood: choose your animations in the page that just opened. They play here as soon as you save.\n${setupUrl()}`
        : `Asciimood: open this page to choose your animations. They play here as soon as you save.\n${setupUrl()}`,
    }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      if (reel !== undefined) {
        stopReel()
        await closeStage($)
      }
      turnStartedAt = Date.now()
      await setAgent($, 'think')
    }

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const tool = String(e.tool)
    const isMain = (e as { agentId?: string }).agentId === undefined
    if (isMain) await setAgent($, stateForTool(tool), detailFor(tool, (e as { input?: unknown }).input))
    const ran = await next(e)
    if (isMain && ran.isError === true) await setAgent($, 'error', `${tool} failed`)

    return ran
  }).catch(($, e, next) => next(e)) // never stand in the way of a tool call

  on('turn.complete', async ($, e, next) => {
    // Tokens toward free chests: what each turn's requests cost (input, output and cache writes; not
    // the cache reads, which would count the same context again and again). Reported once a minute.
    const u = (e as { usage?: { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number } }).usage
    const used = (u?.input_tokens ?? 0) + (u?.output_tokens ?? 0) + (u?.cache_creation_input_tokens ?? 0)
    if (Number.isFinite(used) && used > 0) {
      pendingTokens = Math.min(MAX_PENDING, pendingTokens + used)
      await $.store.set('tokensPending', pendingTokens)
    }
    if ((e as { agentId?: string }).agentId === undefined) {
      if (e.reason === 'error') await setAgent($, 'error', 'the turn failed')
      else if (e.isAborted) await setAgent($, 'idle')
      else await setAgent($, 'done', elapsed(e.durationMs))
    }

    return next(e)
  })

  // While a turn runs: the animation in place of the working line, across the
  // window's width and all its height but the prompt, the footer and our line.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    await read($, prefs)
    const { state, detail } = await read($, agent)
    if (e.surface !== 'terminal') return next(e)
    const els = $.ui.resolve(e)
    const { Box, Raster } = els
    const columns = e.viewport?.columns ?? 80
    const rows = e.viewport?.rows ?? 24
    const W = Math.max(20, Math.min(512, columns - 4))
    const H = Math.max(8, Math.min(254, rows - 11))
    const site = siteFor(e.requestId, W, H)

    return (
      <Box flexDirection="column">
        {framed(els, <Raster key="art" columns={W} rows={H} cells={toCells(site.shown ?? frameFor($, site), W, H)} />, W, state)}
        {statusLine(els, state, detail, '/asciimood setup to change')}
        {chestLine(els)}
      </Box>
    )
  })

  // The code and output Claude produces fold into one quiet line, unless the
  // call failed or asks the person something: those always show in full.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const p = await read($, prefs)
    if (!p.isHidingTools || e.props.isErrored || ASKS.has(e.props.tool)) return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>{`  ${e.props.isRunning ? '◌' : '·'} ${detailFor(e.props.tool, e.props.input)}`}</Text>
  })

  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    const p = await read($, prefs)
    if (!p.isHidingTools || e.props.isErrored || ASKS.has(e.props.tool)) return next(e)
    const { Box } = $.ui.resolve(e)

    return <Box />
  })

  // On the main screen the stage is the band above the prompt, which may take
  // the terminal's whole height; in the fullscreen layout it is a docked pane.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const v = await read($, view)
    if (v.isOpen !== true || e.props.hasSurvey || e.surface !== 'terminal') return next(e)
    return stage($, $.ui.resolve(e), 'stage', e.props.bodyColumns, e.props.maxRows - 1)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    if (e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text>Asciimood plays in the terminal.</Text>
    }
    return stage($, $.ui.resolve(e), PANE, e.props.bodyColumns, e.props.scroll.bodyRows)
  })
}
