const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { app, BrowserWindow, net, protocol } = require('electron')

const layout = require('../app/project/layout.json')
const { DATA_PREFIX, pathFromUrl, resolveRequest } = require('./game-files.cjs')

/**
 * A casca do jogo exportado. Separada da do editor de propósito: aqui não existe canal
 * de disco, pasta de projeto nem permissão de dispositivo. Do disco, o jogo lê só, e só
 * para leitura, o que veio junto com ele. A rede continua ao alcance, como numa página.
 */

const SCHEME = 'stealthy-game'
const HOST = 'jogo'
const START_PAGE = `${SCHEME}://${HOST}/jogo`

/** Ampliação e tamanho quando o projeto não diz: o padrão da engine, 320×180, vezes 3. */
const FALLBACK_SCALE = 3
const FALLBACK_SIZE = { width: 320 * FALLBACK_SCALE, height: 180 * FALLBACK_SCALE }

protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
])

/**
 * Onde moram as páginas e os dados do jogo. Empacotado, dentro de `resources`. Rodando
 * do repositório, quem diz é o comando que abriu a casca.
 */
function resolveFolders() {
  if (app.isPackaged) {
    return {
      site: path.join(process.resourcesPath, 'site'),
      data: path.join(process.resourcesPath, DATA_PREFIX),
    }
  }

  const site = process.env.STEALTHY_GAME_SITE
  const data = process.env.STEALTHY_GAME_DATA
  if (!site || !data) {
    console.error('Faltam STEALTHY_GAME_SITE e STEALTHY_GAME_DATA. Use npm run jogo:local.')
    app.exit(1)
    return null
  }

  return { site: path.resolve(site), data: path.resolve(data) }
}

function registerGameProtocol(folders) {
  protocol.handle(SCHEME, (request) => {
    const url = new URL(request.url)
    if (url.host !== HOST) return new Response('', { status: 404 })

    const relative = pathFromUrl(url.pathname)
    if (relative === null) return new Response('Endereço inválido.', { status: 400 })

    const file = resolveRequest(folders, relative)
    if (file === null) {
      return new Response(`Arquivo não encontrado no jogo: ${relative}`, { status: 404 })
    }
    return net.fetch(pathToFileURL(file).toString())
  })
}

/** O endereço é uma página do próprio jogo? A origem não serve: para esquema próprio é "null". */
function isGameAddress(address) {
  try {
    const url = new URL(address)
    return url.protocol === `${SCHEME}:` && url.host === HOST
  } catch {
    return false
  }
}

function positiveInteger(value) {
  return Number.isInteger(value) && value > 0 ? value : null
}

/**
 * Nome e tamanho da janela vêm do projeto. Arquivo estranho aqui só perde o tamanho:
 * quem diz o que está errado é a página, que valida o projeto e mostra a frase.
 */
function windowOptionsFromProject(folders) {
  try {
    const projectFile = path.join(folders.data, layout.projectFile)
    const project = JSON.parse(fs.readFileSync(projectFile, 'utf8'))
    const scale = positiveInteger(project.scale) ?? FALLBACK_SCALE
    const width = positiveInteger(project.width)
    const height = positiveInteger(project.height)

    return {
      title: typeof project.name === 'string' ? project.name : app.getName(),
      width: width === null ? FALLBACK_SIZE.width : width * scale,
      height: height === null ? FALLBACK_SIZE.height : height * scale,
    }
  } catch {
    return { title: app.getName(), ...FALLBACK_SIZE }
  }
}

function createWindow(folders) {
  const windowOptions = windowOptionsFromProject(folders)

  const window = new BrowserWindow({
    ...windowOptions,
    useContentSize: true,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  // Microfone, câmera, localização e notificação: o Electron concede sozinho a quem não
  // pergunta, e um HUD em HTML poderia gravar quem joga sem aviso.
  const session = window.webContents.session
  session.setPermissionRequestHandler((_contents, _permission, answer) => answer(false))
  session.setPermissionCheckHandler(() => false)

  window.once('ready-to-show', () => window.show())

  const keepInsideGame = (event) => {
    if (!isGameAddress(event.url)) event.preventDefault()
  }
  window.webContents.on('will-navigate', keepInsideGame)
  window.webContents.on('will-frame-navigate', keepInsideGame)
  window.webContents.on('will-redirect', keepInsideGame)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  if (!app.isPackaged) {
    // Rodando do repositório, o console do jogo aparece no terminal: é por ele que o
    // comando de teste mostra um erro de script sem precisar abrir as ferramentas.
    window.webContents.on('console-message', (details) => {
      console.log(`[jogo] ${details.message}`)
    })
    captureWhenAsked(window)
  }

  window.loadURL(START_PAGE)
}

/**
 * Só no repositório: com STEALTHY_GAME_CAPTURE, guarda uma imagem da janela depois de
 * alguns segundos e fecha. É a prova automática de que o jogo abriu e desenhou.
 */
function captureWhenAsked(window) {
  const target = process.env.STEALTHY_GAME_CAPTURE
  if (!target) return

  // Tempo para a página montar, os sprites carregarem e alguns quadros rodarem.
  const WAIT_MS = 4000

  window.webContents.once('did-finish-load', () => {
    setTimeout(async () => {
      const image = await window.webContents.capturePage()
      fs.writeFileSync(target, image.toPNG())
      console.log(`[jogo] imagem gravada em ${target}`)
      app.quit()
    }, WAIT_MS)
  })
}

app.whenReady().then(() => {
  const folders = resolveFolders()
  if (folders === null) return

  registerGameProtocol(folders)
  createWindow(folders)
})

app.on('window-all-closed', () => app.quit())
