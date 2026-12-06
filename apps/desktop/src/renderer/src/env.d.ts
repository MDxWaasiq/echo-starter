/// <reference types="vite/client" />

interface Window {
  echo: {
    openDashboard: () => Promise<void>
    showWidget: () => Promise<void>
    hideWidget: () => Promise<void>
    quit: () => Promise<void>
    manualPttStart: () => Promise<void>
    manualPttStop: () => Promise<void>
    appVersion: () => Promise<string>
    resizeWidget: (mode: 'compact' | 'answer' | 'meeting') => Promise<void>
    onPttStart: (callback: () => void) => () => void
    onPttStop: (callback: () => void) => () => void
  }
}
