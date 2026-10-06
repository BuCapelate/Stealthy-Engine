const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { app, BrowserWindow, Menu, ipcMain, nativeImage, net, protocol } = require('electron')

const layout = require('../app/project/layout.json')
const { appIdForLog, isSafeAppId } = require('./game-app-id.cjs')
const { DATA_PREFIX, pathFromUrl, resolveRequest } = require('./game-files.cjs')
const { decideInstance } = require('./game-instance-lock.cjs')
const { chooseSaveFolder, createSaveWriter, readLatestSave } = require('./game-save.cjs')
const { windowOptionsFromText } = require('./game-window-options.cjs')

/**
 * A casca do jogo exportado. Separada da do editor de propósito: aqui não existe canal
 * de disco, pasta de projeto nem permissão de dispositivo. Do disco, o jogo lê só, e só
 * para leitura, o que veio junto com ele, e grava só o próprio save. A rede continua ao
 * alcance, como numa página.
 */

const SCHEME = 'stealthy-game'
const HOST = 'jogo'
const START_PAGE = `${SCHEME}://${HOST}/jogo`

protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
])

/**
 * Onde moram os dados do jogo. `null` quando o comando que abriu a casca não disse onde é.
 * Quem reclama da falta é `resolveFolders`; aqui a resposta serve antes de a janela existir.
 */
function dataFolder() {
  if (app.isPackaged) return path.join(process.resourcesPath, DATA_PREFIX)

  const fromCommand = process.env.STEALTHY_GAME_DATA
  return fromCommand ? path.resolve(fromCommand) : null
}

/**
 * Onde moram as páginas e os dados do jogo. Empacotado, dentro de `resources`. Rodando
 * do repositório, quem diz é o comando que abriu a casca.
 */
function resolveFolders() {
  if (app.isPackaged) {
    return {
      site: path.join(process.resourcesPath, 'site'),
      data: dataFolder(),
    }
  }

  const site = process.env.STEALTHY_GAME_SITE
  const data = dataFolder()
  if (!site || !data) {
    console.error('Faltam STEALTHY_GAME_SITE e STEALTHY_GAME_DATA. Use npm run jogo:local.')
    app.exit(1)
    return null
  }

  return { site: path.resolve(site), data }
}

/**
 * O identificador deste jogo, que a exportação gravou no manifesto. `null` em três casos, e
 * todos eles abrem dividindo a pasta do sistema com os outros jogos:
 *
 * 1. **sem manifesto ou sem o campo** — é o jogo exportado antes de a identidade existir,
 *    situação normal de quem já distribuiu, e passa calada;
 * 2. **manifesto que está lá e não abre** — pacote pela metade ou arquivo preso, é defeito e
 *    aparece no console;
 * 3. **`appId` que `isSafeAppId` recusa** — manifesto remontado à mão, ou exportação que gerou
 *    o que a regra não aceita; também é defeito, e o valor recusado aparece no console.
 *
 * O console é o único canal daqui: a janela ainda não existe, e o jogo abre do mesmo jeito.
 */
function readGameAppId() {
  const data = dataFolder()
  if (data === null) return null

  const manifestFile = path.join(data, layout.gameManifest)
  let manifest = null
  try {
    manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'))
  } catch (error) {
    // Arquivo que não existe é o jogo exportado antes da identidade, e é normal. Arquivo que
    // está lá e não deu para ler ou parsear é defeito, e calá-lo some com a única pista de que
    // o pacote veio quebrado. JSON.parse não tem `code`, e por isso a mensagem entra no lugar.
    if (error.code !== 'ENOENT') {
      console.error(
        `Não deu para ler a identidade em ${manifestFile} (${error.code ?? error.message}).`,
      )
    }
    return null
  }

  const appId = manifest?.identity?.appId
  if (appId === undefined) return null

  if (!isSafeAppId(appId)) {
    console.error(
      `A identidade em ${manifestFile} foi recusada: ${appIdForLog(appId)}. A casca só aceita o que a exportação gera, na forma com.stealthy.jogo.<nome>-<8 hexadecimais>.`,
    )
    return null
  }
  return appId
}

