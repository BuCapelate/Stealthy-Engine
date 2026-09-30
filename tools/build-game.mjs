import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'

import compilerOptions from '../app/project/compilerOptions.json' with { type: 'json' }
import layout from '../app/project/layout.json' with { type: 'json' }

import { gameIdentity } from './game-identity.mjs'

/**
 * Monta a pasta de dados de um jogo exportado a partir da pasta do projeto: o
 * `projeto.json`, as cenas e os assets, copiados, e os scripts já compilados para
 * JavaScript, no `jogo.json`, junto da identidade do jogo, que a casca lê na abertura.
 * É o que o jogo lê ao abrir, sem compilador nenhum.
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

/**
 * O `projeto.json` já lido, ou null quando não dá para lê-lo como objeto. Arquivo estranho não
 * para a exportação por si: quem diz o que está errado é a página do jogo, que valida o projeto
 * e mostra a frase, e recusar aqui mudaria o erro de lugar. Quem para a exportação é a
 * identidade, logo abaixo, porque sem ler o projeto não há como dar um `id` a ele.
 *
 * O BOM é removido antes do parse, como `electron/game-save.cjs` já faz: `JSON.parse` o recusa,
 * e o editor de texto do Windows costuma salvar com ele. Sem isto, abrir o `projeto.json` no
 * Bloco de Notas e salvar tornava o projeto ilegível **aqui e só aqui** — a página do jogo não
 * reclama, porque `Response.json()` remove o BOM antes de parsear.
 *
 * Devolve null também para JSON que não é objeto simples — uma lista, um número, um texto —,
 * porque o resto do módulo trata o que vier daqui como `projeto.json`.
 */
