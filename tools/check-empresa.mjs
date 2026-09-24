import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

/**
 * Confere o harness da empresa, que o `npm run check` não vê.
 *
 * O `.gitignore` esconde `CLAUDE.md` e `.claude/` inteiros, e nenhuma etapa do gate lê
 * esses caminhos: sem este script, mudar o esquema da empresa não tem prova executável.
 * Cada checagem tem número fixo, mensagem própria em pt-BR com o caminho, e derruba o
 * código de saída.
 *
 * Números fixos: 1 e 2 (arquivos), 5, 6 e 7 (conteúdo), e 3, 4, 8 e 9 no modo seco dos
 * workflows, que carrega cada um deles com um `agent()` falso e confere o que ele recebeu.
 *
 * `--esperado <lista>` aceita as checagens que **devem** falhar e sai 0 quando falham
 * exatamente as listadas: enquanto o PL-4-04 não fecha, exigir saída 0 limpa é exigir o
 * impossível. `--base <commit>` é a referência versionada do `memory.md`, e nunca `HEAD`,
 * que depois do commit da alteração já seria a versão dividida. `--ref <caminho>` é a
 * cópia dos arquivos que o git ignora, e é só relatório: sem ela nenhuma checagem cai.
 * `--seco` roda **só** as checagens do modo seco (3, 4, 8 e 9).
 *
 * As flags ficam em pt-BR porque são interface de quem roda o script, como o `--sem-build`
 * de `play-local.mjs`; o código é em inglês, como o resto de `tools/`.
 */

const root = path.join(import.meta.dirname, '..')
const CLAUDE = path.join(root, '.claude')
const AGENTS = path.join(CLAUDE, 'agents')
const WORKFLOWS = path.join(CLAUDE, 'workflows')
const DEFAULT_BASE = 'a85f78c'
const DECISIONS_TITLE = '## Decisões consolidadas'
const HISTORY_TITLE = '## Histórico'

const relative = (file) => path.relative(root, file).split(path.sep).join('/')

/** Lê o arquivo dizendo o caminho quando o disco reclama, em vez de estourar com stack. */
function read(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch (error) {
    throw new Error(`não foi possível ler ${relative(file)}: ${error.code ?? error.message}`)
  }
}

/** Os arquivos de um diretório com a extensão pedida, em ordem, ou erro dizendo o caminho. */
function filesIn(dir, extension) {
  try {
    return readdirSync(dir)
      .filter((name) => name.endsWith(extension))
      .sort()
      .map((name) => path.join(dir, name))
  } catch (error) {
    throw new Error(`não foi possível listar ${relative(dir)}: ${error.code ?? error.message}`)
  }
}

/** O JSON do arquivo, com a mensagem de parse amarrada ao caminho. */
function readJson(file) {
  const text = read(file)
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Error(`${relative(file)} não é JSON válido: ${error.message}`)
  }
}

/**
 * O trecho do markdown que começa no título dado e acaba no próximo `## `.
 *
 * É o que amarra uma frase proibida a uma seção: "Sem commit" é erro no `## Estado atual`
 * do `memory.md` e legítimo no histórico datado.
 */
function sectionOf(text, title) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => line.startsWith(title))
  if (start === -1) return null

  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => line.startsWith('## '))
  return [lines[start], ...(end === -1 ? rest : rest.slice(0, end))].join('\n')
}

// --- 1. frontmatter dos agentes ---------------------------------------------------------

/**
 * O valor de um campo de frontmatter, com a regra de YAML que interessa aqui.
 *
 * YAML de verdade recusa `: ` dentro de valor sem aspas, porque a linha vira mapeamento
 * aninhado: é assim que uma `description` sem aspas quebra o arquivo e o agente carrega
 * sem cerca e sem instrução, sem erro visível. O projeto não declara biblioteca de YAML,
 * e o frontmatter dos agentes é mapeamento plano de uma linha por campo, então a leitura
 * é feita aqui mesmo, recusando o que YAML recusaria.
 */
function fieldValue(raw, file, lineNumber) {
  const quote = raw[0]
  if (quote === '"' || quote === "'") {
    if (raw.length < 2 || !raw.endsWith(quote)) {
      throw new Error(`${relative(file)} l. ${lineNumber}: as aspas do valor não fecham`)
    }
    return raw.slice(1, -1)
  }
  if (raw.includes(': ') || raw.endsWith(':')) {
    throw new Error(
      `${relative(file)} l. ${lineNumber}: valor com ":" precisa de aspas, senão o YAML quebra e o agente carrega sem campos`,
    )
  }
  return raw
}

/** Os campos do frontmatter, ou erro dizendo o arquivo e a linha. */
function frontmatterOf(file) {
  const lines = read(file).split(/\r?\n/)
  if (lines[0].trim() !== '---') {
    throw new Error(`${relative(file)} l. 1: falta a linha "---" que abre o frontmatter`)
  }

  const end = lines.indexOf('---', 1)
  if (end === -1) throw new Error(`${relative(file)}: o frontmatter não é fechado por "---"`)

  const fields = {}
  for (let i = 1; i < end; i++) {
    const line = lines[i]
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    if (/^\s/.test(line)) {
      throw new Error(`${relative(file)} l. ${i + 1}: linha indentada no frontmatter`)
    }

    const colon = line.indexOf(':')
    if (colon === -1) throw new Error(`${relative(file)} l. ${i + 1}: linha sem "campo: valor"`)

    const name = line.slice(0, colon).trim()
    if (name === '') throw new Error(`${relative(file)} l. ${i + 1}: campo sem nome`)
    fields[name] = fieldValue(line.slice(colon + 1).trim(), file, i + 1)
  }

  return fields
}

function checkAgents() {
  const problems = []
  const files = filesIn(AGENTS, '.md')
  if (files.length === 0) problems.push(`nenhum agente em ${relative(AGENTS)}`)

  for (const file of files) {
    const name = path.basename(file, '.md')
    let fields
    try {
      fields = frontmatterOf(file)
    } catch (error) {
      problems.push(error.message)
      continue
    }

    if (fields.name !== name) {
      problems.push(`${relative(file)}: name é "${fields.name ?? '(ausente)'}" e o arquivo é "${name}"`)
    }
    if (!fields.description || fields.description.trim() === '') {
      problems.push(`${relative(file)}: description ausente ou vazia`)
    }
    if (!fields.tools || fields.tools.trim() === '') {
      problems.push(`${relative(file)}: tools ausente ou vazio`)
    }
  }

  return { problems, detail: `${files.length} agente(s) em ${relative(AGENTS)}` }
}

// --- 2. permissões e hooks --------------------------------------------------------------

