const path = require('node:path')
const { app, BrowserWindow, shell } = require('electron')

const isDev = !app.isPackaged
const DEV_URL_FALLBACK = 'http://127.0.0.1:3000'
const SAFE_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

const appUrl = resolveAppUrl()

if (isDev) {
  app.setPath('userData', path.join(__dirname, '..', '.electron-user-data'))
}
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

function resolveAppUrl() {
  if (!isDev) {
    return DEV_URL_FALLBACK
  }

  const fromEnv = process.env.NEXT_DEV_SERVER_URL
  if (!fromEnv) {
    return DEV_URL_FALLBACK
  }

  try {
    const parsed = new URL(fromEnv)
    const isLocal = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost'
    if (parsed.protocol === 'http:' && isLocal) {
      return fromEnv
    }
    console.error(`NEXT_DEV_SERVER_URL recusada, so aceitamos http em localhost: ${fromEnv}`)
  } catch {
    console.error(`NEXT_DEV_SERVER_URL invalida: ${fromEnv}`)
  }

  return DEV_URL_FALLBACK
}

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 620,
    title: 'Stelty Engine',
    backgroundColor: '#0a0a0a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.once('did-finish-load', () => {
    if (!mainWindow.isVisible()) {
      mainWindow.show()
    }
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    console.error(`Falha ao carregar ${appUrl}: ${errorCode} - ${errorDescription}`)
    mainWindow.show()
  })

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (new URL(targetUrl).origin !== new URL(appUrl).origin) {
      event.preventDefault()
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (SAFE_EXTERNAL_PROTOCOLS.has(new URL(url).protocol)) {
        shell.openExternal(url)
      }
    } catch {
      console.error(`Link externo ignorado, URL invalida: ${url}`)
    }
    return { action: 'deny' }
  })

  mainWindow.loadURL(appUrl).catch((error) => {
    console.error(`Nao foi possivel abrir ${appUrl}:`, error)
    mainWindow.show()
  })

  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  }
}

app.whenReady().then(() => {
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
