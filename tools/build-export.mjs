import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import layout from '../app/project/layout.json' with { type: 'json' }

import { buildGameData, outputProblem } from './build-game.mjs'

/**
 * Monta a pasta do jogo exportado: o site estático do `next build`, sem o que é só do
 * editor, e ao lado dele os dados do projeto. É a pasta que o empacotador leva para
 * `resources`, e é onde a casca do jogo procura as páginas e os dados ao abrir.
 *
 * Uso: node tools/build-export.mjs <pasta do projeto> <pasta de saída> [pasta do site]
 */

const require = createRequire(import.meta.url)
// A mesma regra que a casca usa para achar uma página: se ela não achar a página inicial na
// pasta montada, o jogo abriria num 404 e ninguém saberia por quê.
const { findFile } = require('../electron/game-files.cjs')

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Onde o `next build` deixa o site estático deste repositório. */
export const SITE_SOURCE = path.join(ROOT, 'out')

/**
 * O que é só do editor e não entra no jogo: 24 dos 30 MB do `out/`, medidos no PL-4-10 §4.
 * `monaco`, `blockly` e `types` são pastas de `public/` que o Next copia verbatim; `editor`,
 * `exemplo` e `_not-found` são telas da engine. O `_next` fica, com os 5,2 MB que divide com
 * as telas do jogo: separá-lo exige analisar pedaço por pedaço e mexer na configuração do Next.
 *
 * `index` e `404` entraram depois, e por defeito achado na auditoria do PL-4-10: a tela inicial
 * é a de desenvolvimento da engine — fala das fases do projeto e tem um botão para `/exemplo`,
 * rota que esta mesma montagem remove —, e a casca deixa navegar para qualquer caminho do host,
 * então ela viajava dentro do jogo distribuído e abria com link quebrado. O `404.html` do Next
 * sai junto porque ninguém o usa: quem responde o que não existe é o protocolo da casca, com a
 * frase dele.
 */
export const EDITOR_ONLY = ['monaco', 'blockly', 'types', 'editor', 'exemplo', '_not-found', 'index', '404']

/**
 * A entrada da raiz do site é só do editor? Cada tela sai do Next em três: a pasta `editor/`,
 * o `editor.html` e o `editor.txt` ao lado dela — tirar só a pasta deixaria a tela inteira.
 *
 * O `__next.*` da raiz sai pelo mesmo motivo, e por defeito achado na auditoria. São os payloads
 * que o roteador do Next busca sozinho, e os da raiz são da rota `/`, a tela de desenvolvimento
 * da engine: levam o texto dela e o link para `/exemplo`, rota que esta montagem remove. Como a
 * casca deixa navegar para qualquer caminho do host e serve qualquer arquivo de dentro da pasta,
 * `stealthy-game://jogo/__next._full.txt` entregava esse texto a quem joga.
 *
 * Os payloads da página do jogo ficam: estão em `jogo/__next.*`, onde este filtro não chega, e o
 * `jogo/__next._tree.txt` descreve a árvore da raiz até a página sem pedir arquivo da raiz.
 */
export function isEditorOnly(name) {
  const entry = name.toLowerCase()
  return entry.startsWith('__next.') || EDITOR_ONLY.includes(entry.replace(/\.(html|txt)$/, ''))
}

/** A entrada é um atalho, mesmo quebrado? Junção de pasta no Windows também conta. */
function isLink(target) {
  try {
    return lstatSync(target).isSymbolicLink()
  } catch {
    return false
  }
}

/**
 * Copia uma árvore de arquivos. Atalho não é seguido: o `out/` é gerado aqui, mas um atalho
 * dentro dele levaria arquivo de fora para dentro do jogo distribuído, e quem recebe o jogo
 * não tem como saber o que veio junto.
 *
 * `skip` vale só na raiz, que é onde moram as telas e as pastas de `public/`: uma pasta
 * chamada `editor` lá dentro do `_next` é outra coisa, e tirá-la quebraria o que sobrou.
 */
function copyTree(from, to, skip) {
  mkdirSync(to, { recursive: true })

  for (const name of readdirSync(from)) {
    if (skip !== undefined && skip(name)) continue

    const source = path.join(from, name)
    const entry = lstatSync(source)
    if (entry.isSymbolicLink()) continue

    if (entry.isDirectory()) copyTree(source, path.join(to, name), undefined)
    else if (entry.isFile()) copyFileSync(source, path.join(to, name))
  }
}

/**
 * Por que a pasta do site não serve de origem, ou null quando serve. Sem esta conferência,
 * um `out/` de outra coisa — ou o de antes do primeiro build — produziria um jogo que
 * empacota, instala, abre e mostra "arquivo não encontrado".
 */
