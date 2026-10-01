import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'

/**
 * A permissão de execução dentro do `.tar.gz` do Linux, posta a partir do Windows.
 *
 * **O NTFS não guarda esse bit.** O `fs.stat` do Windows devolve 0o666 para qualquer
 * arquivo gravável, e o `chmod` do Node ali só liga e desliga o "somente leitura". Quem
 * escreve o pacote é o `node-tar`, e ele grava no cabeçalho o modo que o disco deu, já
 * passado pelo modo portável (`tar/dist/commonjs/mode-fix.js`): `(0o666 | 0o600) & ~0o22`
 * = **0o644** para todo arquivo. Pasta ele conserta sozinho, acrescentando o bit de
 * travessia; arquivo, não.
 *
 * O pacote sai então com o executável do jogo sem permissão de execução. Quem baixa no
 * Linux vê "Permission denied" e precisa de um `chmod +x` que ninguém avisou — e nada no
 * Windows reclama, porque no Windows esse bit não existe.
 *
 * Por isso o conserto é no pacote pronto: reescrever o campo de modo do cabeçalho tar de
 * cada arquivo que o Linux executa. São 8 bytes por arquivo, mais a soma de conferência do
 * cabeçalho; o resto do pacote sai byte a byte igual ao que o empacotador escreveu.
 *
 * **O campo de modo do cabeçalho é a palavra final.** O `node-tar` escreve um cabeçalho
 * estendido (pax) na frente de arquivo de caminho longo, mas o `Pax` dele nem lê o modo da
 * entrada (`tar/dist/commonjs/pax.js`, no construtor) — então não há um segundo lugar
 * dizendo outra coisa.
 */

/** Tudo no tar é medido em blocos deste tamanho, tanto cabeçalho quanto conteúdo. */
const BLOCK_SIZE = 512

// Os campos do cabeçalho ustar que este módulo lê ou escreve, em bytes a partir do bloco.
const NAME_FIELD = { offset: 0, size: 100 }
const MODE_FIELD = { offset: 100, size: 8 }
const SIZE_FIELD = { offset: 124, size: 12 }
const CHECKSUM_FIELD = { offset: 148, size: 8 }
const PREFIX_FIELD = { offset: 345, size: 155 }
const TYPE_OFFSET = 156

/** Leitura, escrita e execução para o dono; leitura e execução para o resto. */
export const EXECUTABLE_MODE = 0o755

/**
 * Os programas que o Electron do Linux executa além do executável do jogo. As bibliotecas
 * `.so` ficam de fora de propósito: elas são carregadas por `dlopen`, que pede permissão de
 * leitura e não de execução, e é assim que as distribuições as entregam.
 */
export const ELECTRON_PROGRAMS = ['chrome-sandbox', 'chrome_crashpad_handler']

/** A pasta do conteúdo do jogo dentro do pacote: nada ali dentro é executado. */
const CONTENT_FOLDER = 'resources'

/** A extensão do pacote do Linux, que é o único artefato que este conserto toca. */
export const LINUX_ARCHIVE = '.tar.gz'

/** O texto de um campo do cabeçalho, que termina no primeiro nulo. */
function readString(block, field) {
  const raw = block.subarray(field.offset, field.offset + field.size).toString('utf8')
  const end = raw.indexOf('\0')
  return end === -1 ? raw : raw.slice(0, end)
}

/** O número de um campo do cabeçalho, em octal, ou null quando o campo não é um número. */
function readOctal(block, field) {
  const text = readString(block, field).trim()
  if (text === '') return 0

  const value = Number.parseInt(text, 8)
  return Number.isNaN(value) ? null : value
}

/**
 * Escreve um número no formato do campo ustar: dígitos octais preenchidos com zero, um
 * espaço e um nulo. É a mesma forma que o `node-tar` grava, e mudá-la faria o `tar` do
 * Linux ler outro número no lugar.
 */
function writeOctal(block, field, value) {
  const digits = value.toString(8).padStart(field.size - 2, '0')
  block.write(`${digits} \0`, field.offset, field.size, 'ascii')
}

/**
 * A soma de conferência do bloco, com o próprio campo dela contado como espaços. É a regra
 * do formato: sem recalculá-la depois de mexer no modo, o `tar` do Linux recusa o pacote
 * inteiro com "checksum error".
 */
function checksumOf(block) {
  let sum = 0
  for (let index = 0; index < BLOCK_SIZE; index += 1) {
    const isChecksumField =
      index >= CHECKSUM_FIELD.offset && index < CHECKSUM_FIELD.offset + CHECKSUM_FIELD.size
    sum += isChecksumField ? 0x20 : block[index]
  }
  return sum
}

/** O fim do arquivo são blocos zerados; o primeiro deles encerra a caminhada. */
function isEmpty(block) {
  for (const byte of block) {
    if (byte !== 0) return false
  }
  return true
}

/** O caminho da entrada, que o ustar parte em prefixo e nome quando não cabe em 100 bytes. */
function entryName(block) {
  const name = readString(block, NAME_FIELD)
  const prefix = readString(block, PREFIX_FIELD)
  return prefix === '' ? name : `${prefix}/${name}`
}