/** Os caminhos de script citados em `hooks[*].hooks[*].args`, já resolvidos. */
function hookPaths(settings) {
  const paths = []
  for (const events of Object.values(settings.hooks ?? {})) {
    for (const entry of Array.isArray(events) ? events : []) {
      for (const hook of entry?.hooks ?? []) {
        for (const argument of hook?.args ?? []) {
          if (typeof argument !== 'string') continue
          if (!argument.includes('${CLAUDE_PROJECT_DIR}') && !/[/\\]/.test(argument)) continue
          paths.push(argument)
        }
      }
    }
  }
  return paths
}

/** Guarda em que arquivos cada entrada de permissão apareceu, para a interseção dos dois. */
function collect(into, list, file) {
  for (const entry of Array.isArray(list) ? list : []) {
    if (typeof entry !== 'string') continue
    if (!into.has(entry)) into.set(entry, new Set())
    into.get(entry).add(relative(file))
  }
}

function checkPermissions() {
  const problems = []
  const settingsFile = path.join(CLAUDE, 'settings.json')
  const localFile = path.join(CLAUDE, 'settings.local.json')
  const allowed = new Map()
  const asked = new Map()

  for (const file of [settingsFile, localFile]) {
    if (!existsSync(file)) {
      problems.push(`${relative(file)} não existe`)
      continue
    }

    let content
    try {
      content = readJson(file)
    } catch (error) {
      problems.push(error.message)
      continue
    }

    const permissions = content.permissions
    if (!permissions || typeof permissions !== 'object') {
      problems.push(`${relative(file)}: falta o objeto permissions`)
      continue
    }

    // O settings.local.json é do projeto e hoje só traz `allow`; exigir ask e deny dele
    // reprovaria um arquivo correto. No settings.json as três listas são obrigatórias, e o
    // que existe no local é validado do mesmo jeito. Esse recorte é ratificação do usuário de
    // 2026-09-23, e não desvio do passo: ele foi levantado na revisão e mantido de propósito.
    const requiredLists = file === settingsFile ? ['allow', 'ask', 'deny'] : ['allow']
    for (const list of requiredLists) {
      if (!Array.isArray(permissions[list])) {
        problems.push(`${relative(file)}: permissions.${list} ausente ou não é lista`)
      }
    }
    for (const list of ['allow', 'ask', 'deny']) {
      if (permissions[list] !== undefined && !Array.isArray(permissions[list])) {
        problems.push(`${relative(file)}: permissions.${list} existe e não é lista`)
      }
    }

    collect(allowed, permissions.allow, file)
    collect(asked, permissions.ask, file)

    for (const argument of hookPaths(content)) {
      const filePath = argument.replaceAll('${CLAUDE_PROJECT_DIR}', root)
      if (!existsSync(filePath)) {
        problems.push(`${relative(file)}: o hook cita "${argument}", que não existe em disco`)
      }
    }
  }

  // A interseção é conferida nos dois arquivos **juntos**, e não dentro de cada um: um `ask`
  // no settings.local.json sobrepondo um `allow` do settings.json é a mesma ambiguidade, e
  // dentro de um arquivo só ela passaria batida.
  for (const [entry, allowFiles] of allowed) {
    const askFiles = asked.get(entry)
    if (askFiles === undefined) continue
    problems.push(
      `"${entry}" está em permissions.allow de ${[...allowFiles].join(' e ')} e em permissions.ask de ${[...askFiles].join(' e ')}: a intenção fica ambígua`,
    )
  }

  return {
    problems,
    detail: `${relative(settingsFile)} e ${relative(localFile)}; ${allowed.size} entrada(s) em allow e ${asked.size} em ask, somados os dois`,
  }
}

// --- carregador dos workflows (usado pela checagem 5 e pelo modo seco de P-03b) ---------

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor

// Cenário que não converge travaria o verificador em laço; o pior caso medido no plano é 25
// chamadas, então 200 é folga larga e ainda para antes de o terminal parecer morto.
const CALL_SAFETY_LIMIT = 200

/** O valor mínimo que um schema de `agent()` aceita, para o `agent()` falso responder. */
function schemaMinimum(schema, arrayItems = 0) {
  if (!schema || typeof schema !== 'object') return 'texto do modo seco'
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0]

  switch (schema.type) {
    case 'object': {
      const value = {}
      for (const name of schema.required ?? Object.keys(schema.properties ?? {})) {
        value[name] = schemaMinimum(schema.properties?.[name], arrayItems)
      }
      return value
    }
    case 'array':
      return arrayItems === 0 ? [] : [schemaMinimum(schema.items, arrayItems)]
    case 'boolean':
      return true
    case 'integer':
    case 'number':
      return 1
    default:
      return 'texto do modo seco'
  }
}

/**
 * Roda um workflow com `args`, `agent`, `parallel`, `phase` e `log` injetados.
 *
 * Os três arquivos de `.claude/workflows/` abrem com `export const meta` e usam `await` e
 * `return` no topo: não são módulo carregável por `import`, e parsear o texto não alcança
 * `AREAS` nem `SECTIONS`, que é justamente onde o nome do agente é derivado por template.
 * Daí o corpo virar função assíncrona. O que `agent()` recebeu fica em `calls`, e é dessa
 * lista que o modo seco de P-03b tira os nomes, o `model` e o `effort`.
 */
async function runWorkflow(file, { args, respond }) {
  const code = read(file).replace('export const meta', 'const meta')
  const calls = []
  const phases = []
  const logs = []

  const agent = async (prompt, options = {}) => {
    if (calls.length >= CALL_SAFETY_LIMIT) {
      throw new Error(`passou de ${CALL_SAFETY_LIMIT} chamadas de agent(): o cenário não converge`)
    }
    const call = {
      agentType: options.agentType,
      model: options.model,
      effort: options.effort,
      label: options.label,
      phase: options.phase,
    }
    calls.push(call)
    return respond({ prompt, options, call, calls })
  }

  const parallel = async (tasks) => {
    const outputs = []
    for (const task of tasks) outputs.push(await task())
    return outputs
  }

  const execute = new AsyncFunction('args', 'agent', 'parallel', 'phase', 'log', code)

  try {
    const value = await execute(
      args,
      agent,
      parallel,
      (title) => phases.push(title),
      (line) => logs.push(line),
    )
    return { value, calls, phases, logs }
  } catch (error) {
    throw new Error(`${relative(file)} não correu até o fim: ${error.message}`)
  }
}

// --- modo seco: 3, 4, 8 e 9 -------------------------------------------------------------

