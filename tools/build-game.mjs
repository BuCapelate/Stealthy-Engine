import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'

import compilerOptions from '../app/project/compilerOptions.json' with { type: 'json' }
import layout from '../app/project/layout.json' with { type: 'json' }

/**
 * Monta a pasta de dados de um jogo exportado a partir da pasta do projeto: o
 * `projeto.json`, as cenas e os assets, copiados, e os scripts já compilados para
 * JavaScript, no `jogo.json`. É o que o jogo lê ao abrir, sem compilador nenhum.
 *
 * O projeto pode ter vindo de fora, e a saída é apagada antes de montar. Por isso tudo
 * é conferido antes de tocar no disco: atalhos, nomes, scripts e a própria saída.
 *
 * Uso: node tools/build-game.mjs <pasta do projeto> <pasta de saída>
 */

const require = createRequire(import.meta.url)
const { unsafeReason } = require('../electron/safe-name.cjs')

const FOLDERS = layout.folders
const isWindows = process.platform === 'win32'

/** A mensagem do compilador sai em pt-BR, como no editor. */
function translateCompiler() {
  // API interna do compilador, a mesma que o compile.ts usa: sumindo, a mensagem só
  // volta a sair em inglês.
  const translate = ts.setLocalizedDiagnosticMessages
  if (typeof translate !== 'function') return

  const compilerFolder = path.dirname(fileURLToPath(import.meta.resolve('typescript')))
  const messages = path.join(compilerFolder, 'pt-br', 'diagnosticMessages.generated.json')
  if (existsSync(messages)) translate(JSON.parse(readFileSync(messages, 'utf8')))
}

/** No Windows maiúscula e minúscula são o mesmo caminho. */
function comparable(target) {
  return isWindows ? target.toLowerCase() : target
}

/**
 * O alvo está dentro da pasta, sem ser ela? A cerca do `withinRoot` do project-access.cjs,
 * mas sem diferenciar maiúsculas no Windows: aqui recusar a menos apagaria o projeto.
 */
function isInside(base, target) {
  const fence = base.endsWith(path.sep) ? base : base + path.sep
  return comparable(target).startsWith(comparable(fence))
}

/**
 * O caminho real, mesmo que o fim dele ainda não exista: resolve os atalhos do pedaço
 * que existe e recola o resto. Sem isso, uma saída atrás de um atalho escaparia da conta.
 * Devolve null quando não dá para resolver: disco que não existe ou atalho quebrado.
 */
function realPath(target) {
  const missing = []
  let probe = path.resolve(target)

  // lstat, e não existsSync: um atalho quebrado "não existe" para o existsSync, e subir
  // por cima dele deixaria de fora justamente o pedaço que leva a outro lugar.
  while (!entryExists(probe)) {
    const parent = path.dirname(probe)
    if (parent === probe) return null
    missing.unshift(path.basename(probe))
    probe = parent
  }

  try {
    return path.join(realpathSync.native(probe), ...missing)
  } catch {
    return null
  }
}

function entryExists(target) {
  try {
    lstatSync(target)
    return true
  } catch {
    return false
  }
}

/**
 * Os arquivos de uma pasta do projeto, conferidos. Atalho não é seguido: um projeto
 * baixado com `assets/x.png` apontando para fora levaria o arquivo de lá para dentro do
 * jogo distribuído, e a cerca do editor recusa o mesmo atalho.
 */
function filesIn(projectDir, folder, problems) {
  const dir = path.join(projectDir, folder)
  if (!existsSync(dir) && !isLink(dir)) return []

  if (isLink(dir)) {
    problems.push(`${folder}/ é um atalho para outro lugar, e a exportação não segue atalhos.`)
    return []
  }
  if (!lstatSync(dir).isDirectory()) {
    problems.push(`${folder} deveria ser uma pasta.`)
    return []
  }

  const names = []
  for (const name of readdirSync(dir)) {
    const entry = path.join(dir, name)

    if (isLink(entry)) {
      problems.push(`${folder}/${name} é um atalho para outro lugar, e a exportação não segue atalhos.`)
      continue
    }
    if (!lstatSync(entry).isFile()) continue

    // A mesma regra que o jogo aplica ao abrir: recusar aqui evita exportar um jogo
    // que não abre.
    const reason = unsafeReason(name)
    if (reason !== null) {
      problems.push(`${folder}/${name}: o nome ${reason}.`)
      continue
    }

    names.push(name)
  }
  return names
}

/** A entrada é um atalho, mesmo quebrado? Junção de pasta no Windows também conta. */
function isLink(target) {
  try {
    return lstatSync(target).isSymbolicLink()
  } catch {
    return false
  }
}

