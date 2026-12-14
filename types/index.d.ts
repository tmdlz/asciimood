export type AgentState = 'idle' | 'think' | 'read' | 'write' | 'run' | 'error' | 'done'

/** What Claude is doing now, as the animation shows it. */
export type AsciimoodAgent = { state: AgentState; detail: string }

/**
 * Which animation plays, as chosen on asciimood.com: `auto` picks one per state
 * (`perState`), `one` plays `one` whatever the state, `shuffle` draws a new one
 * at each change of state. While a turn runs the animation takes the place of
 * the working line.
 */
export type AsciimoodPrefs = {
  mode: 'auto' | 'one' | 'shuffle'
  one: string
  /** An animation id, or "pl:<playlist id>" to rotate through a playlist. */
  perState: Record<string, string>
  /** Fold each tool call into one quiet line while Asciimood plays. */
  isHidingTools: boolean
  /** The account's playlists (asciimood.com/pack/), by id. */
  playlists?: Record<string, AsciimoodPlaylist>
}

/**
 * Animations played in turn in a state: the next one each time Claude enters it (`every: 'task'`) or every
 * N minutes, in order or at random.
 */
export type AsciimoodPlaylist = { name: string; items: string[]; every: 'task' | number; order: 'seq' | 'random' }

/** Whether the stage (the animation alone, for filming) shows above the prompt. */
export type AsciimoodView = { isOpen?: boolean }

declare module 'claude-code' {
  interface PluginState {
    asciimood: { agent: AsciimoodAgent; prefs: AsciimoodPrefs; view: AsciimoodView }
  }
}