/**
 * Tipos distintos de agente por disparo, da tabela canônica da §4 do PL-4-04.
 *
 * Nenhum workflow declara quantos tipos usa, e o plano diz que o número está escrito lá e
 * em nenhum outro lugar: então ele vem daqui, e a checagem 9 compara contra ele — só no
 * cenário de pior caso, que é o único em que a composição inteira é exercitada.
 */
// O planejamento dá 8, e não 9: o sênior toma o lugar do especialista da seção mais difícil, então
// um dos cinco de seção nunca é chamado. Medido no modo seco em 2026-09-23; o plano foi corrigido.
const CANONICAL_TYPES = { planejamento: 8, equipe: 10, auditoria: 7 }

// Os três workflows canônicos, exigidos **pelo nome**: `scenariosFor()` devolve null para
// qualquer outro arquivo, então um dos três renomeado ou movido cairia só em warning e o modo
// seco passaria verde sem carregar ninguém. Workflow a mais continua sendo warning, não erro.
const CANONICAL_WORKFLOWS = ['planejamento.js', 'equipe.js', 'auditoria.js']

const INTEGRATION_MANAGER = 'stealthy-integracao-gerente'
const OVERLAPPING_PATHS = ['app/editor/', 'app/editor/store.ts']

const PLANNING_TRIAGE = 'stealthy-planejamento-triagem'
const NOT_APPLICABLE = 'Não se aplica'

// As cinco seções do `planejamento` estão escritas aqui de propósito, e não lidas do enum do
// schema: o cenário escalado confere quem ficou **de fora** de `secoes`, e tirar a lista do
// próprio arquivo faria uma seção renomeada lá passar por aqui sem ninguém notar.
const PLANNING_SECTIONS = ['escopo', 'codigo', 'decisoes', 'distribuicao', 'riscos']
const planningAgentOf = (section) => `stealthy-planejamento-${section}`

const PLANNING_SCENARIOS = {
  worst: 'pior caso (cinco seções, difícil em riscos, achados até esgotar MAX_VOLTAS)',
  scaled: 'composição escalada (a triagem pede duas seções, pedido pequeno)',
  large: 'pedido grande (a triagem confirmada em segunda passada)',
}

/**
 * A resposta de triagem de cada cenário do `planejamento`, num lugar só.
 *
 * A exigência do cenário escalado confere justamente os especialistas das seções que não estão
 * em `secoes`, e ler cenário e exigência do mesmo objeto evita os dois discordarem em silêncio.
 */
const PLANNING_TRIAGE_CASES = {
  worst: { tamanho: 'pequeno', secoes: PLANNING_SECTIONS, dificil: 'riscos' },
  scaled: { tamanho: 'pequeno', secoes: ['escopo', 'codigo'], dificil: 'codigo' },
  large: { tamanho: 'grande', secoes: PLANNING_SECTIONS, dificil: 'riscos' },
}

/** Especialista comum, isto é, nem o sênior nem a integração, que são os papéis novos. */
const isCommonSpecialist = (name) => !name.endsWith('-senior') && !name.startsWith('stealthy-integracao-')

// O nome do teto não é fixado pelo plano: M-12 fixa os valores (24, 24 e 12), e o workflow
// pode chamá-lo de MAX_AGENTES_POR_DISPARO, TETO_DE_CHAMADAS ou coisa parecida. Reconhecer
// por palavra-chave evita reprovar um arquivo correto por causa do nome. `MAX_VOLTAS`, que
// já existe nos workflows, fica fora de propósito: não é teto de chamadas.
const CEILING_WORDS = /TETO|CHAMADA|AGENTE|DISPARO/

/**
 * O teto de chamadas declarado no topo do workflow, lido do texto do arquivo.
 *
 * Aqui é leitura de texto porque o teto é `const` dentro do corpo, e o corpo virou função:
 * de fora não se alcança o valor. Só o **nome do agente** é que nunca sai de regex (M-02),
 * e esse continua vindo do que o `agent()` falso recebeu.
 */
function callCeilingOf(code) {
  for (const found of code.matchAll(/^const\s+([A-Z][A-Z0-9_]*)\s*=\s*(\d+)/gm)) {
    if (CEILING_WORDS.test(found[1])) return { name: found[1], value: Number(found[2]) }
  }
  return null
}

/**
 * O `agent()` falso do `planejamento`: achados até esgotar `MAX_VOLTAS`, para medir o pior
 * caso. O revisor base não acha nada, de propósito, senão o laço volta por ele e o caminho
 * nunca passa pela porta do gerente, que é a mais longa.
 *
 * `triage` é a resposta da triagem, e é por ela que a composição **escala**: com as cinco
 * seções o disparo chama todo mundo, com duas chama só os dois especialistas pedidos, e
 * `tamanho: 'grande'` faz o workflow pedir a segunda passada da triagem. Sem isso a resposta
 * cairia no mínimo do schema, que devolve uma seção só, e o cenário mediria meia composição.
 */
function planningResponder(triage) {
  return ({ options }) => {
    const props = options.schema?.properties ?? {}

    // A triagem é reconhecida pelo schema, e não pelo agentType: a confirmação do pedido grande
    // e a correção da designação usam o mesmo schema, e têm de vir respondidas do mesmo jeito.
    if (props.secoes && props.designacao) {
      return { ...schemaMinimum(options.schema, 1), ...triage }
    }

    if (props.aprovado && props.achados) {
      const sections = props.achados.items?.properties?.secao?.enum ?? ['escopo']
      return {
        aprovado: false,
        achados: sections.map((section) => ({
          gravidade: 'alta',
          secao: section,
          problema: 'achado sintético do modo seco',
          resolucao: '',
        })),
      }
    }
    if (props.achados) return { achados: [] }

    return schemaMinimum(options.schema, 1)
  }
}

/**
 * O `agent()` falso da `equipe`: a primeira distribuição põe `app/editor/` e
 * `app/editor/store.ts` na mesma onda — pasta contra arquivo de dentro dela, que é o caso
 * real que `conflitos()` ainda não pega e que a integração existe para resolver —, o sênior
 * fica sem passo, para a fase Revisar ter de chamá-lo, e o gerente reprova até esgotar
 * `MAX_VOLTAS`.
 */
