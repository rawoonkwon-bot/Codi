export const defaults = {
  size: 144,
  roam: true,
  frequency: 2,
  thoughts: true,
  integration: false,
  port: 0,
  celebrate: true,
  top: true,
  login: false,
  sound: false,
}
export type Settings = typeof defaults
export type Point = { x: number; y: number }
export type Layout = Point & { below: boolean; menuX: number; menuHeight: number }
export type Phase =
  'approval' | 'input' | 'working' | 'failed' | 'completed' | 'idle' | 'history' | 'interrupted'
export type Job = { id: string; title: string; phase: Phase }
export type Feed = {
  mode: 'off' | 'connecting' | 'offline' | 'local' | 'shared'
  jobs: Job[]
  detail: string
}
export type State = { prefs: Settings; layout: Layout; feed: Feed; manualCli: boolean }
export type Event =
  | { type: 'state'; state: State }
  | { type: 'cursor'; x: number; y: number }
  | { type: 'drag'; velocity: number }
  | { type: 'drop' | 'success' | 'edge' }
  | { type: 'notice'; text: string }
export type Action =
  | {
      type:
        | 'ready'
        | 'grab'
        | 'release'
        | 'settings'
        | 'quit'
        | 'reset'
        | 'reconnect'
        | 'chooseCli'
        | 'autoCli'
        | 'close'
    }
  | { type: 'hit'; on: boolean }
  | { type: 'step'; dx: number }
  | { type: 'save'; patch: Partial<Settings> }
  | { type: 'codex'; id?: string }
export interface Bridge {
  send(action: Action): void
  listen(fn: (event: Event) => void): () => void
}
