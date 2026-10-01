const fs = require('node:fs')
const path = require('node:path')

/**
 * Onde o save do jogo exportado mora e como ele chega ao disco. Fica fora do game-main.cjs
 * para ser testado sem Electron.
 *
 * Jogo em pasta, no Windows ou no Linux, grava ao lado do executável, para o progresso
 * acompanhar a pasta copiada para um pendrive. Jogo instalado grava na pasta do usuário:
 * o desinstalador, que também roda ao atualizar, apaga a pasta de instalação inteira.
 * Quando ao lado do executável não dá para gravar, também vai para a pasta do usuário.
 * Quando nem a pasta do usuário aceita gravar, o save fica só na memória até o jogo fechar.
 *
 * A pasta do usuário é própria de cada jogo.
 */

const SAVE_FILE = 'save.json'
const CORRUPT_NAME = 'save.corrompido'

/** Maior save aceito. Um jogo 2D guarda recordes e fases, não megabytes. */
const MAX_SAVE_BYTES = 1024 * 1024

/** Espera antes de gravar, juntando gravações seguidas numa só. */
const WRITE_DELAY_MS = 500

/** O desinstalador que o instalador do Windows deixa na pasta do jogo instalado. */
const UNINSTALLER = /^Uninstall .+\.exe$/i

const EMPTY = '{}'

/** A pasta é de um jogo instalado, e não de um jogo em pasta? */
function isInstalledCopy(folder) {
  try {
    return fs.readdirSync(folder).some((name) => UNINSTALLER.test(name))
  } catch {
    return false
  }
}

/** Dá para criar arquivo na pasta? Tentar é a única pergunta que não mente. */
function canWriteIn(folder) {
  const probe = path.join(folder, `.stealthy-teste-${process.pid}`)
  try {
    fs.writeFileSync(probe, '')
  } catch {
    return false
  }
  try {
    fs.rmSync(probe)
  } catch {
    // Gravar deu certo, que é o que se queria saber; o arquivo de teste só sobra.
  }
  return true
}

/**
 * A pasta em que o save vai ser gravado: ao lado do executável, ou a do usuário. `null`
 * quando nem a do usuário pode ser criada, e o save fica só na memória.
 */
function chooseSaveFolder(besideExecutable, userFolder) {
  if (!isInstalledCopy(besideExecutable) && canWriteIn(besideExecutable)) return besideExecutable

  try {
    fs.mkdirSync(userFolder, { recursive: true })
  } catch (error) {
    console.error(
      `Não deu para criar a pasta do save em ${userFolder} (${error.code ?? error.message}). O progresso não será guardado nesta sessão.`,
    )
    return null
  }
  return userFolder
}

/** O texto é um save aceitável: JSON de objeto, dentro do tamanho? */
function isSaveText(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text, 'utf8') > MAX_SAVE_BYTES) return false
  try {
    const parsed = JSON.parse(text)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
  } catch {
    return false
  }
}

/** Um nome livre para pôr um save estragado de lado, sem cobrir o que já foi posto antes. */
function corruptPath(folder) {
  for (let copy = 1; ; copy++) {
    const name = copy === 1 ? `${CORRUPT_NAME}.json` : `${CORRUPT_NAME}-${copy}.json`
    const candidate = path.join(folder, name)
    if (!fs.existsSync(candidate)) return candidate
  }
}

/**
 * O save guardado, como texto JSON. Arquivo estragado não derruba o jogo: é guardado à
 * parte, para ninguém perder o que dá para recuperar à mão, e o jogo começa do zero.
 * Arquivo que não deu para ler, preso por outro programa, fica onde está e avisa
 * `onUnreadable`, para ninguém gravar por cima sem antes guardar uma cópia.
 */
function readSaveFile(file, onUnreadable) {
  if (!fs.existsSync(file)) return null

  let text
  try {
    text = fs.statSync(file).size > MAX_SAVE_BYTES ? null : fs.readFileSync(file, 'utf8')
  } catch (error) {
    console.error(
      `Não deu para ler o save em ${file} (${error.code ?? error.message}). O jogo começa do zero, e o arquivo fica onde está.`,
    )
    onUnreadable?.()
    return EMPTY
  }
  // Editor de texto do Windows costuma salvar com BOM, e o JSON.parse não aceita.
  if (text !== null && text.startsWith('\uFEFF')) text = text.slice(1)
  if (text !== null && isSaveText(text)) return text

  try {
    fs.renameSync(file, corruptPath(path.dirname(file)))
  } catch {
    // Pasta somente leitura: não dá para pôr de lado, e o jogo segue do zero mesmo assim.
  }
  return EMPTY
}