function teamResponder() {
  let distributions = 0

  return ({ options }) => {
    const props = options.schema?.properties ?? {}

    if (props.ondas) {
      distributions++
      const list = props.ondas.items?.properties?.itens?.items?.properties?.especialista?.enum ?? []
      const commons = list.filter(isCommonSpecialist)
      const part = (especialista, arquivos) => ({ especialista, tarefa: 'parte sintética do modo seco', arquivos })

      const first = commons.length < 2
        ? [part(commons[0] ?? list[0], [OVERLAPPING_PATHS[0]])]
        : [part(commons[0], [distributions === 1 ? OVERLAPPING_PATHS[0] : 'app/editor/Painel.tsx']), part(commons[1], [OVERLAPPING_PATHS[1]])]

      const waves = [{ itens: first }]
      const rest = commons.slice(2).map((especialista, i) => part(especialista, [`engine/Sintetico${i}.ts`]))
      if (rest.length > 0) waves.push({ itens: rest })

      return { ondas: waves, foraDaArea: '' }
    }

    if (props.aprovado && props.achados) {
      if (!options.agentType?.endsWith('-gerente')) return { aprovado: true, achados: [] }
      const owners = (props.achados.items?.properties?.dono?.enum ?? []).filter(isCommonSpecialist)
      return {
        aprovado: false,
        achados: owners.map((dono, i) => ({
          gravidade: 'alta',
          arquivo: `engine/Sintetico${i}.ts`,
          linha: '1',
          descricao: 'achado sintético do modo seco',
          dono,
        })),
      }
    }

    return schemaMinimum(options.schema, 1)
  }
}

/**
 * O `agent()` falso da `auditoria`, por faixa. Em `grande` o chefe escolhe todos os
 * auditores do enum e o revisor devolve um ponto não coberto, que é o que chega ao pior
 * caso; em `texto` escolhe um só, e a checagem 9 exige que a fase Auditar tenha exatamente
 * uma chamada. O campo `faixa` só é devolvido quando o schema já o tem (P-07).
 */
function auditResponder(range) {
  return ({ options }) => {
    const props = options.schema?.properties ?? {}

    if (props.auditores) {
      const list = props.auditores.items?.properties?.auditor?.enum ?? []
      const chosen = range === 'texto' ? list.slice(0, 1) : list
      const response = { auditores: chosen.map((auditor) => ({ auditor, foco: 'foco sintético do modo seco' })) }
      if (props.faixa) response.faixa = range
      if (props.justificativa) response.justificativa = 'justificativa sintética do modo seco'
      return response
    }

    if (props.naoCobertos) {
      return { contestados: [], naoCobertos: range === 'texto' ? [] : ['ponto sintético não coberto'] }
    }

    return schemaMinimum(options.schema, 1)
  }
}

/**
 * As áreas de `AREAS` (`equipe.js` l. 13-19), descobertas **executando** o workflow.
 *
 * `AREAS` é `const` dentro do corpo, e o corpo virou função: de fora não se alcança o
 * objeto. A guarda l. 21-23 lista as áreas válidas na mensagem de erro, então uma área
 * inventada faz o próprio workflow dizer quais existem — dado de execução, não texto do
 * arquivo. Sem isso, os nomes derivados das outras quatro áreas nunca seriam conferidos.
 */
async function teamAreas(file) {
  try {
    await runWorkflow(file, {
      args: { area: 'area-inexistente-do-modo-seco', tarefa: 'sonda do modo seco' },
      respond: () => null,
    })
  } catch (error) {
    const found = /deve ser uma de ([^\n]+)/.exec(error.message)
    if (found) return found[1].split(',').map((name) => name.trim()).filter(Boolean)
  }
  return []
}

/** Os cenários de um workflow, ou `null` quando o arquivo não é um dos três canônicos. */
async function scenariosFor(file) {
  const name = path.basename(file)

  if (name === 'planejamento.js') {
    const args = { pedido: 'pedido sintético do modo seco', id: 'PL-0-00', assunto: 'modo seco' }
    return {
      workflow: 'planejamento',
      scenarios: [
        {
          name: PLANNING_SCENARIOS.worst,
          worstCase: true,
          args,
          respond: planningResponder(PLANNING_TRIAGE_CASES.worst),
        },
        {
          name: PLANNING_SCENARIOS.scaled,
          args,
          respond: planningResponder(PLANNING_TRIAGE_CASES.scaled),
        },
        {
          name: PLANNING_SCENARIOS.large,
          args,
          respond: planningResponder(PLANNING_TRIAGE_CASES.large),
        },
      ],
    }
  }

  if (name === 'equipe.js') {
    const areas = await teamAreas(file)
    if (areas.length === 0) {
      return {
        workflow: 'equipe',
        scenarios: [],
        error: `${relative(file)}: não foi possível descobrir as áreas de AREAS executando o workflow`,
      }
    }
    return {
      workflow: 'equipe',
      scenarios: areas.map((area) => ({
        name: `área ${area}: sobreposição e pior caso`,
        worstCase: true,
        args: { area, tarefa: 'tarefa sintética do modo seco', plano: 'planos/PL-0-00-modo-seco.md' },
        respond: teamResponder(),
      })),
    }
  }

  if (name === 'auditoria.js') {
    const args = { diffPath: '(modo seco) plano.diff' }
    return {
      workflow: 'auditoria',
      scenarios: [
        { name: 'pior caso (faixa cheia e ponto não coberto)', worstCase: true, args, respond: auditResponder('grande') },
        { name: 'faixa texto (1 auditor)', args, respond: auditResponder('texto') },
      ],
    }
  }

  return null
}

/** Carrega e corre todo workflow de `.claude/workflows/`, guardando o que `agent()` recebeu. */
async function dryRun() {
  const result = { workflows: [], warnings: [], errors: [] }

  let files
  try {
    files = filesIn(WORKFLOWS, '.js')
  } catch (error) {
    result.errors.push(error.message)
    return result
  }
  if (files.length === 0) result.errors.push(`nenhum workflow em ${relative(WORKFLOWS)}`)

  const present = new Set(files.map((file) => path.basename(file)))
  for (const name of CANONICAL_WORKFLOWS) {
    if (present.has(name)) continue
    result.errors.push(
      `${relative(path.join(WORKFLOWS, name))} não existe, e é um dos três workflows canônicos que o modo seco carrega`,
    )
  }

  for (const file of files) {
    const plan = await scenariosFor(file)
    if (plan === null) {
      result.warnings.push(
        `${relative(file)}: workflow desconhecido, não há cenário para ele; a conferência dos três canônicos não é afetada`,
      )
      continue
    }
    if (plan.error) result.errors.push(plan.error)

    const runs = []
    for (const scenario of plan.scenarios) {
      try {
        const run = await runWorkflow(file, { args: scenario.args, respond: scenario.respond })
        runs.push({ name: scenario.name, worstCase: scenario.worstCase === true, ...run })
      } catch (error) {
        result.errors.push(`${error.message} (cenário: ${scenario.name})`)
      }
    }

    result.workflows.push({ name: plan.workflow, file, runs, ceiling: callCeilingOf(read(file)) })
  }

  return result
}