/**
 * Dá a este jogo uma pasta do sistema só dele, e diz se conseguiu. É a chave de duas coisas:
 * a trava de instância única, que o Chromium guarda dentro dessa pasta, e o save do jogo
 * instalado, que sai dela. Tem de acontecer antes de qualquer `app.getPath('userData')`.
 */
function useOwnUserFolder(appId) {
  const folder = path.join(app.getPath('appData'), appId)
  try {
    // O `setPath` recusa pasta que não existe, e na primeira abertura ela ainda não existe.
    fs.mkdirSync(folder, { recursive: true })
    app.setPath('userData', folder)
    return true
  } catch (error) {
    console.error(
      `Não deu para usar a pasta ${folder} (${error.code ?? error.message}). Este jogo vai dividir a pasta do sistema com os outros jogos.`,
    )
    return false
  }
}

/**
 * Onde fica "ao lado do executável". Empacotado, é a pasta do .exe. Rodando do
 * repositório, o executável é o Electron do node_modules, e quem diz é o comando.
 */
function besideExecutable() {
  if (app.isPackaged) return path.dirname(process.execPath)

  const fromCommand = process.env.STEALTHY_GAME_SAVE_DIR
  return path.resolve(fromCommand ?? path.join(app.getPath('temp'), 'stealthy-jogo'))
}

/**
 * Liga o save do jogo ao disco. Só a janela do jogo fala por estes canais. Devolve a
 * função que grava o que estiver pendente, para quem fecha o jogo por outro caminho.
 */
function registerSaveChannels(isGameWindow) {
  const beside = besideExecutable()
  const folder = chooseSaveFolder(beside, app.getPath('userData'))
  const writer = createSaveWriter(folder)

  ipcMain.on('save:read', (event) => {
    if (!isGameWindow(event.sender)) {
      event.returnValue = '{}'
      return
    }
    // Uma gravação ainda na espera vai ao disco antes de ler: sem isso, recarregar a página
    // logo depois de guardar leria o save velho, e a próxima gravação apagaria o novo. Se o
    // disco recusar, ou não houver pasta, vale o que ficou pendente na memória.
    event.returnValue = readLatestSave(writer, folder, beside)
  })

  ipcMain.on('save:write', (event, text) => {
    if (!isGameWindow(event.sender)) return
    try {
      writer.write(text)
    } catch (error) {
      console.error(error.message)
    }
  })

  // Fechar a janela no meio da espera não pode levar a última gravação junto.
  app.on('before-quit', () => writer.flush())
  return writer.flush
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

/**
 * Nome e tamanho da janela vêm do projeto. Arquivo estranho aqui só perde o tamanho:
 * quem diz o que está errado é a página, que valida o projeto e mostra a frase. Quem lê o
 * texto é esta função; quem o interpreta é `game-window-options.cjs`, que é testado sem
 * Electron — inclusive o BOM que o Bloco de Notas deixa no `projeto.json`.
 */
function windowOptionsFromProject(folders) {
  const projectFile = path.join(folders.data, layout.projectFile)
  let text = null
  try {
    text = fs.readFileSync(projectFile, 'utf8')
  } catch {
    // Projeto ausente ou preso por outro programa: a janela sai com o nome e o tamanho de
    // reserva, e a página é quem mostra a frase sobre o projeto que não abriu.
  }
  return windowOptionsFromText(text, app.getName())
}

/**
 * O ícone da janela, ou `undefined` para ficar com o padrão do Electron. Ícone é enfeite: nome
 * recusado, arquivo ausente ou que não é imagem só pedem um aviso no console, e a janela abre.
 */
function windowIcon(folders, { iconName, iconWarning }) {
  if (iconWarning !== undefined) console.error(iconWarning)
  if (iconName === undefined) return undefined

  const iconFile = path.join(folders.data, layout.folders.assets, iconName)
  const icon = fs.existsSync(iconFile) ? nativeImage.createFromPath(iconFile) : null
  if (icon === null || icon.isEmpty()) {
    console.error(
      `O ícone ${iconFile} ${icon === null ? 'não existe' : 'não é uma imagem que o jogo consiga abrir'}. A janela abre com o ícone padrão. Confira o "icon" do projeto.json e o arquivo na pasta assets; PNG ou ICO servem.`,
    )
    return undefined
  }
  return icon
}

function createWindow(folders) {
  const { iconName, iconWarning, ...windowOptions } = windowOptionsFromProject(folders)
  const icon = windowIcon(folders, { iconName, iconWarning })

  const window = new BrowserWindow({
    ...windowOptions,
    ...(icon === undefined ? {} : { icon }),
    useContentSize: true,
    backgroundColor: '#000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'game-preload.cjs'),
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
    window.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || input.key !== 'F12') return
      event.preventDefault()
      window.webContents.toggleDevTools()
    })
    captureWhenAsked(window)
  }

  window.loadURL(START_PAGE)
  return window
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

