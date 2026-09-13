const fs = require('node:fs')
const path = require('node:path')

const layout = require('../app/project/layout.json')

/**
 * Onde a casca do jogo acha o arquivo que a página pediu. Fica fora do game-main.cjs para
 * ser testado sem Electron: é a cerca que segura o jogo dentro das próprias pastas.
 */

const DATA_PREFIX = layout.gameDataFolder

/**
 * A mesma cerca do `withinRoot` do project-access.cjs, sensível a maiúsculas: no Windows
 * isso só pode recusar a mais, porque os caminhos nascem todos de `path.resolve`.
 */
function isInside(base, target) {
  const fence = base.endsWith(path.sep) ? base : base + path.sep
  return target.startsWith(fence)
}

/** O arquivo pedido, só se estiver dentro da pasta. Caminho vazio não é arquivo nenhum. */
function findFile(base, relative) {
  if (relative === '') return null

  const target = path.resolve(base, relative)

  // O export do Next grava a página /jogo como jogo.html. Cada candidato é conferido:
  // `${target}.html` de um caminho que termina na própria pasta sairia dela.
  for (const candidate of [target, `${target}.html`, path.join(target, 'index.html')]) {
    if (!isInside(base, candidate)) continue
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return null
}

/** O caminho de uma URL do jogo, sem a barra do começo; null se não der para decodificar. */
function pathFromUrl(pathname) {
  try {
    return decodeURIComponent(pathname).replace(/^\/+/, '')
  } catch {
    return null
  }
}

/** O arquivo de uma URL do jogo: dados quando começa por `dados/`, página no resto. */
function resolveRequest(folders, relative) {
  const [first, ...rest] = relative.split('/')
  return first === DATA_PREFIX
    ? findFile(folders.data, rest.join('/'))
    : findFile(folders.site, relative)
}

module.exports = { DATA_PREFIX, findFile, pathFromUrl, resolveRequest }
