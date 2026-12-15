import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
  powerMonitor,
} from 'electron'
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import path from 'node:path'
import {
  defaults,
  type Settings,
  type Layout,
  type Point,
  type Action,
  type Event,
  type Feed,
} from '../shared'
import { autostart, openCodex, selectedCli } from './platform'
import { Monitor } from './codex'

const mac = process.platform === 'darwin'
const file = path.join(app.getPath('userData'), 'nest.json')
const prefs = { ...defaults }
// This location can only be changed through a main-process file dialog.
let cliPath = ''
let choosing = false
function reconnect() {
  monitor.configure(prefs.integration, prefs.port, cliPath)
}
function useCli(location: string) {
  cliPath = location
  prefs.port = 0
  reconnect()
  later()
  broadcast()
}
async function chooseCli(win: BrowserWindow) {
  if (choosing) return
  choosing = true
  try {
    const result = await dialog.showOpenDialog(win, {
      title: '신뢰하는 Codex CLI 실행 파일 선택',
      buttonLabel: '선택 후 연결',
      properties: ['openFile', 'showHiddenFiles'],
      filters:
        process.platform === 'win32'
          ? [{ name: 'Codex CLI', extensions: ['exe', 'cmd', 'ps1'] }]
          : undefined,
    })
    if (result.canceled || win.isDestroyed()) return
    const exe = selectedCli(result.filePaths[0])
    if (exe) useCli(exe)
    else
      notice(
        mac
          ? 'codex 실행 파일이나 Codex.app을 선택해 주세요.'
          : 'codex.exe 또는 npm의 codex.cmd를 선택해 주세요.',
      )
  } catch {
    notice('파일을 선택할 수 없어요.')
  } finally {
    choosing = false
  }
}
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(n)))
let pos: Point, layout: Layout
let feed: Feed = { mode: 'off', jobs: [], detail: '' }
let duck: BrowserWindow, panel: BrowserWindow | undefined, tray: Tray
let saveTimer: NodeJS.Timeout, pointerTimer: NodeJS.Timeout
let dragging: { offset: Point; lastX: number } | undefined
let hits = false,
  quitting = false

function apply(data: Partial<Settings>) {
  if (!data || typeof data !== 'object') return
  for (const key of Object.keys(defaults) as (keyof Settings)[]) {
    const val = data[key]
    if (typeof defaults[key] === 'boolean' && typeof val === 'boolean')
      Object.assign(prefs, { [key]: val })
    if (typeof val !== 'number' || !Number.isFinite(val)) continue
    if (key === 'size') prefs.size = clamp(val, 92, 228)
    if (key === 'frequency') prefs.frequency = clamp(val, 1, 3)
    if (key === 'port') prefs.port = val === 0 ? 0 : clamp(val, 1, 65535)
  }
}
function restore() {
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    apply(saved.prefs)
    if (typeof saved.cliPath === 'string' && path.isAbsolute(saved.cliPath)) cliPath = saved.cliPath
    if (Number.isSafeInteger(saved.pos?.x) && Number.isSafeInteger(saved.pos?.y)) pos = saved.pos
  } catch {}
  if (app.isPackaged && (mac || process.platform === 'win32'))
    prefs.login = app.getLoginItemSettings().openAtLogin
}
function save() {
  clearTimeout(saveTimer)
  if (!pos) return
  try {
    writeFileSync(file + '.tmp', JSON.stringify({ prefs, pos, cliPath }), { mode: 0o600 })
    renameSync(file + '.tmp', file)
  } catch {
    notice('설정을 저장하지 못했어요.')
  }
}
function later() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 700)
}
function send(win: BrowserWindow | undefined, event: Event) {
  if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send('buddy', event)
}
function broadcast() {
  const msg: Event = { type: 'state', state: { prefs, layout, feed, manualCli: !!cliPath } }
  send(duck, msg)
  send(panel, msg)
}
function notice(text: string) {
  send(panel ?? duck, { type: 'notice', text })
}
const monitor = new Monitor(
  (next) => {
    feed = next
    broadcast()
  },
  () => {
    if (prefs.celebrate) send(duck, { type: 'success' })
  },
)