/**
 * O save que o jogo recebe ao abrir. Quando a gravação caiu para a pasta do usuário e
 * ela ainda não tem save, vale o que está ao lado do executável: é o pendrive travado,
 * que ainda tem o progresso deste mesmo jogo, de quando podia gravar. Jogo em pasta não
 * tem essa reserva: a única pasta dele é a que já foi lida.
 */
function readSave(folder, besideExecutable, onUnreadable) {
  const current = readSaveFile(path.join(folder, SAVE_FILE), onUnreadable)
  if (current !== null) return current
  if (folder === besideExecutable) return EMPTY

  return readSaveFile(path.join(besideExecutable, SAVE_FILE)) ?? EMPTY
}

/**
 * Grava por cima sem deixar arquivo pela metade: primeiro num temporário, depois troca.
 * O temporário leva o pid porque duas cópias do mesmo jogo abertas ao mesmo tempo
 * escreveriam no mesmo arquivo intermediário, e uma trocaria o save pela metade da outra.
 */
function writeSaveFile(file, text) {
  const temporary = `${file}.${process.pid}.tmp`
  try {
    fs.writeFileSync(temporary, text, 'utf8')
    fs.renameSync(temporary, file)
  } catch (error) {
    fs.rmSync(temporary, { force: true })
    throw error
  }
}

/**
 * Quem grava o save. O jogo pode pedir a cada quadro; o disco recebe só o último pedido
 * de cada meio segundo, e `flush` grava o que faltar ao fechar ou antes de ler. Sem pasta,
 * o pedido fica só na memória e `flush` devolve `false`. Depois de `markUnread`, o save que
 * está no disco é copiado à parte antes da primeira gravação por cima dele.
 */
function createSaveWriter(folder, delayMs = WRITE_DELAY_MS) {
  const file = folder === null ? null : path.join(folder, SAVE_FILE)
  let pending = null
  let timer = null
  let isUnread = false

  const markUnread = () => {
    isUnread = true
  }

  const flush = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    if (file === null) return false
    if (pending === null) return true

    if (isUnread) {
      try {
        fs.copyFileSync(file, corruptPath(folder), fs.constants.COPYFILE_EXCL)
      } catch (error) {
        if (error.code !== 'ENOENT') {
          console.error(
            `Não deu para guardar uma cópia do save não lido em ${file} (${error.code ?? error.message}). Ele não é gravado por cima, e o jogo tenta de novo na próxima gravação.`,
          )
          return false
        }
      }
      // A marca sai antes de gravar: se a troca do .tmp falhar, o próximo flush não copia de novo.
      isUnread = false
    }

    const text = pending
    pending = null
    try {
      writeSaveFile(file, text)
      return true
    } catch (error) {
      // O disco é borda: pendrive tirado, disco cheio, arquivo preso por outro programa.
      // O pedido fica guardado para a próxima tentativa, a menos que um mais novo já exista.
      if (pending === null) pending = text
      console.error(
        `Não deu para gravar o save em ${file} (${error.code ?? error.message}). O jogo tenta de novo na próxima gravação.`,
      )
      return false
    }
  }

  const write = (text) => {
    if (!isSaveText(text)) {
      const destination = file === null ? 'ficaria só na memória' : `iria para ${file}`
      throw new Error(
        `O save recusado, que ${destination}, não é um JSON de objeto de até ${MAX_SAVE_BYTES} bytes.`,
      )
    }
    pending = text
    if (timer === null) timer = setTimeout(flush, delayMs)
  }

  return {
    write,
    flush,
    markUnread,
    file,
    get pendingText() {
      return pending
    },
  }
}

/**
 * O save mais novo que existe, para o jogo ler. Gravação que falhou ou pasta que não existe
 * deixam o pedido só na memória, e ele é mais novo que qualquer coisa no disco.
 */
function readLatestSave(writer, folder, besideExecutable) {
  const hasFlushed = writer.flush()
  if (folder !== null) {
    return hasFlushed ? readSave(folder, besideExecutable, writer.markUnread) : writer.pendingText
  }

  return writer.pendingText ?? readSave(besideExecutable, besideExecutable)
}

module.exports = {
  MAX_SAVE_BYTES,
  SAVE_FILE,
  chooseSaveFolder,
  createSaveWriter,
  readLatestSave,
  readSave,
}