const typesOf = (run) => new Set(run.calls.map((call) => call.agentType))

function checkDryRunExecution(dry) {
  const problems = [...dry.errors]

  for (const workflow of dry.workflows) {
    if (workflow.runs.length === 0) {
      problems.push(`${relative(workflow.file)}: nenhum cenário correu`)
    }
    for (const run of workflow.runs) {
      if (run.value === undefined || run.value === null) {
        problems.push(
          `${relative(workflow.file)} (${run.name}): correu sem chegar ao return, e o retorno veio ${run.value === null ? 'null' : 'undefined'}`,
        )
      }
    }
  }

  const scenarios = dry.workflows.reduce((total, workflow) => total + workflow.runs.length, 0)
  return { problems, detail: `${scenarios} cenário(s) em ${dry.workflows.length} workflow(s) canônico(s)` }
}

function checkDryRunAgents(dry) {
  const problems = []
  const seen = new Set()

  for (const workflow of dry.workflows) {
    for (const run of workflow.runs) {
      for (const call of run.calls) {
        const type = call.agentType
        if (typeof type !== 'string' || type.trim() === '') {
          problems.push(`${relative(workflow.file)} (${run.name}): chamada de agent() sem agentType`)
          continue
        }
        if (seen.has(type)) continue
        seen.add(type)

        const file = path.join(AGENTS, `${type}.md`)
        if (!existsSync(file)) {
          problems.push(`${relative(workflow.file)}: chama o agente "${type}", e ${relative(file)} não existe`)
        }
      }
    }
  }

  return {
    problems,
    detail: `${seen.size} tipo(s) distinto(s) de agente chamado(s), conferidos um a um em ${relative(AGENTS)}`,
  }
}

/**
 * Uma linha por workflow, e não uma por chamada: enquanto P-04 a P-07 não rodam, **nenhuma**
 * chamada passa designação, e listar cada uma das mais de cem chamadas dos cenários afogaria
 * as outras checagens. O número e dois exemplos dizem o mesmo, e a linha cai para um exemplo
 * só quando só uma chamada falha.
 */
function checkDryRunAssignment(dry) {
  const problems = []
  let calls = 0
  let missing = 0

  for (const workflow of dry.workflows) {
    const examplesOf = new Set()
    let inWorkflow = 0
    let missingInWorkflow = 0

    for (const run of workflow.runs) {
      for (const call of run.calls) {
        inWorkflow++
        const lacking = []
        if (!call.model) lacking.push('model')
        if (!call.effort) lacking.push('effort')
        if (lacking.length === 0) continue

        missingInWorkflow++
        examplesOf.add(`"${call.label ?? '(sem label)'}" (${call.agentType}) sem ${lacking.join(' nem ')}`)
      }
    }

    calls += inWorkflow
    missing += missingInWorkflow
    if (missingInWorkflow === 0) continue

    const list = [...examplesOf]
    const examples = list.slice(0, 2)
    problems.push(
      `${relative(workflow.file)}: ${missingInWorkflow} de ${inWorkflow} chamada(s) vêm sem designação — ${examples.join('; ')}${list.length > examples.length ? `; e ${list.length - examples.length} outra(s)` : ''}`,
    )
  }

  return { problems, detail: `${calls} chamada(s) de agent() nos cenários, ${missing} sem model ou sem effort` }
}

/** Quantas chamadas do cenário foram para este agente nesta fase. */
const callsTo = (run, agentType, phase) =>
  run.calls.filter((call) => call.agentType === agentType && (phase === undefined || call.phase === phase)).length

/**
 * As exigências do `planejamento`: escalar a composição tem de deixar de fora quem a triagem
 * não pediu, e o pedido grande tem de voltar à triagem uma segunda vez.
 *
 * Os nomes dos agentes saem do que o `agent()` falso recebeu, e não de regex sobre o arquivo
 * (M-02). A contagem de triagem é presa à fase `Triagem`: a correção da designação também vai
 * ao mesmo agente, mas na fase `Escrever`, e contá-la aqui misturaria as duas coisas.
 */
function planningRequirements(workflow) {
  const problems = []
  const runOf = (name) => workflow.runs.find((candidate) => candidate.name === name)

  const scaled = runOf(PLANNING_SCENARIOS.scaled)
  if (scaled !== undefined) {
    const asked = PLANNING_TRIAGE_CASES.scaled.secoes
    const skipped = PLANNING_SECTIONS.filter((section) => !asked.includes(section))
    const called = skipped.map(planningAgentOf).filter((agent) => callsTo(scaled, agent) > 0)
    if (called.length > 0) {
      problems.push(
        `${relative(workflow.file)}: no cenário "${scaled.name}" a triagem pediu só ${asked.join(' e ')}, e o disparo chamou ${called.join(', ')}: a composição não escalou`,
      )
    }

    const plan = typeof scaled.value?.plano === 'string' ? scaled.value.plano : ''
    const notApplicable = plan.split(NOT_APPLICABLE).length - 1
    if (notApplicable < skipped.length) {
      problems.push(
        `${relative(workflow.file)}: no cenário "${scaled.name}" o plano emitido traz "${NOT_APPLICABLE}" ${notApplicable} vez(es), e as ${skipped.length} seções não pedidas (${skipped.join(', ')}) deviam aparecer assim`,
      )
    }

    const writer = planningAgentOf(asked[0])
    if (callsTo(scaled, writer) === 0) {
      problems.push(
        `${relative(workflow.file)}: no cenário "${scaled.name}" a seção ${asked[0]} foi pedida pela triagem e ${writer} não foi chamado`,
      )
    }

    const triages = callsTo(scaled, PLANNING_TRIAGE, 'Triagem')
    if (triages !== 1) {
      problems.push(
        `${relative(workflow.file)}: no cenário "${scaled.name}" a fase Triagem chamou ${PLANNING_TRIAGE} ${triages} vez(es), e num pedido pequeno o esperado é exatamente 1`,
      )
    }
  }

  const large = runOf(PLANNING_SCENARIOS.large)
  if (large !== undefined) {
    const triages = callsTo(large, PLANNING_TRIAGE, 'Triagem')
    if (triages !== 2) {
      problems.push(
        `${relative(workflow.file)}: no cenário "${large.name}" a fase Triagem chamou ${PLANNING_TRIAGE} ${triages} vez(es), e num pedido grande o esperado é 2, contando a confirmação`,
      )
    }
  }

  return problems
}

