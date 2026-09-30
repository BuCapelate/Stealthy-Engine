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
 * A pasta do usuário é própria de cada jogo. O save da que os jogos dividiam antes de cada um
 * ter a sua é lido, enquanto a nova não tiver save, para quem já jogava não voltar ao zero:
 * o jogo que grava aquele progresso na pasta própria dele deixa uma marca ao lado do save
 * antigo, dizendo quem levou. Os outros jogos encontram a marca e começam do zero, em vez de
 * herdar o save de outro; quem levou segue lendo de lá até a pasta própria dele ter save,
 * porque a marca é dele. Enquanto ninguém gravou, a pasta antiga segue sem marca e o próximo
 * jogo ainda herda de lá, porque nada foi levado de fato.
 */

const SAVE_FILE = 'save.json'
const CORRUPT_NAME = 'save.corrompido'

/** A marca de que o save da pasta compartilhada antiga já foi levado, e por qual jogo. */
const MIGRATED_FILE = 'save.migrado.json'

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
 * Com `canSetAside` falso, nada é renomeado: é assim que se lê o save de uma pasta que não é
 * nossa, como a que os jogos dividiam antes de cada um ter a sua.
 */
function readSaveFile(file, onUnreadable, canSetAside = true) {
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

  if (canSetAside) {
    try {
      fs.renameSync(file, corruptPath(path.dirname(file)))
    } catch {
      // Pasta somente leitura: não dá para pôr de lado, e o jogo segue do zero mesmo assim.
    }
  }
  return EMPTY
}

/** A identidade do jogo, do ponto de vista da marca: o nome da pasta própria dele. */
function identityOf(folder) {
  return path.basename(folder)
}

/**
 * A marca que está na pasta compartilhada antiga foi deixada por este jogo, e não por outro?
 * Marca que não deu para ler, ou que não diz para quem o save foi, conta como de outro jogo:
 * começar do zero é o lado seguro, porque herdar o save alheio é o que a marca existe para
 * impedir, e a perda cabe só a quem ainda não gravou nada na pasta própria.
 */
function isMarkOfThisGame(file, folder) {
  let mark
  try {
    // O mesmo limite do save, e pelo mesmo motivo: a marca tem dois campos, e um arquivo de
    // tamanho qualquer no lugar dela não vai para a memória só para decidir de quem ela era.
    if (fs.statSync(file).size > MAX_SAVE_BYTES) return false
    mark = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    console.error(
      `Não deu para ler a marca de save migrado em ${file} (${error.code ?? error.message}). Este jogo começa do zero, para não herdar o save de outro, e o arquivo fica onde está.`,
    )
    return false
  }
  return mark?.migratedTo === identityOf(folder)
}

/**
 * Deixa na pasta compartilhada antiga a marca de que o save de lá já foi levado, e para qual
 * jogo. O conteúdo é para quem abrir a pasta entender o que aconteceu e para este jogo se
 * reconhecer na próxima abertura, e nunca traz o save nem caminho nenhum dentro: outros jogos
 * leem esta pasta, e um caminho contaria a eles o nome de usuário do sistema e que jogos há nele.
 * Não dar para gravar a marca não derruba o jogo nem desfaz a migração: o progresso herdado já
 * está na pasta própria quando a marca é escrita.
 */
function writeMigratedMark(file, folder) {
  // A identidade é o nome da pasta própria do jogo, porque é dela que o `userData` do jogo sai;
  // sem identidade própria, a pasta de gravação seria esta mesma e não haveria migração.
  const mark = { migratedTo: identityOf(folder), at: new Date().toISOString() }

  try {
    // 'wx' para não cobrir a marca de quem chegou primeiro, se dois jogos abrirem juntos.
    fs.writeFileSync(file, JSON.stringify(mark), { encoding: 'utf8', flag: 'wx' })
  } catch (error) {
    console.error(
      error.code === 'EEXIST'
        ? `Não deu para marcar o save migrado em ${file}: outro jogo chegou primeiro e já reivindicou o save dessa pasta. O progresso herdado está guardado na pasta deste jogo, e os dois seguem daqui em diante com a cópia que cada um tem.`
        : `Não deu para marcar o save migrado em ${file} (${error.code ?? error.message}). O progresso herdado está guardado na pasta deste jogo, e outro jogo ainda pode herdar o mesmo save na primeira abertura dele.`,
    )
  }
}