function readProjectJson(projectFile) {
  try {
    const parsed = JSON.parse(readFileSync(projectFile, 'utf8').replace(/^\uFEFF/, ''))
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * Grava o `id` no `projeto.json` **acrescentando uma linha**, e não reserializando o arquivo.
 *
 * O `projeto.json` é do usuário e costuma estar no controle de versão dele. Reserializar troca
 * a formatação inteira — lista compacta vira multilinha, a ordem some —, e uma exportação
 * passaria a aparecer no diff dele como se tivesse reescrito o projeto. Muda uma coisa: junta
 * a linha nova à última propriedade.
 *
 * A inserção é conferida antes de ir ao disco: o texto novo tem de voltar a ser o mesmo objeto
 * mais o `id`. Não batendo — arquivo com comentário, formatação que a regra não previu —, cai
 * na reserialização, que é feia mas nunca perde dado.
 */
function writeProjectId(projectFile, source, id) {
  const raw = readFileSync(projectFile, 'utf8')
  const esperado = JSON.stringify({ ...source, id })

  const same = (text) => {
    try {
      return JSON.stringify(JSON.parse(text.replace(/^\uFEFF/, ''))) === esperado
    } catch {
      return false
    }
  }

  // Projeto que já tem um `id`, recusado por não ter a forma, sairia com **duas** chaves `id`
  // se a inserção rodasse: o `JSON.parse` fica com a última e `same()` aprovaria o texto
  // duplicado, que a RFC 8259 chama de imprevisível. Aí vale reserializar.
  const inserivel = !Object.hasOwn(source, 'id')
  // O fim de linha sai do próprio arquivo: impor \n a um projeto gravado em CRLF misturaria
  // os dois e faria o diff do usuário mostrar o arquivo inteiro como alterado.
  const quebra = raw.includes('\r\n') ? '\r\n' : '\n'
  const field = `  ${JSON.stringify('id')}: ${JSON.stringify(id)}`
  const inserted = inserivel
    ? raw.replace(/,?\s*\}\s*$/, `,${quebra}${field}${quebra}}${quebra}`)
    : ''
  const texto = same(inserted) ? inserted : `${JSON.stringify({ ...source, id }, null, 2)}\n`

  // Temporário e rename, pelo mesmo motivo de `electron/game-save.cjs`: `writeFileSync` direto
  // trunca antes de escrever, e queda de energia, EPERM ou antivírus segurando o arquivo
  // deixariam o projeto do usuário pela metade — sem cenas, sem teclas, sem `startScene`.
  const temporary = `${projectFile}.${process.pid}.tmp`
  try {
    writeFileSync(temporary, texto)
    renameSync(temporary, projectFile)
  } catch (erro) {
    // Sem isto, disco cheio ou EPERM deixavam um .tmp ao lado do projeto do usuário, a cada
    // tentativa. O erro segue subindo: quem chama é que sabe virá-lo em problema.
    rmSync(temporary, { force: true })
    throw erro
  }
}

/**
 * Monta a pasta de dados. Devolve os problemas; com algum, nada é apagado nem gravado.
 *
 * `semearId` diz se o `id` que faltar no `projeto.json` é **gravado de volta** nele. É a única
 * escrita que esta função faz fora da pasta de saída, e é no projeto do usuário — que costuma
 * estar no controle de versão dele. Só a exportação de verdade semeia: a prévia (`jogo:local`)
 * existe para ver o jogo rodando, e passou a mexer em arquivo versionado sem dizer, o que a
 * auditoria pegou. Sem semear, a identidade é calculada igual e viaja no `jogo.json`; ela só
 * não fica gravada, e a próxima exportação de verdade a grava.
 */
export function buildGameData(projectDir, dataDir, { semearId = true } = {}) {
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

  // A identidade vem antes de a saída ser apagada, e não depois: ela lê e **escreve** o
  // projeto do usuário, e uma falha de disco aqui deixaria a pasta de saída já destruída e o
  // jogo pela metade. Projeto que não dá para ler não recebe identidade de reserva: a de
  // reserva é a mesma para todos, e dois jogos com ela voltam a dividir pasta de save e trava
  // de instância única — o defeito que esta identidade existe para fechar.
  const source = readProjectJson(projectFile)
  if (source === null) {
    problems.push(
      `${layout.projectFile} não pôde ser lido como JSON, então o jogo não tem como receber ` +
        'uma identidade própria. Conserte o arquivo e exporte de novo.',
    )
  }

  if (problems.length > 0) return { problems }

  let identidade
  try {
    identidade = gameIdentity(source)
  } catch (erro) {
    return { problems: [`Não deu para montar a identidade do jogo: ${erro.message}`] }
  }
  const { productName, appId, id, idIsNew } = identidade

  // Projeto que ainda não tinha `id` recebe agora o que o nome dele produzia: a partir daqui
  // renomear o jogo não muda mais a pasta de save de quem já joga. Gravar de volta é o que
  // torna o `id` estável; sem isso ele seria recalculado a cada exportação.
  //
  // O try existe porque esta é a única escrita fora da pasta de saída, e é no projeto do
  // usuário: pasta somente leitura, ou arquivo preso por outro programa, viraria stack trace
  // do Node em inglês, quebrando o contrato de devolver `problems` que esta função promete.
  if (idIsNew && semearId) {
    try {
      writeProjectId(projectFile, source, id)
    } catch (erro) {
      // Avisar alto e seguir, em vez de abortar: o jogo exportado funciona e o save dele vai
      // para o lugar certo desta vez. O que se perde é a estabilidade da identidade — na
      // próxima exportação, se o nome tiver mudado, o `id` muda junto. Não exportar seria
      // trocar um problema que só aparece ao renomear por um que aparece agora.
      console.error(
        `Aviso: não deu para gravar a identidade do jogo em ${layout.projectFile} ` +
          `(${erro.code ?? erro.message}). O jogo exporta assim mesmo, mas enquanto isso não ` +
          'for gravado, renomear o projeto muda a pasta de save de quem já joga.',
      )
    }
  }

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

  // A identidade viaja no jogo.json porque a casca a quer na abertura, antes da janela:
  // é por ela que dois jogos não dividem trava de instância nem pasta de save. Ela foi
  // calculada lá em cima, antes de a saída ser apagada.
  const identity = { productName, appId }
  writeFileSync(path.join(data, layout.gameManifest), JSON.stringify({ identity, scripts, assets }))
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
