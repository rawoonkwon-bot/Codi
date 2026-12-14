import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge, Event } from '../shared'
const bridge: Bridge = {
  send: (action) => ipcRenderer.send('codi', action),
  listen(fn) {
    const handle = (_: unknown, event: Event) => fn(event)
    ipcRenderer.on('buddy', handle)
    return () => ipcRenderer.removeListener('buddy', handle)
  },
}
contextBridge.exposeInMainWorld('buddy', bridge)
