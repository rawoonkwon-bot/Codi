import { app, shell } from 'electron'
import { execFile } from 'node:child_process'
import { accessSync, constants, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const home = app.getPath('home')
const windows = process.platform === 'win32'
const mac = process.platform === 'darwin'
const binary = windows ? 'codex.exe' : 'codex'
const paths = (process.env.PATH || '')
  .split(path.delimiter)
  .map((p) => p.replace(/^"(.*)"$/, '$1'))
  .filter((p) => path.isAbsolute(p))
const codexHome =
  process.env.CODEX_HOME && path.isAbsolute(process.env.CODEX_HOME)
    ? process.env.CODEX_HOME
    : path.join(home, '.codex')

function executable(filename: string) {
  try {
    if (!path.isAbsolute(filename) || !statSync(filename).isFile()) return false
    accessSync(filename, constants.X_OK)
    return true
  } catch {
    return false
  }
}

// npm installs a command shim alongside node_modules on Windows. Launch
// the packaged native binary directly, never a shell or a PowerShell shim.
function npmBins(dir: string) {
  const roots = windows
    ? [path.join(dir, 'node_modules')]
    : [path.join(dir, '../lib/node_modules'), path.join(dir, 'node_modules')]
  const arm =
    process.arch === 'arm64' ||
    (windows && process.env.PROCESSOR_ARCHITEW6432 === 'ARM64') ||
    app.runningUnderARM64Translation
  const archs = arm ? ['arm64', 'x64'] : ['x64']
  return roots.flatMap((root) =>
    archs.flatMap((arch) => {
      const name = 'codex-' + process.platform + '-' + arch
      const triple =
        (arch === 'arm64' ? 'aarch64' : 'x86_64') + (windows ? '-pc-windows-msvc' : '-apple-darwin')
      const pkg = path.join(root, '@openai', 'codex')
      const packages = [
        path.join(pkg, 'node_modules', '@openai', name),
        path.join(root, '@openai', name),
        pkg,
      ]
      return packages.flatMap((base) =>
        ['bin', 'codex'].map((folder) => path.join(base, 'vendor', triple, folder, binary)),
      )
    }),
  )
}

function resources(folder: string) {
  return [
    path.join(folder, binary),
    path.join(folder, 'bin', binary),
    path.join(folder, 'codex', 'bin', binary),
  ]
}

export function selectedCli(filename: unknown): string | undefined {
  if (typeof filename !== 'string' || !path.isAbsolute(filename)) return
  const base = path.basename(filename).toLowerCase()
  if (base === binary && executable(filename)) return filename
  if (windows && ['codex.cmd', 'codex.ps1'].includes(base))
    return npmBins(path.dirname(filename)).find(executable)
  if (mac && ['codex.app', 'chatgpt.app'].includes(base))
    return resources(path.join(filename, 'Contents', 'Resources')).find(executable)
}

let storeLookup: Promise<string | undefined> | undefined
async function fromStore() {
  const root = process.env.SystemRoot
  if (!windows || !root || !path.isAbsolute(root)) return
  try {
    // Read only this user's installed Codex package location. No admin rights.
    const powershell = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const { stdout } = await run(
      powershell,
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1 -ExpandProperty InstallLocation',
      ],
      { windowsHide: true, timeout: 5000, maxBuffer: 16384 },
    )
    const installed = stdout.trim()
    if (path.isAbsolute(installed))
      return [path.join(installed, 'app', 'resources'), path.join(installed, 'resources')]
        .flatMap(resources)
        .find(executable)
  } catch {}
}

export function refreshCli() {
  storeLookup = undefined
}

export async function cli(selected: string) {
  const dirs = [...paths, path.join(home, '.local', 'bin'), path.join(codexHome, 'bin')]
  if (windows) {
    dirs.unshift(path.join(app.getPath('appData'), 'npm'))
    if (process.env.LOCALAPPDATA)
      dirs.push(path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'))
  }
  if (mac) {
    dirs.push('/opt/homebrew/bin', '/usr/local/bin', path.join(home, '.npm-global', 'bin'))
    const versions = path.join(home, '.nvm', 'versions', 'node')
    try {
      for (const v of readdirSync(versions).sort().reverse()) dirs.push(path.join(versions, v, 'bin'))
    } catch {}
  }
  let exe = selectedCli(selected)
  if (!selected) {
    for (const d of new Set(dirs)) {
      if (!path.isAbsolute(d)) continue
      exe = [...npmBins(d), path.join(d, binary)].find(executable)
      if (exe) break
    }
    if (!exe) {
      const installed = ['standalone', 'app-server-daemon'].flatMap((name) => {
        const current = path.join(codexHome, 'packages', name, 'current')
        return [path.join(current, 'bin', binary), path.join(current, binary)]
      })
      if (mac)
        for (const dir of ['/Applications', path.join(home, 'Applications')])
          for (const name of ['Codex.app', 'ChatGPT.app'])
            installed.push(...resources(path.join(dir, name, 'Contents', 'Resources')))
      exe = installed.find(executable)
    }
    if (windows && !exe) exe = await (storeLookup ??= fromStore())
  }
  if (!exe) return
  const env = { ...process.env }
  // Windows treats Path and PATH as the same variable.
  if (windows) for (const key of Object.keys(env)) if (key.toUpperCase() === 'PATH') delete env[key]
  env.PATH = [...new Set([path.dirname(exe), ...dirs])].join(path.delimiter)
  return { exe, env }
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