// Store the pet's center in desktop DIP coordinates. The transparent host can
// slide independently to reserve room for the popover on either side.
function place(target?: Point) {
  const area = (target ? screen.getDisplayNearestPoint(target) : screen.getPrimaryDisplay()).workArea
  const { x, y, width, height } = area
  const size = prefs.size
  const bounds = { width: Math.min(356, width), height: Math.min(588, height), x: 0, y: 0 }
  const cx = clamp(target?.x ?? x + width - 125, x + size * 0.55, x + width - size * 0.55)
  const cy = clamp(target?.y ?? y + height - size * 0.55, y + size * 0.53, y + height - size * 0.53)
  pos = { x: cx, y: cy }
  const above = cy - y - size * 0.43
  const below = above < Math.min(306, height / 2 - size * 0.43)
  bounds.x = clamp(cx - bounds.width / 2, x, x + width - bounds.width)
  bounds.y = clamp(
    cy - (below ? size * 0.58 : bounds.height - size * 0.58),
    y,
    y + height - bounds.height,
  )
  const localX = cx - bounds.x,
    localY = cy - bounds.y
  const next = {
    x: localX,
    y: localY,
    below,
    menuX: clamp(localX - 153, 8, bounds.width - 314),
    menuHeight: Math.floor((below ? bounds.height - localY : localY) - size * 0.43 - 12),
  }
  const old = duck.getBounds()
  if (
    old.width !== bounds.width ||
    old.height !== bounds.height ||
    old.x !== bounds.x ||
    old.y !== bounds.y
  )
    duck.setBounds(bounds, false)
  if (
    !layout ||
    layout.x !== next.x ||
    layout.y !== next.y ||
    layout.below !== below ||
    layout.menuHeight !== next.menuHeight
  ) {
    layout = next
    broadcast()
  }
  later()
}
function mouse(on: boolean) {
  if (on === hits) return
  hits = on
  if (on) duck.setIgnoreMouseEvents(false)
  else duck.setIgnoreMouseEvents(true, { forward: true })
}
let lastPointer = ''
function track() {
  if (quitting || duck.isDestroyed()) return
  const p = screen.getCursorScreenPoint()
  const box = duck.getBounds()
  const x = p.x - box.x,
    y = p.y - box.y
  const nearby = x >= 0 && y >= 0 && x < box.width && y < box.height
  if (dragging) {
    if (p.x !== dragging.lastX) send(duck, { type: 'drag', velocity: (p.x - dragging.lastX) * 1.55 })
    dragging.lastX = p.x
    const target = { x: p.x - dragging.offset.x, y: p.y - dragging.offset.y }
    if (pos.x !== target.x || pos.y !== target.y) place(target)
  } else {
    const point = nearby ? x + ',' + y : 'out'
    if (point !== lastPointer || nearby) {
      send(duck, { type: 'cursor', x, y })
      lastPointer = point
    }
    if (!nearby) mouse(false)
  }
  pointerTimer = setTimeout(track, dragging ? 16 : nearby ? 48 : 170)
}
function release() {
  if (!dragging) return
  dragging = undefined
  send(duck, { type: 'drop' })
  later()
}
function top() {
  duck.setAlwaysOnTop(prefs.top, prefs.top ? 'floating' : 'normal')
  if (mac)
    duck.setVisibleOnAllWorkspaces(prefs.top, {
      visibleOnFullScreen: prefs.top,
      skipTransformProcessType: true,
    })
}
function configure(patch: Partial<Settings>) {
  const old = { ...prefs }
  apply(patch)
  if (old.login !== prefs.login) {
    try {
      prefs.login = autostart(prefs.login)
    } catch {
      prefs.login = old.login
      notice('설치된 Windows 또는 Mac 앱에서 사용할 수 있어요.')
    }
  }
  if (old.size !== prefs.size) place(pos)
  if (old.top !== prefs.top) {
    top()
    panel?.setAlwaysOnTop(prefs.top)
  }
  if (old.integration !== prefs.integration || old.port !== prefs.port) reconnect()
  later()
  menu()
  broadcast()
}
const webPreferences = {
  autoplayPolicy: 'no-user-gesture-required' as const,
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  backgroundThrottling: true,
  spellcheck: false,
}
function load(win: BrowserWindow, hash: string) {
  win.setMenuBarVisibility(false)
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  void win.loadFile(path.join(__dirname, '../view/index.html'), { hash })
}
function settings() {
  if (panel && !panel.isDestroyed()) {
    panel.show()
    panel.focus()
    return
  }
  const area = screen.getDisplayNearestPoint(pos).workArea
  const width = Math.min(432, area.width),
    height = Math.min(718, area.height)
  const win = (panel = new BrowserWindow({
    width,
    height,
    x: clamp(pos.x - width / 2, area.x, area.x + area.width - width),
    y: clamp(pos.y - height / 2, area.y, area.y + area.height - height),
    frame: false,
    transparent: false,
    resizable: false,
    show: false,
    backgroundColor: '#fffcf5',
    title: 'Codi 설정',
    webPreferences,
    alwaysOnTop: prefs.top,
  }))
  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    panel = undefined
  })
  load(win, 'settings')
}
function reset() {
  release()
  place()
  duck.showInactive()
}
function menu() {
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Codi 설정…', click: settings },
      {
        label: '항상 위에 표시',
        type: 'checkbox',
        checked: prefs.top,
        click: () => configure({ top: !prefs.top }),
      },
      {
        label: '자유롭게 걷기',
        type: 'checkbox',
        checked: prefs.roam,
        click: () => configure({ roam: !prefs.roam }),
      },
      { label: '위치 초기화', click: reset },
      { type: 'separator' },
      { label: 'Codi 종료', click: () => app.quit() },
    ]),
  )
}
function start() {
  restore()
  if (mac) app.dock?.hide()
  duck = new BrowserWindow({
    width: 356,
    height: 588,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    focusable: false,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#00000000',
    fullscreenable: false,
    minimizable: false,
    maximizable: false,
    webPreferences,
  })
  duck.setIgnoreMouseEvents(true, { forward: true })
  top()
  place(pos)
  const icon = nativeImage.createFromPath(path.join(__dirname, '../tray.png'))
  tray = new Tray(icon.resize({ width: mac ? 21 : 24, height: mac ? 21 : 24 }))
  tray.setToolTip('Codi · Your little coding buddy.')
  if (!mac) tray.on('click', settings)
  menu()
  duck.on('closed', () => app.quit())
  duck.webContents.on('render-process-gone', () => {
    if (!quitting) {
      release()
      mouse(false)
      duck.reload()
    }
  })
  duck.once('ready-to-show', () => duck.showInactive())
  const reposition = () => place(pos)
  screen.on('display-added', reposition)
  screen.on('display-removed', reposition)
  screen.on('display-metrics-changed', reposition)
  powerMonitor.on('resume', () => {
    release()
    place(pos)
    reconnect()
  })
  ipcMain.on('codi', (e, a: Action) => {
    const pet = e.sender === duck.webContents
    if (!pet && e.sender !== panel?.webContents) return
    switch (a.type) {
      case 'ready':
        broadcast()
        break
      case 'settings':
        settings()
        break
      case 'close':
        panel?.close()
        break
      case 'reset':
        reset()
        break
      case 'quit':
        app.quit()
        break
      case 'save':
        if (!pet) configure(a.patch)
        break
      case 'hit':
        if (pet && !dragging) mouse(!!a.on)
        break
      case 'grab':
        if (pet) {
          const p = screen.getCursorScreenPoint()
          dragging = { offset: { x: p.x - pos.x, y: p.y - pos.y }, lastX: p.x }
          mouse(true)
          clearTimeout(pointerTimer)
          track()
        }
        break
      case 'release':
        if (pet) release()
        break
      case 'step':
        if (pet && !dragging && prefs.roam && Number.isFinite(a.dx)) {
          const x = pos.x + clamp(a.dx, -18, 18)
          place({ x, y: pos.y })
          if (pos.x !== x) send(duck, { type: 'edge' })
        }
        break
      case 'chooseCli':
        if (!pet && panel) void chooseCli(panel)
        break
      case 'autoCli':
        if (!pet) useCli('')
        break
      case 'reconnect':
        reconnect()
        break
      case 'codex': {
        const id = feed.jobs.find((j) => j.id === a.id)?.id
        void openCodex(id).catch(() =>
          send(duck, { type: 'notice', text: 'Codex 앱 설치와 링크 연결을 확인해 주세요.' }),
        )
        break
      }
    }
  })
  load(duck, 'pet')
  track()
  reconnect()
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (duck) reset()
  })
  app.on('before-quit', () => {
    quitting = true
    clearTimeout(pointerTimer)
    monitor.stop()
    save()
    tray?.destroy()
  })
  void app.whenReady().then(start)
}
