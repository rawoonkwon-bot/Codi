import { app, shell } from 'electron'
import { execFile } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const home = app.getPath('home')
const windows = process.platform === 'win32'
const mac = process.platform === 'darwin'
const paths = (process.env.PATH || '').split(path.delimiter).filter((p) => path.isAbsolute(p))
function npmBins(dir: string) {
  const arch = process.arch
  const name = 'codex-' + process.platform + '-' + arch
  const triple =
    (arch === 'arm64' ? 'aarch64' : 'x86_64') + (windows ? '-pc-windows-msvc' : '-apple-darwin')
  const root = windows ? path.join(dir, 'node_modules') : path.join(dir, '../lib/node_modules')
  const sub = path.join('vendor', triple, 'codex', windows ? 'codex.exe' : 'codex')
  return [
    path.join(root, '@openai', 'codex', 'node_modules', '@openai', name, sub),
    path.join(root, '@openai', name, sub),
    path.join(root, '@openai', 'codex', sub),
  ]
}
export function cli() {
  const file = windows ? 'codex.exe' : 'codex'
  const dirs = [...paths, path.join(home, '.local', 'bin'), path.join(home, '.codex', 'bin')]
  if (windows) dirs.push(path.join(app.getPath('appData'), 'npm'))
  if (mac) {
    dirs.push('/opt/homebrew/bin', '/usr/local/bin', '/Applications/Codex.app/Contents/Resources')
    const versions = path.join(home, '.nvm', 'versions', 'node')
    try {
      for (const v of readdirSync(versions).sort().reverse()) dirs.push(path.join(versions, v, 'bin'))
    } catch {}
  }
  const exe = dirs.flatMap((d) => [...npmBins(d), path.join(d, file)]).find((p) => existsSync(p))
  if (!exe) throw new Error('CLI unavailable')
  return { exe, env: { ...process.env, PATH: [path.dirname(exe), ...dirs].join(path.delimiter) } }
}
export async function openCodex(id?: string) {
  const thread = id && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ? id : null
  if (thread) {
    try {
      await shell.openExternal('codex://threads/' + thread)
      return
    } catch {}
  }
  if (mac) await run('/usr/bin/open', ['-b', 'com.openai.codex'])
  else if (windows) await shell.openExternal('codex://')
  else throw new Error('unsupported')
}
export function autostart(enable: boolean) {
  if (!app.isPackaged || (!mac && !windows)) throw new Error('install first')
  app.setLoginItemSettings({ openAtLogin: enable })
  return app.getLoginItemSettings().openAtLogin
}