function compilerOptionsOrThrow() {
  const converted = ts.convertCompilerOptionsFromJson(compilerOptions, '')
  if (converted.errors.length > 0) {
    const reason = ts.flattenDiagnosticMessageText(converted.errors[0].messageText, ' ')
    throw new Error(`app/project/compilerOptions.json: ${reason}`)
  }
  return converted.options
}

function compileScripts(projectDir, names, problems) {
  const options = compilerOptionsOrThrow()
  const scripts = []

  for (const name of names) {
    const lowered = name.toLowerCase()
    if (!lowered.endsWith('.ts') || lowered.endsWith('.d.ts')) continue

    const file = `${FOLDERS.scripts}/${name}`
    const output = ts.transpileModule(readFileSync(path.join(projectDir, FOLDERS.scripts, name), 'utf8'), {
      compilerOptions: options,
      fileName: file,
      reportDiagnostics: true,
    })

    for (const diagnostic of output.diagnostics ?? []) {
      const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')
      const line =
        diagnostic.file && diagnostic.start !== undefined
          ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1
          : 1
      problems.push(`${file}, linha ${line}: ${message}`)
    }

    scripts.push({ file, code: output.outputText })
  }

  return scripts
}

/**
 * Por que a saída não pode ser apagada e montada de novo, ou null quando pode. Só se
 * apaga pasta que não existe, vazia, ou marcada por uma exportação anterior: escolher a
 * pasta errada numa caixa de diálogo não pode custar os documentos de ninguém.
 */
export function outputProblem(projectDir, dataDir) {
  const project = realPath(projectDir)
  const data = realPath(dataDir)

  if (project === null) return `a pasta do projeto ${path.resolve(projectDir)} não pôde ser lida.`
  if (data === null) {
    return `a saída ${path.resolve(dataDir)} fica num disco que não existe ou atrás de um atalho quebrado.`
  }

  if (comparable(data) === comparable(project)) {
    return `a saída ${data} é a própria pasta do projeto.`
  }
  if (isInside(project, data)) {
    return `a saída ${data} fica dentro da pasta do projeto, e montá-la apagaria arquivos dele.`
  }
  if (isInside(data, project)) {
    return `a saída ${data} contém a pasta do projeto, e montá-la apagaria o projeto.`
  }

  if (!existsSync(data)) return null
  if (!lstatSync(data).isDirectory()) return `a saída ${data} é um arquivo, e não uma pasta.`

  // A marca, e não o jogo.json: "jogo.json" é um nome comum demais para autorizar apagar.
  const entries = readdirSync(data)
  if (entries.length === 0 || entries.includes(layout.exportMarker)) return null

  return `a saída ${data} já tem arquivos e não é uma exportação anterior. Escolha uma pasta vazia, ou apague esta se ela sobrou de uma exportação que parou no meio.`
}

/** Monta a pasta de dados. Devolve os problemas; com algum, nada é apagado nem gravado. */
export function buildGameData(projectDir, dataDir) {
  const project = path.resolve(projectDir)
  const projectFile = path.join(project, layout.projectFile)

  if (!existsSync(projectFile) || isLink(projectFile)) {
    return { problems: [`${project} não tem ${layout.projectFile}: não é uma pasta de projeto.`] }
  }

  const problems = []
  const scenes = filesIn(project, FOLDERS.scenes, problems)
  const assets = filesIn(project, FOLDERS.assets, problems)
  const scriptNames = filesIn(project, FOLDERS.scripts, problems)

  translateCompiler()
  const scripts = compileScripts(project, scriptNames, problems)

  const output = outputProblem(project, dataDir)
  if (output !== null) problems.push(output)

  if (problems.length > 0) return { problems }

  const data = path.resolve(dataDir)
  rmSync(data, { recursive: true, force: true })
  mkdirSync(data, { recursive: true })

  // A marca vai antes de tudo: se a cópia parar no meio, a próxima montagem ainda
  // reconhece a pasta como sua e pode apagá-la.
  writeFileSync(path.join(data, layout.exportMarker), '')

  copyFileSync(projectFile, path.join(data, layout.projectFile))

  for (const [folder, names] of [
    [FOLDERS.scenes, scenes],
    [FOLDERS.assets, assets],
  ]) {
    if (names.length === 0) continue
    mkdirSync(path.join(data, folder))
    for (const name of names) copyFileSync(path.join(project, folder, name), path.join(data, folder, name))
  }

  writeFileSync(path.join(data, layout.gameManifest), JSON.stringify({ scripts, assets }))
  return { problems: [] }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [projectDir, dataDir] = process.argv.slice(2)
  if (!projectDir || !dataDir) {
    console.error('Uso: node tools/build-game.mjs <pasta do projeto> <pasta de saída>')
    process.exit(1)
  }

  const { problems } = buildGameData(projectDir, dataDir)
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem)
    process.exit(1)
  }
  console.log(`Dados do jogo em ${path.resolve(dataDir)}.`)
}