/**
 * O save da pasta que os jogos dividiam antes de cada um ter a sua, enquanto a pasta própria
 * deste jogo não tiver save. Quem encontra a marca de outro jogo começa do zero, para não herdar
 * save alheio; quem deixou a marca volta a ler de lá nas próximas aberturas, porque a marca é
 * dele. Aqui nada é gravado: `onInherited` recebe o caminho da marca, e quem deixa a marca é
 * quem grava, depois de o progresso herdado chegar à pasta própria. Antes disso ninguém levou
 * nada, e reivindicar trancaria os outros jogos fora de um save que nenhum deles tem.
 * O `save.json` de lá é **só lido**, nunca gravado, renomeado nem apagado.
 */
function readSharedSave(sharedUserFolder, folder, onInherited) {
  const markFile = path.join(sharedUserFolder, MIGRATED_FILE)
  const hasMark = fs.existsSync(markFile)
  if (hasMark && !isMarkOfThisGame(markFile, folder)) return EMPTY

  const shared = readSaveFile(path.join(sharedUserFolder, SAVE_FILE), null, false)
  // Save que não existe, está estragado ou não deu para ler não traz progresso nenhum, e não há
  // migração para marcar: o próximo jogo a ler a pasta também vai começar do zero.
  if (shared === null || shared === EMPTY) return EMPTY

  // Com a marca já lá, e sendo deste jogo, ele é quem levou: a marca não se reescreve.
  if (!hasMark) onInherited?.(markFile)
  return shared
}

/**
 * O save que o jogo recebe ao abrir. Quando a gravação caiu para a pasta do usuário e
 * ela ainda não tem save, vale o que está ao lado do executável: é o pendrive travado,
 * que ainda tem o progresso de quando podia gravar. Depois dele vale `sharedUserFolder`,
 * a pasta que os jogos dividiam antes de cada um ter a sua, para o jogo que levou o save de lá.
 * Jogo em pasta não herda nenhuma das duas reservas: a única pasta dele é a que já foi lida.
 * `onInherited` recebe o caminho da marca quando o progresso veio da pasta compartilhada e ela
 * ainda não está marcada, para quem grava marcá-la depois de o save chegar ao disco.
 */
function readSave(folder, besideExecutable, onUnreadable, sharedUserFolder, onInherited) {
  const current = readSaveFile(path.join(folder, SAVE_FILE), onUnreadable)
  if (current !== null) return current
  if (folder === besideExecutable) return EMPTY

  const beside = readSaveFile(path.join(besideExecutable, SAVE_FILE))
  if (beside !== null) return beside
  if (!sharedUserFolder || sharedUserFolder === folder) return EMPTY

  return readSharedSave(sharedUserFolder, folder, onInherited)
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
 * está no disco é copiado à parte antes da primeira gravação por cima dele. Depois de
 * `claimSharedSave`, a primeira gravação que dá certo deixa a marca de save migrado.
 */
function createSaveWriter(folder, delayMs = WRITE_DELAY_MS) {
  const file = folder === null ? null : path.join(folder, SAVE_FILE)
  let pending = null
  let timer = null
  let isUnread = false
  let markToWrite = null

  const markUnread = () => {
    isUnread = true
  }

  const claimSharedSave = (markFile) => {
    markToWrite = markFile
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
      if (markToWrite !== null) {
        // A marca sai só agora, com o progresso herdado já no disco desta pasta: reivindicar na
        // leitura trancava os outros jogos fora de um save que jogo nenhum tinha levado.
        // Uma tentativa por migração, tenha ela dado certo ou não; repetir só encheria o log.
        const markFile = markToWrite
        markToWrite = null
        writeMigratedMark(markFile, folder)
      }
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
    claimSharedSave,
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
function readLatestSave(writer, folder, besideExecutable, sharedUserFolder) {
  const hasFlushed = writer.flush()
  if (folder !== null) {
    return hasFlushed
      ? readSave(
          folder,
          besideExecutable,
          writer.markUnread,
          sharedUserFolder,
          writer.claimSharedSave,
        )
      : writer.pendingText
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