/**
 * As exigências de cenário, que são contagem e por isso moram na checagem 9: a sobreposição
 * tem de acionar a integração, a faixa `texto` tem de dar exatamente 1 auditor, e a composição
 * do planejamento tem de escalar pelas seções que a triagem pedir.
 */
function scenarioRequirements(workflow) {
  const problems = []

  if (workflow.name === 'planejamento') problems.push(...planningRequirements(workflow))

  if (workflow.name === 'equipe') {
    const without = workflow.runs.filter(
      (run) => !run.calls.some((call) => call.agentType === INTEGRATION_MANAGER),
    )
    if (without.length > 0) {
      problems.push(
        `${relative(workflow.file)}: a onda com "${OVERLAPPING_PATHS.join('" e "')}" não fez o workflow chamar ${INTEGRATION_MANAGER} em ${without.length} de ${workflow.runs.length} cenário(s): ${without.map((run) => run.name).join('; ')}`,
      )
    }
  }

  if (workflow.name === 'auditoria') {
    const run = workflow.runs.find((candidate) => candidate.name.startsWith('faixa texto'))
    if (run !== undefined) {
      const auditors = run.calls.filter((call) => call.phase === 'Auditar').length
      if (auditors !== 1) {
        problems.push(
          `${relative(workflow.file)}: na faixa "texto" a fase Auditar teve ${auditors} auditor(es), e o esperado é exatamente 1`,
        )
      }
    }
  }

  return problems
}

/**
 * Confere o teto de chamadas e os tipos distintos de agente por disparo.
 *
 * A tabela canônica supõe a composição inteira, então ela é comparada **só** com o cenário
 * marcado como pior caso: o cenário escalado chama menos gente de propósito, e medir o canônico
 * contra o máximo de todos esconderia qual deles produziu o número. Os demais entram na linha
 * de detalhe como informação, para ninguém ler a contagem de um cenário estreito como falha.
 */
function checkDryRunCounts(dry) {
  const problems = []
  const lines = []

  for (const workflow of dry.workflows) {
    const canonical = CANONICAL_TYPES[workflow.name]
    let calls = 0
    let types = 0
    let worst = '(nenhum cenário)'
    let typesScenario = '(nenhum cenário de pior caso)'

    for (const run of workflow.runs) {
      if (run.calls.length > calls) {
        calls = run.calls.length
        worst = run.name
      }
      if (run.worstCase && typesOf(run).size > types) {
        types = typesOf(run).size
        typesScenario = run.name
      }
    }

    if (workflow.ceiling === null) {
      problems.push(
        `${relative(workflow.file)}: não declara teto de chamadas no topo (M-12 do PL-4-04), e é contra ele que o total é conferido; esperado um const em MAIÚSCULA com TETO, CHAMADA, AGENTE ou DISPARO no nome`,
      )
    } else if (calls > workflow.ceiling.value) {
      problems.push(
        `${relative(workflow.file)}: ${calls} chamadas no cenário "${worst}" passam do teto ${workflow.ceiling.name} = ${workflow.ceiling.value}`,
      )
    }

    if (!workflow.runs.some((run) => run.worstCase)) {
      problems.push(
        `${relative(workflow.file)}: nenhum cenário está marcado como pior caso, e é só contra ele que a tabela canônica da §4 do PL-4-04 é conferida`,
      )
    } else if (types !== canonical) {
      problems.push(
        `${relative(workflow.file)}: o cenário de pior caso "${typesScenario}" chamou ${types} tipo(s) distinto(s) de agente, e a tabela canônica da §4 do PL-4-04 pede ${canonical}`,
      )
    }

    problems.push(...scenarioRequirements(workflow))
    // Só o rótulo antes do parêntese: com os nomes inteiros a linha de detalhe de cinco áreas
    // passa de mil caracteres e rola fora da tela, e o nome cheio já saiu na linha "modo seco".
    const perScenario = workflow.runs
      .map((run) => `${run.name.split(' (')[0]} ${typesOf(run).size} tipo(s)/${run.calls.length} chamada(s)`)
      .join(', ')
    lines.push(
      `${workflow.name}: ${calls} chamada(s) no cenário mais longo ("${worst}"), ${types} tipo(s) distinto(s) no pior caso ("${typesScenario}", canônico ${canonical}), teto ${workflow.ceiling === null ? 'não declarado' : `${workflow.ceiling.name} = ${workflow.ceiling.value}`}; por cenário: ${perScenario}`,
    )
  }

  return { problems, detail: lines.join(' · ') }
}

// --- 5. cabeçalho e títulos -------------------------------------------------------------

const HEADER_FIELDS = [
  '- **Estado:**',
  '- **Pedido:**',
  '- **Criado em:**',
  '- **Fase:**',
  '- **Mudança significativa (CLAUDE.md §7):**',
]