/** O caminho que um cabeçalho estendido declara, no formato `<tamanho> path=<valor>`. */
function extendedPath(body) {
  const match = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))
  return match === null ? null : match[1]
}

/**
 * Esta entrada do pacote precisa de permissão de execução? Só o executável do jogo e os
 * programas que o Electron dispara, e nenhum deles mora na pasta de conteúdo — um arquivo
 * de dados com o nome do executável não ganha o bit por coincidência de nome.
 */
export function needsExecutableBit(entry, executableName) {
  const parts = entry.split('/').filter((part) => part !== '' && part !== '.')
  if (parts.includes(CONTENT_FOLDER)) return false

  const name = parts[parts.length - 1]
  if (name === undefined) return false
  return name === executableName || ELECTRON_PROGRAMS.includes(name)
}

/**
 * Põe a permissão de execução nos cabeçalhos do tar já descompactado, no lugar. Devolve os
 * caminhos consertados e o problema que interrompeu a caminhada, ou null quando ela chegou
 * ao fim.
 */
export function setExecutableBits(archive, executableName) {
  const fixed = []
  let declaredPath = null
  let offset = 0

  while (offset + BLOCK_SIZE <= archive.length) {
    const block = archive.subarray(offset, offset + BLOCK_SIZE)
    if (isEmpty(block)) break

    const size = readOctal(block, SIZE_FIELD)
    if (size === null) return { fixed, problem: `o cabeçalho no byte ${offset} está ilegível` }

    const body = Math.ceil(size / BLOCK_SIZE) * BLOCK_SIZE
    const type = String.fromCharCode(block[TYPE_OFFSET])

    if (type === 'x') {
      declaredPath = extendedPath(archive.subarray(offset + BLOCK_SIZE, offset + BLOCK_SIZE + size))
    } else if (type !== 'g') {
      const name = declaredPath ?? entryName(block)
      declaredPath = null

      // Tipo nulo é o arquivo comum do tar antigo; '0' é o do ustar. Pasta, atalho e link
      // não entram: o bit de pasta o `node-tar` já põe, e os outros não têm modo próprio.
      if ((type === '0' || type === '\0') && needsExecutableBit(name, executableName)) {
        writeOctal(block, MODE_FIELD, EXECUTABLE_MODE)
        // Depois do modo, nunca antes: a soma cobre o bloco todo, inclusive o que acabou
        // de ser escrito.
        writeOctal(block, CHECKSUM_FIELD, checksumOf(block))
        fixed.push(name)
      }
    }

    offset += BLOCK_SIZE + body
  }

  return { fixed, problem: null }
}

/**
 * Põe a permissão de execução dentro do `.tar.gz` já gravado. Devolve os caminhos
 * consertados e os problemas; com algum problema, o pacote fica como estava.
 *
 * **Não achar o executável é problema, e não silêncio.** É o defeito que este módulo existe
 * para evitar: o pacote sairia inteiro, do tamanho certo, e só não rodaria na máquina de
 * quem baixou — onde ninguém tem como descobrir o porquê.
 */
export function fixExecutableBits(archivePath, { executableName }) {
  let archive
  try {
    archive = gunzipSync(readFileSync(archivePath))
  } catch (error) {
    return {
      fixed: [],
      problems: [`não deu para abrir o pacote ${archivePath} (${error.code ?? error.message}).`],
    }
  }

  const { fixed, problem } = setExecutableBits(archive, executableName)
  if (problem !== null) return { fixed, problems: [`o pacote ${archivePath} não é um tar válido: ${problem}.`] }

  const foundExecutable = fixed.some(
    (entry) => entry === executableName || entry.endsWith(`/${executableName}`),
  )
  if (!foundExecutable) {
    return {
      fixed,
      problems: [
        `o pacote ${archivePath} não tem o executável ${executableName}, e ninguém ganhou permissão de execução.`,
      ],
    }
  }

  // Grava ao lado e só então troca: pacote de centenas de megabytes interrompido no meio da
  // gravação deixaria no lugar do bom um arquivo que descompacta pela metade.
  const partial = `${archivePath}.parcial`
  try {
    writeFileSync(partial, gzipSync(archive, { level: 9 }))
    renameSync(partial, archivePath)
  } catch (error) {
    rmSync(partial, { force: true })
    return {
      fixed,
      problems: [`não deu para regravar o pacote ${archivePath} (${error.code ?? error.message}).`],
    }
  }

  return { fixed, problems: [] }
}

/**
 * O gancho que o electron-builder chama com os artefatos prontos. Ele conserta cada
 * `.tar.gz` e **derruba o empacotamento** se algum não puder ser consertado: pacote do
 * Linux que não roda é pior calado do que quebrado, porque só aparece na máquina de terceiro.
 */
export function executableBitFixer({ executableName }) {
  return (buildResult) => {
    for (const file of buildResult.artifactPaths) {
      if (!file.endsWith(LINUX_ARCHIVE)) continue

      const { problems } = fixExecutableBits(file, { executableName })
      if (problems.length > 0) throw new Error(problems.join(' '))
    }

    // O gancho pode devolver artefatos novos para publicar; este não cria nenhum.
    return []
  }
}
