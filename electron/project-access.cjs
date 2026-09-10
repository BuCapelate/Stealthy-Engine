const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const { unsafeReason } = require('./safe-name.cjs')

/**
 * O guarda da pasta do projeto. Tudo que o editor pede para o disco passa por aqui,
 * e nada fora da raiz aberta e servido.
 *
 * A regra vive no processo de sistema de proposito: o editor executa scripts que vem
 * dentro de projetos baixados, entao a fronteira nao pode depender do renderer se comportar.
 */

let root = null

/** A raiz aberta agora, ou null. */
function currentRoot() {
  return root
}

/** Troca a raiz. O caminho passa por realpath, para link simbolico nao virar atalho para fora. */
async function openRoot(chosen) {
  root = await fs.realpath(chosen)
  return root
}

/** Fecha o projeto. Depois disto nada mais e lido nem gravado. */
function closeRoot() {
  root = null
}

function withinRoot(target) {
  if (target === root) return true
  const fence = root.endsWith(path.sep) ? root : root + path.sep
  return target.startsWith(fence)
}

/**
 * Recusa nomes que o sistema de arquivos interpreta de um jeito e a gente de outro.
 * A regra e a mesma que o leitor de projeto aplica, e mora em safe-name.cjs.
 * Os segmentos "." e ".." passam aqui: quem julga eles e a conferencia contra a raiz.
 */
function checkSegments(relative) {
  for (const segment of relative.split(/[\\/]+/)) {
    if (segment === '' || segment === '.' || segment === '..') continue

    const reason = unsafeReason(segment)
    if (reason !== null) {
      throw new Error(`O nome "${segment}" ${reason}.`)
    }
  }
}

/** A entrada existe no disco, mesmo que seja um link apontando para o nada? */
async function entryExists(target) {
  try {
    await fs.lstat(target)
    return true
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

/**
 * Sobe ate o ancestral que ja existe, resolve os links dele e recola o que faltava.
 *
 * Resolver so o alvo nao basta: gravar um arquivo que ainda nao existe atraves de uma
 * juncao de diretorio daria ENOENT no realpath e escaparia da raiz na hora de abrir.
 */
async function realResolve(target) {
  const missing = []
  let probe = target

  for (;;) {
    try {
      probe = await fs.realpath(probe)
      break
    } catch (error) {
      if (error.code === 'ENOTDIR') {
        throw new Error('Um pedaco do caminho e arquivo, nao pasta.')
      }
      if (error.code === 'ELOOP') {
        throw new Error('O caminho tem uma volta de links que nao termina.')
      }
      if (error.code !== 'ENOENT') throw error

      // ENOENT tambem vem de link quebrado. Tratar isso como "ainda nao existe" faria
      // a gravacao seguir o link e cair fora da raiz: e o zip slip por symlink.
      if (await entryExists(probe)) {
        throw new Error('Caminho fora da pasta do projeto.')
      }

      const parent = path.dirname(probe)
      if (parent === probe) {
        throw new Error('Caminho fora da pasta do projeto.')
      }
      missing.unshift(path.basename(probe))
      probe = parent
    }
  }

  return missing.length === 0 ? probe : path.resolve(probe, ...missing)
}

/** Resolve um caminho relativo dentro da raiz, ou recusa. */
async function resolveInside(relative) {
  if (root === null) {
    throw new Error('Nenhum projeto aberto.')
  }
  if (typeof relative !== 'string' || relative === '') {
    throw new Error('Caminho vazio.')
  }
  if (path.isAbsolute(relative)) {
    throw new Error('Use caminho relativo a pasta do projeto.')
  }

  checkSegments(relative)

  const target = path.resolve(root, relative)
  if (!withinRoot(target)) {
    throw new Error('Caminho fora da pasta do projeto.')
  }

  const real = await realResolve(target)
  if (!withinRoot(real)) {
    throw new Error('Caminho fora da pasta do projeto.')
  }

  return real
}

/**
 * Traduz o erro do sistema para pt-BR. Esta e a borda do editor com o disco, e o texto
 * chega ao usuario: deixar o erro cru do Node passar entregaria uma frase em ingles.
 */
function translate(error, relative) {
  const texts = {
    ENOENT: `O arquivo "${relative}" nao existe no projeto.`,
    ENOTDIR: 'Um pedaco do caminho e arquivo, nao pasta.',
    EISDIR: 'Esse caminho e uma pasta, nao um arquivo.',
    ELOOP: 'O caminho tem uma volta de links que nao termina.',
    EACCES: 'O sistema nao deu permissao para esse arquivo.',
    EPERM: 'O sistema nao deu permissao para esse arquivo.',
  }

  const text = texts[error.code]
  return text === undefined ? error : new Error(text)
}

async function readFile(relative) {
  const target = await resolveInside(relative)
  try {
    return await fs.readFile(target, 'utf8')
  } catch (error) {
    throw translate(error, relative)
  }
}

async function writeFile(relative, contents) {
  if (typeof contents !== 'string') {
    throw new Error('So gravamos texto por aqui.')
  }

  // resolveInside ja devolve caminho real dentro da raiz, entao a pasta dele tambem esta.
  const target = await resolveInside(relative)
  try {
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, contents, 'utf8')
  } catch (error) {
    throw translate(error, relative)
  }
}

/** Lista os nomes de arquivo de uma pasta do projeto. Pasta ausente devolve lista vazia. */
async function list(relative) {
  try {
    const entries = await fs.readdir(await resolveInside(relative), { withFileTypes: true })
    return entries.filter((entry) => entry.isFile()).map((entry) => entry.name)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

/** O caminho de arquivo que o protocolo de assets serve, ja conferido contra a raiz. */
async function assetFileUrl(relative) {
  return pathToFileURL(await resolveInside(relative)).toString()
}

module.exports = {
  currentRoot,
  openRoot,
  closeRoot,
  resolveInside,
  readFile,
  writeFile,
  list,
  assetFileUrl,
}