let gameWindow = null

/** A outra cópia deste jogo não abre janela nenhuma: traz para a frente a que já está aberta. */
function showExistingWindow() {
  if (gameWindow === null || gameWindow.isDestroyed()) return
  if (gameWindow.isMinimized()) gameWindow.restore()
  gameWindow.focus()
}

const appId = readGameAppId()
const hasOwnUserFolder = appId !== null && useOwnUserFolder(appId)

if (!hasOwnUserFolder) {
  // Sem pasta própria o `setPath` não rodou, então este ainda é o caminho que todos os jogos
  // dividem, e é o que o aviso precisa dizer.
  console.error(
    `Este jogo não tem pasta do sistema só dele e vai usar ${app.getPath('userData')}, que todos os jogos Stealthy dividem. Duas consequências: o save fica junto com o dos outros, e a trava de instância única não é pedida, porque ali ela valeria entre jogos diferentes e faria o segundo jogo aberto fechar sozinho — então duas cópias deste jogo podem ficar abertas ao mesmo tempo, gravando o mesmo save.`,
  )
}

// A trava é por pasta do sistema, e por isso vem depois da pasta própria de cada jogo: sem ela,
// abrir um jogo com outro aberto traria o outro à frente em vez de abrir este. A decisão de
// pedi-la, e o que fazer com a resposta, mora em game-instance-lock.cjs, que é testado sem
// Electron. O `second-instance` só entra quando a trava foi mesmo pedida e concedida: sem ela o
// evento nunca chega.
const instance = decideInstance(hasOwnUserFolder, () => app.requestSingleInstanceLock())

if (instance.canStart) {
  if (instance.hasLock) app.on('second-instance', showExistingWindow)

  app.whenReady().then(() => {
    const folders = resolveFolders()
    if (folders === null) return

    registerGameProtocol(folders)

    // Sem menu, sem os atalhos dele: o Ctrl+R do menu padrão recarregaria o jogo de quem
    // joga no meio da partida, e some também o F11. O F12 volta só fora do pacote, em
    // createWindow.
    Menu.setApplicationMenu(null)

    const flushSave = registerSaveChannels(
      (sender) => gameWindow !== null && sender === gameWindow.webContents,
    )
    gameWindow = createWindow(folders)

    // Desligar ou sair da sessão do Windows não passa pelo before-quit.
    gameWindow.on('session-end', () => flushSave())
  })
} else {
  // Sair antes do whenReady: assim esta cópia não trata o protocolo, não abre os canais de save
  // e não põe um segundo gravador sobre a mesma pasta, que é o que corrompia o save.
  app.quit()
}

app.on('window-all-closed', () => app.quit())
