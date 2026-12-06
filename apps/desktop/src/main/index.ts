import {
  app,
  BrowserWindow,
  desktopCapturer,
  ipcMain,
  Menu,
  screen,
  session,
} from 'electron'
import { join } from 'node:path'

let widgetWindow: BrowserWindow | null = null
let dashboardWindow: BrowserWindow | null = null
let pttActive = false
let hookStarted = false
let capsLockPressed = false

// Remember the compact position so the orb returns to its original location
// after an expanded answer is dismissed.
let compactWidgetBounds: Electron.Rectangle | null = null
let widgetExpanded = false
let widgetMode: 'compact' | 'answer' | 'meeting' = 'compact'

const isDev = Boolean(process.env.ELECTRON_RENDERER_URL)
const rendererUrl = process.env.ELECTRON_RENDERER_URL
const preloadPath = join(__dirname, '../preload/index.js')

const WIDGET_DEFAULT = {
  width: 180,
  height: 180,
}

const WIDGET_EXPANDED = {
  width: 1040,
  height: 620,
}

const WIDGET_ANSWER = {
  width: 440,
  height: 360,
}

function rendererTarget(view?: string) {
  if (isDev && rendererUrl) {
    return view ? `${rendererUrl}?view=${view}` : rendererUrl
  }

  const file = join(__dirname, '../renderer/index.html')
  return view ? { file, query: { view } } : file
}

function loadWindow(win: BrowserWindow, view?: string) {
  const target = rendererTarget(view)

  if (typeof target === 'string') {
    void win.loadURL(target)
  } else {
    void win.loadFile(target.file, { query: target.query })
  }
}

/**
 * Keep the entire widget inside the monitor's usable work area.
 * This uses workArea rather than full display bounds so the Windows taskbar
 * is not covered by the expanded answer panel.
 */
function clampToWorkArea(
  bounds: Electron.Rectangle,
  workArea: Electron.Rectangle,
  width: number,
  height: number,
): Electron.Rectangle {
  const maxX = workArea.x + Math.max(0, workArea.width - width)
  const maxY = workArea.y + Math.max(0, workArea.height - height)

  return {
    x: Math.min(Math.max(bounds.x, workArea.x), maxX),
    y: Math.min(Math.max(bounds.y, workArea.y), maxY),
    width,
    height,
  }
}

function resizeWidget(mode: 'compact' | 'answer' | 'meeting') {
  if (!widgetWindow || widgetWindow.isDestroyed()) return
  if (widgetMode === mode) return
  const expanded = mode !== 'compact'

  const currentBounds = widgetWindow.getBounds()

  if (expanded) {
    if (!widgetExpanded) compactWidgetBounds = { ...currentBounds }
    widgetExpanded = true
    widgetMode = mode

    const display = screen.getDisplayMatching(currentBounds)
    const target = mode === 'meeting' ? WIDGET_EXPANDED : WIDGET_ANSWER
    const minWidth = mode === 'meeting' ? 760 : WIDGET_ANSWER.width
    const minHeight = mode === 'meeting' ? 500 : WIDGET_ANSWER.height
    const targetWidth = Math.min(target.width, Math.max(minWidth, display.workArea.width - 24))
    const targetHeight = Math.min(target.height, Math.max(minHeight, display.workArea.height - 24))
    const nextBounds = clampToWorkArea(
      currentBounds,
      display.workArea,
      targetWidth,
      targetHeight,
    )

    widgetWindow.setMinimumSize(minWidth, minHeight)
    widgetWindow.setMaximumSize(0, 0)
    widgetWindow.setBounds(nextBounds, true)
    return
  }

  widgetExpanded = false
  widgetMode = 'compact'

  const restore = compactWidgetBounds
  compactWidgetBounds = null

  if (restore) {
    const display = screen.getDisplayMatching({
      ...restore,
      width: WIDGET_DEFAULT.width,
      height: WIDGET_DEFAULT.height,
    })
    const restoredBounds = clampToWorkArea(
      restore,
      display.workArea,
      WIDGET_DEFAULT.width,
      WIDGET_DEFAULT.height,
    )

    widgetWindow.setMinimumSize(
      WIDGET_DEFAULT.width,
      WIDGET_DEFAULT.height,
    )
    widgetWindow.setMaximumSize(
      WIDGET_DEFAULT.width,
      WIDGET_DEFAULT.height,
    )
    widgetWindow.setBounds(restoredBounds, true)
  } else {
    widgetWindow.setMinimumSize(
      WIDGET_DEFAULT.width,
      WIDGET_DEFAULT.height,
    )
    widgetWindow.setMaximumSize(
      WIDGET_DEFAULT.width,
      WIDGET_DEFAULT.height,
    )
    widgetWindow.setSize(
      WIDGET_DEFAULT.width,
      WIDGET_DEFAULT.height,
      true,
    )
  }
}

