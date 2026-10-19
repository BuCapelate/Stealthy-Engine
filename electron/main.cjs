const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require('electron')

const editorGuards = require('./editor-guards.cjs')
const editorSite = require('./editor-site.cjs')
const projectAccess = require('./project-access.cjs')
const projectExport = require('./project-export.cjs')

const isDev = !app.isPackaged
const DEV_URL_FALLBACK = 'http://127.0.0.1:3000'
const SAFE_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])
const ASSET_SCHEME = 'stealthy-asset'

const appUrl = resolveAppUrl()
let mainWindow = null

if (isDev) {
  app.setPath('userData', path.join(__dirname, '..', '.electron-user-data'))
}
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

// Precisa acontecer antes do app ficar pronto, senao o esquema nao vale como origem.
protocol.registerSchemesAsPrivileged([
  {
    scheme: ASSET_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
  // Entra no mesmo array, e nao numa segunda chamada: a segunda substituiria a lista e o
  // stealthy-asset perderia o privilegio, o que faz o sprite da previa parar de desenhar
  // sem erro nenhum no console.
  {
    scheme: editorSite.SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
])

function resolveAppUrl() {
  if (!isDev) {
    return editorSite.START_PAGE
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

/** So a janela do editor fala com o disco. Qualquer outro remetente e recusado. */
function fromMainWindow(event) {
  return mainWindow !== null && event.sender === mainWindow.webContents
}

function handleProject(channel, run) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!fromMainWindow(event)) {
      throw new Error('Pedido veio de uma janela que nao e o editor.')
    }
    return run(...args)
  })
}

/** O destino da exportacao sai do seletor de pasta do sistema, nunca de um caminho do renderer. */
async function pickExportFolder() {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Exportar o jogo para',
    properties: ['openDirectory'],
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
}

// Um pedido de exportacao em voo por vez, ligado aqui e uma vez so: a trava e do processo
// principal porque o renderer nao e de confiar, e duplo clique no botao manda dois pedidos.
const runExport = projectExport.oneExportAtATime(() =>
  projectExport.exportProject({
    projectRoot: projectAccess.currentRoot,
    chooseFolder: pickExportFolder,
  }),
)

function registerProjectChannels() {
  handleProject('project:pick', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Abrir projeto',
      properties: ['openDirectory'],
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return projectAccess.openRoot(result.filePaths[0])
  })

  handleProject('project:root', () => projectAccess.currentRoot())
  handleProject('project:close', () => projectAccess.closeRoot())
  handleProject('project:readFile', (relative) => projectAccess.readFile(relative))
  handleProject('project:writeFile', (relative, contents) =>
    projectAccess.writeFile(relative, contents),
  )
  handleProject('project:list', (relative) => projectAccess.list(relative))

  // A ligacao nao repassa argumento, de proposito: a origem e a raiz da cerca e o destino vem do
  // seletor. Chamar runExport() em vez de registrar a funcao crua larga o que o invoke trouxe aqui
  // e faz isso valer por construcao, e nao pela sorte de o corpo de hoje ignorar o que recebe: no
  // dia em que a exportacao aceitar um destino por parametro, ele nao passa a sair do renderer
  // sozinho.
  handleProject('project:export', () => runExport())
}

/** Serve assets do projeto ao navegador, passando pelo mesmo guarda da raiz. */
function registerAssetProtocol() {
  protocol.handle(ASSET_SCHEME, async (request) => {
    try {
      const relative = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '')
      return net.fetch(await projectAccess.assetFileUrl(relative))
    } catch (error) {
      return new Response(error.message, { status: 403 })
    }
  })
}

/**
 * Serve as paginas da engine empacotada, da pasta que veio dentro do pacote. So leitura, e
 * so dali: o esquema nao ganha canal de disco nenhum, e o projeto do usuario continua
 * entrando unicamente pelos canais `project:*`.
 */
function registerEditorProtocol() {
  const siteFolder = editorSite.siteRoot(process.resourcesPath)

  protocol.handle(editorSite.SCHEME, (request) =>
    editorSite.respondToSiteRequest({
      address: request.url,
      siteFolder,
      fetchFile: (file) => net.fetch(pathToFileURL(file).toString()),
    }),
  )
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 620,
    title: 'Stealthy Engine',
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

  editorGuards.guardWindow(mainWindow, appUrl)

  // Em desenvolvimento quem serve as paginas e o Next, que nao manda politica de seguranca
  // nenhuma; no pacote ela vem na resposta do esquema proprio, que so existe la. A chamada e
  // uma so, sem `if (isDev)`: quem decide e o endereco da janela, dentro do guarda.
  editorGuards.guardNetworkPolicy(mainWindow, appUrl)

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

  mainWindow.on('closed', () => {
    mainWindow = null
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
  // Em desenvolvimento quem serve as paginas e o Next, e o `out/` pode nem existir.
  if (!isDev) {
    registerEditorProtocol()
  }
  registerAssetProtocol()
  registerProjectChannels()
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
