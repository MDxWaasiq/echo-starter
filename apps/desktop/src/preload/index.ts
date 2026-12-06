
import { contextBridge, ipcRenderer } from 'electron'

const echoApi = {
  // Dashboard controls
  openDashboard: () =>
    ipcRenderer.invoke('echo:open-dashboard'),

  showWidget: () =>
    ipcRenderer.invoke('echo:show-widget'),

  hideWidget: () =>
    ipcRenderer.invoke('echo:hide-widget'),

  quit: () =>
    ipcRenderer.invoke('echo:quit'),

  // Push-to-talk controls
  manualPttStart: () =>
    ipcRenderer.invoke('echo:ptt-manual-start'),

  manualPttStop: () =>
    ipcRenderer.invoke('echo:ptt-manual-stop'),

  // Dynamically resize the floating widget.
  // Compact widget, private answer panel, or live meeting workspace.
  resizeWidget: (mode: 'compact' | 'answer' | 'meeting') =>
    ipcRenderer.invoke('echo:resize-widget', mode),

  // Application information
  appVersion: () =>
    ipcRenderer.invoke('echo:app-version') as Promise<string>,

  // Global push-to-talk start event
  onPttStart: (callback: () => void) => {
    const listener = () => callback()

    ipcRenderer.on('echo:ptt-start', listener)

    return () => {
      ipcRenderer.removeListener('echo:ptt-start', listener)
    }
  },

  // Global push-to-talk stop event
  onPttStop: (callback: () => void) => {
    const listener = () => callback()

    ipcRenderer.on('echo:ptt-stop', listener)

    return () => {
      ipcRenderer.removeListener('echo:ptt-stop', listener)
    }
  },
}

contextBridge.exposeInMainWorld('echo', echoApi)