function siteProblem(site) {
  if (!existsSync(site)) {
    return `o site do jogo não está em ${site}. Rode o build do Next antes de exportar.`
  }
  if (!lstatSync(site).isDirectory()) return `o site do jogo, em ${site}, é um arquivo e não uma pasta.`
  if (findFile(site, layout.gamePage) === null) {
    return `${site} não tem a página ${layout.gamePage} do jogo, então não é a saída de um build do Next.`
  }
  return null
}

/**
 * Por que a pasta do site da saída não pode ser apagada e montada de novo, ou null quando pode.
 * É a mesma regra que o `outputProblem` aplica à pasta dos dados, e é por isso que ele é quem
 * responde: só se apaga pasta que não existe, está vazia, ou carrega a nossa marca dentro.
 *
 * A marca da raiz não serve para isto. Ela diz que a pasta de saída é de uma exportação nossa,
 * inclusive de uma que parou no meio — e o que o usuário puser dentro dessa pasta depois de ler
 * o erro continua sendo dele. Sem esta conferência, uma `site` feita pelo usuário era apagada
 * em silêncio na exportação seguinte (achado da auditoria do PL-4-10).
 */
function siteTargetProblem(projectDir, siteTarget) {
  // O atalho vem antes do `outputProblem`, que resolve o atalho e passaria a falar do outro
  // lado — o lugar que justamente não pode ser apagado nem ser chamado de pasta de saída.
  if (isLink(siteTarget)) {
    return `${siteTarget} é um atalho para outro lugar, e a exportação não apaga o que está do outro lado.`
  }
  return outputProblem(projectDir, siteTarget)
}

/**
 * Monta a pasta do jogo exportado. Devolve os problemas; com algum, nada é apagado.
 *
 * `semearId` passa direto para `buildGameData`, que é quem grava a identidade de volta no
 * `projeto.json` do usuário — e é a única escrita fora da pasta de saída.
 *
 * Da pasta de saída, esta função apaga duas coisas, e só elas: a pasta do site e a dos dados.
 * Cada uma passa pela regra do `outputProblem` por conta própria — não existe, está vazia, ou
 * tem a nossa marca dentro —, e é por isso que cada uma leva a marca dentro dela. O resto do
 * que estiver na pasta de saída fica onde está.
 */
export function buildExportFolder(projectDir, exportDir, { siteDir = SITE_SOURCE, semearId = true } = {}) {
  const site = path.resolve(siteDir)
  const target = path.resolve(exportDir)

  const problems = []
  const source = siteProblem(site)
  if (source !== null) problems.push(source)

  const output = outputProblem(projectDir, target)
  if (output !== null) problems.push(output)

  // A pasta do site é conferida aqui, antes de qualquer escrita, e não na hora de apagá-la: a
  // montagem dos dados já destrói e refaz a pasta deles, e descobrir o problema depois disso
  // deixaria a saída pela metade.
  const siteTarget = path.join(target, layout.gameSiteFolder)
  const reuse = siteTargetProblem(projectDir, siteTarget)
  if (reuse !== null) problems.push(reuse)

  if (problems.length > 0) return { problems }

  // A marca vai antes da primeira cópia: montagem que parar no meio deixa a pasta reconhecível,
  // e a próxima exportação a substitui em vez de recusar uma pasta que ela mesma deixou.
  try {
    mkdirSync(target, { recursive: true })
    writeFileSync(path.join(target, layout.exportMarker), '')
  } catch (error) {
    return { problems: [`não deu para preparar a pasta ${target} (${error.code ?? error.message}).`] }
  }

  // Os dados primeiro: é o passo que pode achar erro no projeto do usuário, e achá-lo antes de
  // copiar o site poupa 6 MB de cópia para uma exportação que não ia sair.
  const data = buildGameData(projectDir, path.join(target, layout.gameDataFolder), { semearId })
  if (data.problems.length > 0) return data

  try {
    rmSync(siteTarget, { recursive: true, force: true })
    mkdirSync(siteTarget, { recursive: true })
    // A marca da pasta do site vai antes da cópia, pelo mesmo motivo da marca da raiz e da
    // pasta dos dados: é ela que autoriza a próxima montagem a substituir esta pasta, e uma
    // cópia interrompida sem ela viraria uma pasta que a exportação seguinte não pode apagar.
    writeFileSync(path.join(siteTarget, layout.exportMarker), '')
    copyTree(site, siteTarget, isEditorOnly)
  } catch (error) {
    return {
      problems: [`não deu para copiar o site de ${site} para ${siteTarget} (${error.code ?? error.message}).`],
    }
  }

  return { problems: [] }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [projectDir, exportDir, siteDir] = process.argv.slice(2)
  if (!projectDir || !exportDir) {
    console.error('Uso: node tools/build-export.mjs <pasta do projeto> <pasta de saída> [pasta do site]')
    process.exit(1)
  }

  const { problems } = buildExportFolder(projectDir, exportDir, siteDir ? { siteDir } : {})
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem)
    process.exit(1)
  }
  console.log(`Jogo montado em ${path.resolve(exportDir)}.`)
}
