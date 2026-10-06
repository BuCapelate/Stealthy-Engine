import { closeSync, lstatSync, openSync, readSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import layout from '../app/project/layout.json' with { type: 'json' }

import { executableBitFixer } from './linux-executable-bit.mjs'

/**
 * A configuração com que o electron-builder empacota **um** jogo.
 *
 * O que é igual em todo jogo — alvos, instalador, arquivos incluídos — mora no bloco
 * `build` do `package.json`, que o empacotador lê sozinho. O que muda de jogo para jogo
 * sai daqui e vai **por cima** dele: o `getConfig` funde os dois com `deepAssign`, e a
 * configuração passada por opção vence a do `package.json`.
 *
 * **Array não é trocada, é concatenada** (`builder-util-runtime/out/objects.js`, em
 * `assignKey`): repetir aqui uma lista que o `build` já tem — `files`, `win.target`,
 * `linux.target` — somaria as duas em vez de substituir. Por isso este módulo só traz
 * o que o `build` não tem.
 *
 * **Por que o `productName` do jogo não pode ficar só no bloco `build`:** o
 * electron-builder **apaga** esse bloco do `package.json` que vai dentro do pacote
 * (`"build"` está em `ignoredPackageMetadataProperties`,
 * `app-builder-lib/out/fileTransformer.js:59`), e aí o `app.getName()` do jogo cairia no
 * `name` da engine. Quem chega ao app em tempo de execução é o `extraMetadata`, que o
 * empacotador funde no `package.json` empacotado **antes** de limpá-lo.
 *
 * O `package.json` não aparece na lista `files` do `build` porque o empacotador o
 * acrescenta sozinho a qualquer lista que não o tenha (`fileMatcher.js:123`).
 */

const require = createRequire(import.meta.url)
const { unsafeReason } = require('../electron/safe-name.cjs')

/** O `main` do `package.json` é a casca do editor; o jogo empacotado abre pela dele. */
const GAME_MAIN = 'electron/game-main.cjs'

/**
 * O menor lado que o conversor de ícone do electron-builder aceita para gerar o `.ico` do
 * Windows (`app-builder-lib/out/util/iconConverter.js:251`). Menos que isso ele recusa com
 * `ERR_ICON_TOO_SMALL`, em inglês, depois de minutos de empacotamento — e ícone de jogo 2D
 * costuma ser pequeno, então este é o caso comum, e não a borda. O número está repetido aqui
 * de propósito: é a única forma de dizer a quem exporta o que fazer **antes** do build.
 */
const MIN_ICON_SIZE = 256

/**
 * As extensões que o conversor do electron-builder sabe ler (`imageHasExtension`,
 * `iconConverter.js:92`). Nome com outra extensão não resolve nem como caminho absoluto e
 * cai calado no ícone padrão, com um aviso em inglês no meio do empacotamento.
 */
const ICON_EXTENSIONS = ['.png', '.ico', '.svg', '.icns']

/** O que acontece quando o ícone não serve: o jogo sai, só não leva o ícone pedido. */
const DEFAULT_ICON_USED = 'Enquanto isso não for resolvido, o jogo sai com o ícone padrão.'

/** Os primeiros bytes de todo PNG; sem eles o IHDR não está onde a conta o procura. */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/**
 * Os primeiros bytes de um arquivo. Lê um pedaço, e não o arquivo inteiro: o que chega aqui
 * é um asset do projeto, que pode ter vindo de fora, e carregar um "ícone" de 2 GB na
 * memória para ler 24 bytes de cabeçalho travaria a exportação.
 */
function readHead(file, length) {
  const handle = openSync(file, 'r')
  try {
    const buffer = Buffer.alloc(length)
    return buffer.subarray(0, readSync(handle, buffer, 0, length, 0))
  } finally {
    closeSync(handle)
  }
}

/** O maior lado de um PNG, lido do IHDR, ou null quando o arquivo não é um PNG. */
function pngSize(file) {
  // Assinatura de 8 bytes e cabeçalho do IHDR de 8: a largura cai no byte 16 e a altura no 20.
  const head = readHead(file, 24)
  if (head.length < 24 || !head.subarray(0, 8).equals(PNG_SIGNATURE)) return null
  return Math.max(head.readUInt32BE(16), head.readUInt32BE(20))
}

/** O maior lado de um `.ico`, lido do diretório dele, ou null quando o arquivo não é um ICO. */
function icoSize(file) {
  // Cabeçalho do ICO: dois bytes zerados, o tipo 1 e a contagem de imagens.
  const header = readHead(file, 6)
  if (header.length < 6 || header.readUInt16LE(0) !== 0 || header.readUInt16LE(2) !== 1) return null

  const count = header.readUInt16LE(4)
  if (count === 0) return null

  // Cada entrada tem 16 bytes, e o lado gravado como 0 quer dizer 256 — o teto do formato.
  const directory = readHead(file, 6 + count * 16)
  let largest = 0
  for (let i = 0; i < count; i++) {
    const entry = 6 + i * 16
    if (entry + 2 > directory.length) break
    largest = Math.max(largest, directory[entry] || 256, directory[entry + 1] || 256)
  }
  return largest > 0 ? largest : null
}

/**
 * O ícone deste jogo resolvido em caminho de arquivo, e o problema que impede usá-lo.
 *
 * Devolve `{ iconFile, problem }`, e **nunca os dois preenchidos**: com `iconFile` o arquivo
 * serve, com `problem` há uma frase pronta em pt-BR, e os dois nulos é o projeto que não
 * pediu ícone nenhum.
 *
 * **O campo `icon` do `projeto.json` é nome de arquivo, nunca caminho** — o `asSafeName` do
 * `app/project/validate.ts` recusa separador, `..`, caminho absoluto e unidade de disco, de
 * propósito, porque o `projeto.json` passou a ser contrato público. A mesma regra é aplicada
 * aqui de novo, pelo `unsafeReason`, porque esta é a borda de disco: o arquivo pode ter sido
 * editado à mão depois de passar pelo editor, e quem chama é a exportação, não o leitor de
 * projeto.
 *
 * **Problema aqui é aviso, e não recusa.** A validação do formato garante que o *nome* é
 * seguro, não que o arquivo está lá, nem que é imagem, nem que tem tamanho — e nenhuma dessas
 * três impede o jogo de rodar. Parar a exportação por causa do ícone cobraria do autor uma
 * arte terminada para ele poder testar o executável, quando o que se perde é cosmético e o
 * empacotador já sabe cair no ícone padrão. **Mas quem chama tem de mostrar a frase**: cair no
 * padrão calado seria pedir um ícone e receber outro sem explicação.
 */
export function resolveGameIcon(projectDir, icon) {
  if (icon === undefined || icon === null || icon === '') return { iconFile: null, problem: null }

  const field = `o campo "icon" do ${layout.projectFile}`
  const refuse = (sentence) => ({ iconFile: null, problem: `${sentence} ${DEFAULT_ICON_USED}` })

  if (typeof icon !== 'string') {
    return refuse(`${field} deveria ser o nome de um arquivo da pasta ${layout.folders.assets}/.`)
  }

  const reason = unsafeReason(icon)
  if (reason !== null) {
    return refuse(`${field} não serve como nome de arquivo: o nome ${reason}.`)
  }

  const extension = path.extname(icon).toLowerCase()
  if (!ICON_EXTENSIONS.includes(extension)) {
    return refuse(
      `${field} aponta "${icon}", que não tem extensão de imagem que a exportação saiba usar. ` +
        `Use um arquivo ${ICON_EXTENSIONS.join(', ')}.`,
    )
  }

  const file = path.join(path.resolve(projectDir), layout.folders.assets, icon)

  let entry
  try {
    // lstat, e não stat: atalho quebrado "não existe" para o stat, e seguir um atalho levaria
    // ao ícone do jogo o arquivo de outro lugar — o mesmo que a cópia dos assets recusa fazer.
    entry = lstatSync(file)
  } catch (error) {
    if (error.code === 'ENOENT') {
      return refuse(
        `${field} pede o arquivo ${file}, e ele não está lá. Copie o ícone para essa pasta, ` +
          `ou tire o campo "icon" do ${layout.projectFile}.`,
      )
    }
    return refuse(
      `não deu para ler o ícone ${file} (${error.code ?? error.message}). Confira se ele não ` +
        'está preso por outro programa.',
    )
  }

  if (entry.isSymbolicLink()) {
    return refuse(
      `o ícone ${file} é um atalho para outro lugar, e a exportação não segue atalhos. Ponha o ` +
        `arquivo do ícone dentro da pasta ${layout.folders.assets}/.`,
    )
  }
  if (!entry.isFile()) {
    return refuse(`o ícone ${file} não é um arquivo de imagem.`)
  }

  // `.svg` e `.icns` não têm um tamanho só para conferir: o conversor rasteriza o SVG a 1024 e
  // tira os tamanhos de dentro do ICNS, então o piso dos 256 não se aplica a eles.
  if (extension !== '.png' && extension !== '.ico') return { iconFile: file, problem: null }

  let size
  try {
    size = extension === '.png' ? pngSize(file) : icoSize(file)
  } catch (error) {
    return refuse(
      `não deu para ler o ícone ${file} (${error.code ?? error.message}). Confira se ele não ` +
        'está preso por outro programa.',
    )
  }

  if (size === null) {
    return refuse(
      `o ícone ${file} tem a extensão ${extension}, mas o conteúdo dele não é uma imagem ` +
        `${extension === '.png' ? 'PNG' : 'ICO'}. Salve o arquivo no formato que a extensão promete.`,
    )
  }
  if (size < MIN_ICON_SIZE) {
    return refuse(
      `o ícone ${file} tem ${size}x${size} pixels, e o executável do Windows precisa de pelo ` +
        `menos ${MIN_ICON_SIZE}x${MIN_ICON_SIZE}. Salve o ícone num tamanho maior.`,
    )
  }

  return { iconFile: file, problem: null }
}

/**
 * A configuração deste jogo, para ir por cima do bloco `build` do `package.json`.
 *
 * `identity` é o que `gameIdentity` devolve. `siteDir` é a pasta do site já filtrado e
 * `dataDir` a pasta de dados, as duas montadas pelo `build-export`; elas entram em
 * `resources` com os nomes do `layout.json`, que é onde `electron/game-main.cjs` as
 * procura quando `app.isPackaged`. `outDir` é onde o instalador e a pasta saem.
 *
 * `iconFile` é o caminho que `resolveGameIcon` devolveu, e vem vazio — `null` ou ausente —
 * para o jogo que não tem ícone próprio. Ele vai na chave de **cima**, e não em `win` nem em
 * `linux`, porque o empacotador lê o ícone da plataforma e usa o da configuração como reserva
 * (`platformPackager.js:651`): uma chave serve aos dois alvos.
 *
 * O `name` vai no `extraMetadata` porque **três coisas saem dele**, e todas dividiriam
 * jogo com jogo se ficassem no `stealthy-engine`: a pasta onde o instalador do Windows
 * grava (`APP_PACKAGE_NAME`, `app-builder-lib/out/targets/nsis/NsisTarget.js:171`), o
 * nome do `.tar.gz` do Linux e o executável de dentro dele.
 *
 * @param {{ identity: { appId: string, productName: string, id: string }, siteDir: string,
 *   dataDir: string, outDir: string, iconFile?: string | null }} game
 */
export function gameBuilderConfig({ identity, siteDir, dataDir, outDir, iconFile = null }) {
  const { appId, productName, id } = identity

  // O nome do executável do Linux é dito uma vez e usado duas: no empacotamento e no
  // conserto da permissão dele. Divergindo, o conserto procuraria um arquivo que não existe.
  const executableName = id

  return {
    appId,
    productName,
    // A chave **ausente** é o que faz o empacotador cair no ícone padrão do Electron
    // (`platformPackager.js:655`). Um `icon: null` escrito à toa seria fundido por cima de um
    // ícone que o bloco `build` venha a ter, e aí a reserva passaria a apagar a configuração.
    ...(iconFile ? { icon: path.resolve(iconFile) } : {}),
    extraMetadata: { name: id, productName, main: GAME_MAIN },
    directories: { output: path.resolve(outDir) },
    extraResources: [
      { from: path.resolve(siteDir), to: layout.gameSiteFolder },
      { from: path.resolve(dataDir), to: layout.gameDataFolder },
    ],
    // O executável do Linux cai no `name` quando ninguém diz qual é o dele
    // (`linuxPackager.js:16`), e o `name` já é o `id` aqui em cima. Dito à parte, o nome
    // do arquivo que quem baixa clica deixa de depender de um campo posto por outro motivo.
    linux: { executableName },
    // O `.tar.gz` sai do Windows, onde o bit de execução não existe: sem este gancho, o
    // executável chega a quem baixa com 0o644 e o jogo não abre sem um `chmod +x`.
    afterAllArtifactBuild: executableBitFixer({ executableName }),
  }
}