function createWidget() {
  widgetWindow = new BrowserWindow({
    width: WIDGET_DEFAULT.width,
    height: WIDGET_DEFAULT.height,
    minWidth: WIDGET_DEFAULT.width,
    minHeight: WIDGET_DEFAULT.height,
    maxWidth: WIDGET_DEFAULT.width,
    maxHeight: WIDGET_DEFAULT.height,

    frame: false,
    transparent: true,
    backgroundColor: '#00000000',

    alwaysOnTop: true,
    resizable: false,
    movable: true,

    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    show: false,

    hasShadow: false,
    autoHideMenuBar: true,

    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })

  widgetExpanded = false
  widgetMode = 'compact'
  compactWidgetBounds = null

  widgetWindow.setMenuBarVisibility(false)
  widgetWindow.setAlwaysOnTop(true, 'floating')

  widgetWindow.once('ready-to-show', () => {
    widgetWindow?.show()
  })

  widgetWindow.on('closed', () => {
    widgetWindow = null
    compactWidgetBounds = null
    widgetExpanded = false
  })

  widgetWindow.webContents.setWindowOpenHandler(() => ({
    action: 'deny',
  }))

  loadWindow(widgetWindow)
}

function createDashboard() {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    dashboardWindow.focus()
    return
  }

  dashboardWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    title: 'ECHO — Organizational Memory',
    backgroundColor: '#0b1220',
    show: false,

    autoHideMenuBar: true,

    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })

  dashboardWindow.setMenuBarVisibility(false)

  dashboardWindow.once('ready-to-show', () => {
    dashboardWindow?.show()
  })

  dashboardWindow.on('closed', () => {
    dashboardWindow = null
  })

  dashboardWindow.webContents.setWindowOpenHandler(() => ({
    action: 'deny',
  }))

  loadWindow(dashboardWindow, 'dashboard')
}

function notifyPttStart() {
  if (pttActive) return

  pttActive = true
  widgetWindow?.webContents.send('echo:ptt-start')
}

function notifyPttStop() {
  if (!pttActive) return

  pttActive = false
  widgetWindow?.webContents.send('echo:ptt-stop')
}

function startGlobalKeyHook() {
  try {
    // uiohook-napi keycode 58 is Caps Lock. Use keydown + keyup so
    // holding the key starts private push-to-talk and releasing stops it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const hookModule = require('uiohook-napi')
    const { uIOhook, UiohookKey } = hookModule
    // Prefer the package's own key enum; retain the documented keycode
    // fallback for package builds that do not export UiohookKey.
    const CAPS_LOCK_KEYCODE =
      UiohookKey?.CAPS_LOCK ??
      UiohookKey?.CapsLock ??
      58

    uIOhook.on('keydown', (event: { keycode: number; rawcode?: number }) => {
      if (event.keycode !== CAPS_LOCK_KEYCODE) return
      if (capsLockPressed) return
      capsLockPressed = true
      console.log('[ECHO] Caps Lock down — starting push-to-talk.')
      notifyPttStart()
    })

    uIOhook.on('keyup', (event: { keycode: number; rawcode?: number }) => {
      if (event.keycode !== CAPS_LOCK_KEYCODE) return
      if (!capsLockPressed) return
      capsLockPressed = false
      console.log('[ECHO] Caps Lock up — finishing push-to-talk.')
      notifyPttStop()
    })

    uIOhook.start()
    hookStarted = true
    console.log(`[ECHO] Global push-to-talk ready. Caps Lock keycode: ${CAPS_LOCK_KEYCODE}`)
  } catch (error) {
    console.warn('[ECHO] Global keyboard hook unavailable.', error)
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)

  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      const url = webContents.getURL()

      const isEchoContent =
        url.startsWith('file://') ||
        url.startsWith('http://localhost:') ||
        url.startsWith('http://127.0.0.1:')

      callback(
        isEchoContent &&
          (permission === 'media' ||
            permission === 'display-capture'),
      )
    },
  )

  session.defaultSession.setDisplayMediaRequestHandler(
    (request, callback) => {
      if (!request.userGesture || !request.audioRequested) {
        return callback({})
      }

      desktopCapturer
        .getSources({ types: ['screen'] })
        .then(sources => {
          if (!sources.length) {
            return callback({})
          }

          callback({
            video: sources[0],
            audio: 'loopback',
          })
        })
        .catch(() => callback({}))
    },
  )

  ipcMain.handle('echo:open-dashboard', () => {
    createDashboard()
  })

  ipcMain.handle('echo:show-widget', () => {
    widgetWindow?.show()
  })

  ipcMain.handle('echo:hide-widget', () => {
    widgetWindow?.hide()
  })

  ipcMain.handle('echo:quit', () => {
    app.quit()
  })

  ipcMain.handle('echo:ptt-manual-start', () => {
    notifyPttStart()
  })

  ipcMain.handle('echo:ptt-manual-stop', () => {
    notifyPttStop()
  })

  ipcMain.handle(
    'echo:resize-widget',
    (_event, expanded: boolean) => {
      resizeWidget(Boolean(expanded))
    },
  )

  ipcMain.handle('echo:app-version', () => app.getVersion())

  createWidget()
  startGlobalKeyHook()

  app.on('activate', () => {
    if (!widgetWindow) {
      createWidget()
    }
  })
})

app.on('before-quit', () => {
  notifyPttStop()

  if (hookStarted) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('uiohook-napi').uIOhook.stop()
    } catch {
      // Optional native hook.
    }
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