const titlesOf = (text) =>
  text.split(/\r?\n/).filter((line) => /^## \d+\./.test(line.trim())).map((line) => line.trim())

/** Os campos que faltam ou estão fora de ordem no cabeçalho. */
function headerIssues(text) {
  const lines = text.split(/\r?\n/)
  const issues = []
  let previous = -1

  for (const field of HEADER_FIELDS) {
    const where = lines.findIndex((line) => line.trimStart().startsWith(field))
    if (where === -1) issues.push(`${field} não aparece`)
    else if (where < previous) issues.push(`${field} aparece fora de ordem`)
    else previous = where
  }

  return issues
}

async function checkHeaderAndTitles() {
  const problems = []
  const templateFile = path.join(root, 'planos', 'MODELO.md')
  const workflowFile = path.join(WORKFLOWS, 'planejamento.js')

  if (!existsSync(workflowFile)) return { problems: [`${relative(workflowFile)} não existe`] }
  if (!existsSync(templateFile)) return { problems: [`${relative(templateFile)} não existe`] }

  const templateText = read(templateFile)
  for (const issue of headerIssues(templateText)) {
    problems.push(`${relative(templateFile)}: ${issue}`)
  }

  let run
  try {
    run = await runWorkflow(workflowFile, {
      args: { pedido: 'pedido sintético do verificador', id: 'PL-0-00', assunto: 'conferência de cabeçalho' },
      respond: ({ options }) => schemaMinimum(options.schema),
    })
  } catch (error) {
    return { problems: [...problems, error.message] }
  }

  const plan = run.value?.plano
  if (typeof plan !== 'string' || plan.trim() === '') {
    return { problems: [...problems, `${relative(workflowFile)}: o retorno não trouxe o plano montado`] }
  }

  for (const issue of headerIssues(plan)) {
    problems.push(`${relative(workflowFile)}: o plano emitido por montar() — ${issue}`)
  }

  const fromWorkflow = titlesOf(plan)
  const fromTemplate = titlesOf(templateText)
  if (fromWorkflow.length !== fromTemplate.length || fromWorkflow.some((title, i) => title !== fromTemplate[i])) {
    problems.push(
      `os títulos de ${relative(workflowFile)} e de ${relative(templateFile)} não batem:\n      montar(): ${fromWorkflow.join(' · ') || '(nenhum)'}\n      MODELO:   ${fromTemplate.join(' · ') || '(nenhum)'}`,
    )
  }

  return { problems, detail: `${fromTemplate.length} título(s) no modelo, ${fromWorkflow.length} no plano emitido` }
}

// --- 6. frases do esquema antigo --------------------------------------------------------

/**
 * Frase proibida, amarrada ao arquivo e, onde dá, à seção em que é erro.
 *
 * A do save é ancorada na afirmação geral inteira, e não na expressão solta "ao lado do
 * executável": depois do P-02 a §2 do `CLAUDE.md` passa a dizer que o jogo **em pasta** grava
 * ao lado do executável, que é a decisão 77 e é texto certo. Errada é só a afirmação de hoje
 * (§2 l. 67-68), que diz isso do jogo exportado em geral; a âncora cabe numa linha porque a
 * comparação é linha a linha, e a frase certa escapa dela por dizer "grava".
 *
 * Pelo mesmo motivo de recorte, "Sem commit" é legítima no histórico datado, e
 * `memory-historico.md` fica fora da varredura, por ser registro datado.
 */
const OLD_SCHEME_PHRASES = [
  { phrase: 'salva o progresso ao lado do executável', file: 'CLAUDE.md' },
  { phrase: 'sempre inteira', file: 'CLAUDE.md', section: '## 7.' },
  { phrase: '48 agentes', file: 'CLAUDE.md' },
  { phrase: 'sempre inteira', file: '.claude/como-trabalhamos.md' },
  { phrase: 'os outros 47', file: '.claude/como-trabalhamos.md' },
  { phrase: 'depois de cada Edit', file: '.claude/como-trabalhamos.md' },
  { phrase: 'gerados por script', file: '.claude/como-trabalhamos.md' },
  { phrase: '48 agentes', file: '.claude/como-trabalhamos.md' },
  { phrase: 'Sem commit', file: 'memory.md', section: '## Estado atual' },
]

function checkPhrases() {
  const problems = []
  const cache = new Map()

  for (const rule of OLD_SCHEME_PHRASES) {
    const file = path.join(root, rule.file)
    if (!existsSync(file)) {
      problems.push(`${rule.file} não existe`)
      continue
    }

    if (!cache.has(file)) cache.set(file, read(file))
    const whole = cache.get(file)

    const where = rule.section ? rule.section : 'o arquivo inteiro'
    const excerpt = rule.section ? sectionOf(whole, rule.section) : whole
    if (excerpt === null) {
      problems.push(`${rule.file}: a seção "${rule.section}" não foi achada, e a frase "${rule.phrase}" era conferida nela`)
      continue
    }

    const target = rule.phrase.toLowerCase()
    for (const line of excerpt.split(/\r?\n/)) {
      if (line.toLowerCase().includes(target)) {
        problems.push(`${rule.file} (${where}): frase do esquema antigo "${rule.phrase}" em "${line.trim().slice(0, 90)}"`)
      }
    }
  }

  return { problems, detail: `${OLD_SCHEME_PHRASES.length} regra(s) de frase` }
}

// --- 7. divisão do memory.md ------------------------------------------------------------

/** O `memory.md` do commit de referência, lido do git sem passar por shell. */
function memoryAtBase(base) {
  try {
    return execFileSync('git', ['show', `${base}:memory.md`], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (error) {
    const output = (error.stderr ?? error.message ?? '').toString().split(/\r?\n/)[0]
    throw new Error(
      `não foi possível ler memory.md do commit ${base}: ${output.trim() || 'git show falhou'}. Passe --base <commit> com um commit que exista`,
    )
  }
}

const decisionNumbers = (excerpt) =>
  excerpt
    .split(/\r?\n/)
    .map((line) => /^\|\s*(\d+)\s*\|/.exec(line.trim()))
    .filter(Boolean)
    .map((found) => Number(found[1]))

/** Quantas vezes cada marcador `- **AAAA-MM-DD**` aparece no trecho. */
function dateMarkers(excerpt) {
  const count = new Map()
  for (const found of excerpt.matchAll(/- \*\*(\d{4}-\d{2}-\d{2})\*\*/g)) {
    count.set(found[1], (count.get(found[1]) ?? 0) + 1)
  }
  return count
}

function checkMemorySplit(base) {
  const problems = []
  const memoryFile = path.join(root, 'memory.md')
  const historyFile = path.join(root, 'memory-historico.md')

  if (!existsSync(memoryFile)) return { problems: [`${relative(memoryFile)} não existe`] }

  let baseText
  try {
    baseText = memoryAtBase(base)
  } catch (error) {
    return { problems: [error.message] }
  }

  const current = read(memoryFile)

  const baseDecisions = sectionOf(baseText, DECISIONS_TITLE)
  const currentDecisions = sectionOf(current, DECISIONS_TITLE)
  if (baseDecisions === null) {
    problems.push(`o memory.md de ${base} não tem a seção "${DECISIONS_TITLE}": a base está errada`)
  } else if (currentDecisions === null) {
    problems.push(`memory.md perdeu a seção "${DECISIONS_TITLE}"`)
  } else {
    const has = new Set(decisionNumbers(currentDecisions))
    const missing = [...new Set(decisionNumbers(baseDecisions))].filter((number) => !has.has(number))
    if (missing.length > 0) {
      problems.push(`memory.md perdeu decisões que estão em ${base}: ${missing.sort((a, b) => a - b).join(', ')}`)
    }
  }

  const baseHistory = sectionOf(baseText, HISTORY_TITLE)
  if (baseHistory === null) {
    problems.push(`o memory.md de ${base} não tem a seção "${HISTORY_TITLE}": a base está errada`)
  } else if (!existsSync(historyFile)) {
    problems.push(`${relative(historyFile)} não existe, e é ele que recebe o "${HISTORY_TITLE}" de ${base}`)
  } else {
    const inBase = dateMarkers(baseHistory)
    const inFile = dateMarkers(read(historyFile))
    for (const [date, count] of [...inBase].sort()) {
      const has = inFile.get(date) ?? 0
      if (has < count) {
        problems.push(
          `${relative(historyFile)}: o marcador "- **${date}**" aparece ${has} vez(es) e em ${base} aparece ${count}`,
        )
      }
    }
  }

  if (!current.includes('memory-historico.md')) {
    problems.push('memory.md não cita memory-historico.md em nenhuma linha')
  }

  // Conta como `wc -l`, para o número bater com o que o plano registrou da base.
  const countLines = (text) => {
    const parts = text.split(/\r?\n/)
    return parts[parts.length - 1] === '' ? parts.length - 1 : parts.length
  }

  const total = countLines(current) + (existsSync(historyFile) ? countLines(read(historyFile)) : 0)
  const detail = `linhas: ${base} tem ${countLines(baseText)}; memory.md e memory-historico.md somam ${total} (medida secundária)`

  return { problems, detail }
}

// --- referência de harness (--ref), que é relatório e não checagem ----------------------

function filesUnder(dir, prefix = '') {
  const found = []
  for (const name of readdirSync(dir).sort()) {
    const full = path.join(dir, name)
    const nameInRef = prefix === '' ? name : `${prefix}/${name}`
    if (statSync(full).isDirectory()) found.push(...filesUnder(full, nameInRef))
    else found.push(nameInRef)
  }
  return found
}

function compareWithReference(ref) {
  if (!existsSync(ref)) {
    console.error(`--ref: ${ref} não existe`)
    return false
  }

  const different = []
  const missing = []
  let same = 0

  for (const name of filesUnder(ref)) {
    const target = path.join(root, name)
    if (!existsSync(target)) missing.push(name)
    else if (read(path.join(ref, name)) === read(target)) same++
    else different.push(name)
  }

  console.log(`--ref ${ref}: ${same} igual(is), ${different.length} diferente(s), ${missing.length} ausente(s) no projeto`)
  for (const name of [...different, ...missing].slice(0, 40)) console.log(`      ${name}`)
  return true
}

// --- flags e execução -------------------------------------------------------------------

function readFlags(args) {
  const flags = { expected: [], base: DEFAULT_BASE, ref: null, dry: false }

  for (let i = 0; i < args.length; i++) {
    const raw = args[i]
    const equals = raw.indexOf('=')
    const name = equals === -1 ? raw : raw.slice(0, equals)
    const inlineValue = equals === -1 ? null : raw.slice(equals + 1)
    const value = () => {
      const found = inlineValue ?? args[++i]
      if (found === undefined || found.startsWith('--')) {
        throw new Error(`${name} precisa de um valor`)
      }
      return found
    }

    if (name === '--esperado') {
      for (const item of value().split(',')) {
        const number = Number(item.trim())
        if (!Number.isInteger(number)) throw new Error(`--esperado: "${item.trim()}" não é número de checagem`)
        flags.expected.push(number)
      }
    } else if (name === '--base') flags.base = value()
    else if (name === '--ref') flags.ref = value()
    else if (name === '--seco') flags.dry = true
    else {
      throw new Error(
        `flag desconhecida: ${name}. Use --esperado <lista>, --base <commit>, --ref <caminho> ou --seco`,
      )
    }
  }

  return flags
}

async function main() {
  let flags
  try {
    flags = readFlags(process.argv.slice(2))
  } catch (error) {
    console.error(`check-empresa: ${error.message}`)
    process.exitCode = 1
    return
  }

  if (!existsSync(CLAUDE)) {
    console.log(`check-empresa: ${relative(CLAUDE)} não existe neste clone; nada a conferir.`)
    return
  }

  const allChecks = [
    { number: 1, title: 'frontmatter dos agentes', run: checkAgents },
    { number: 2, title: 'permissões e caminhos de hook', run: checkPermissions },
    { number: 3, title: 'os workflows correm até o return', dry: true, run: checkDryRunExecution },
    { number: 4, title: 'todo agente chamado existe', dry: true, run: checkDryRunAgents },
    { number: 5, title: 'cabeçalho e títulos do plano', run: checkHeaderAndTitles },
    { number: 6, title: 'frases do esquema antigo', run: checkPhrases },
    { number: 7, title: 'divisão do memory.md', run: () => checkMemorySplit(flags.base) },
    { number: 8, title: 'model e effort em toda chamada', dry: true, run: checkDryRunAssignment },
    { number: 9, title: 'teto de chamadas e tipos distintos', dry: true, run: checkDryRunCounts },
  ]

  const checks = flags.dry ? allChecks.filter((check) => check.dry === true) : allChecks

  const numbers = checks.map((check) => check.number)
  const unknown = flags.expected.filter((number) => !numbers.includes(number))
  if (unknown.length > 0) {
    console.error(`check-empresa: --esperado cita checagem que não roda aqui: ${unknown.join(', ')}. Rodam: ${numbers.join(', ')}`)
    process.exitCode = 1
    return
  }

  console.log(`check-empresa: raiz ${root}`)
  if (flags.ref === null) console.log('sem --ref: comparacao com a referencia de harness nao executada')
  else if (!compareWithReference(flags.ref)) {
    process.exitCode = 1
    return
  }

  let dry = null
  if (checks.some((check) => check.dry === true)) {
    dry = await dryRun()
    for (const warning of dry.warnings) console.log(`modo seco: ${warning}`)
    for (const workflow of dry.workflows) {
      for (const run of workflow.runs) {
        console.log(
          `modo seco: ${relative(workflow.file)} — ${run.name}${run.worstCase ? ' [pior caso]' : ''}: ${run.calls.length} chamada(s), ${typesOf(run).size} tipo(s)`,
        )
      }
    }
  }

  const failed = []
  for (const check of checks) {
    let result
    try {
      result = await check.run(dry)
    } catch (error) {
      result = { problems: [error.message] }
    }

    if (result.problems.length === 0) {
      console.log(`[${check.number}] ok — ${check.title}${result.detail ? `: ${result.detail}` : ''}`)
      continue
    }

    failed.push(check.number)
    console.error(`[${check.number}] falhou — ${check.title}`)
    for (const problem of result.problems) console.error(`    - ${problem}`)
    if (result.detail) console.error(`    (${result.detail})`)
  }

  const expected = [...new Set(flags.expected)].sort((a, b) => a - b)
  const unexpected = failed.filter((number) => !expected.includes(number))
  const passedAnyway = expected.filter((number) => !failed.includes(number))

  console.log(`resumo: falharam ${failed.join(', ') || 'nenhuma'}; esperadas ${expected.join(', ') || 'nenhuma'}`)

  if (unexpected.length > 0) console.error(`check-empresa: falha não esperada em ${unexpected.join(', ')}`)
  if (passedAnyway.length > 0) console.error(`check-empresa: era esperada falha em ${passedAnyway.join(', ')}, e passou`)
  if (unexpected.length > 0 || passedAnyway.length > 0) process.exitCode = 1
}

await main()
