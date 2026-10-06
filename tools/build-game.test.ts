import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { buildGameData } from './build-game.mjs'
import { gameIdentity } from './game-identity.mjs'

/**
 * A montagem dos dados do jogo exportado. O ponto sensível é que a saída é apagada antes
 * de montar: cada teste de "recusa" confere também que nada foi apagado.
 */

let workspace: string
let project: string

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-exportar-'))
  project = path.join(workspace, 'meu-jogo')

  mkdirSync(path.join(project, 'scripts'), { recursive: true })
  mkdirSync(path.join(project, 'cenas'))
  mkdirSync(path.join(project, 'assets'))

  writeFileSync(path.join(project, 'projeto.json'), '{}')
  writeFileSync(path.join(project, 'cenas', 'fase1.json'), '{}')
  writeFileSync(path.join(project, 'assets', 'heroi.png'), 'png')
  writeFileSync(
    path.join(project, 'scripts', 'Heroi.ts'),
    `import { Entity } from 'stealthy'\nexport default class Heroi extends Entity {}\n`,
  )
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

const heroScript = () => path.join(project, 'scripts', 'Heroi.ts')

describe('montar', () => {
  test('copia projeto, cenas e assets, e compila os scripts', () => {
    const output = path.join(workspace, 'saida')

    expect(buildGameData(project, output)).toEqual({ problems: [] })

    const manifest = JSON.parse(readFileSync(path.join(output, 'jogo.json'), 'utf8'))
    expect(manifest.assets).toEqual(['heroi.png'])
    expect(manifest.scripts[0].file).toBe('scripts/Heroi.ts')
    expect(manifest.scripts[0].code).toContain('require("stealthy")')
    expect(existsSync(path.join(output, 'cenas', 'fase1.json'))).toBe(true)
  })

  test('uma exportação anterior é substituída', () => {
    const output = path.join(workspace, 'saida')
    expect(buildGameData(project, output).problems).toEqual([])
    writeFileSync(path.join(output, 'velho.txt'), 'de antes')

    expect(buildGameData(project, output).problems).toEqual([])
    expect(existsSync(path.join(output, 'velho.txt'))).toBe(false)
  })

  test('uma exportação que parou no meio ainda é reconhecida, pela marca', () => {
    const output = path.join(workspace, 'saida')
    expect(buildGameData(project, output).problems).toEqual([])
    rmSync(path.join(output, 'jogo.json'))

    expect(buildGameData(project, output).problems).toEqual([])
    expect(existsSync(path.join(output, 'jogo.json'))).toBe(true)
  })

  test('erro de script para a montagem, com arquivo e linha', () => {
    writeFileSync(heroScript(), 'export default class {{{')
    const output = path.join(workspace, 'saida')

    const { problems } = buildGameData(project, output)
    expect(problems[0]).toMatch(/^scripts\/Heroi\.ts, linha 1: /)
    expect(existsSync(output)).toBe(false)
  })
})

/**
 * A identidade sai do nome do projeto e viaja no `jogo.json`, porque a casca a lê na
 * abertura: é por ela que dois jogos não dividem trava de instância nem pasta de save.
 */
describe('a identidade do jogo', () => {
  const nameProject = (name: string) => {
    writeFileSync(path.join(project, 'projeto.json'), JSON.stringify({ name }))
  }

  const exportedIdentity = (folder: string) => {
    const output = path.join(workspace, folder)
    expect(buildGameData(project, output).problems).toEqual([])
    return JSON.parse(readFileSync(path.join(output, 'jogo.json'), 'utf8')).identity
  }

  test('sai do nome do projeto, e não do nome da engine', () => {
    nameProject('Pega Moedas')
    const identity = exportedIdentity('saida')

    expect(identity.productName).toBe('Pega Moedas')
    expect(identity.appId).toMatch(/^com\.stealthy\.jogo\.pega-moedas-[0-9a-f]{8}$/)
    expect(`${identity.productName} ${identity.appId}`).not.toContain('stealthy-engine')
  })

  test('dois projetos de nomes diferentes não dividem identidade', () => {
    nameProject('Pega Moedas')
    const first = exportedIdentity('saida-1')
    nameProject('Fuga do Porão')
    const second = exportedIdentity('saida-2')

    expect(second.productName).toBe('Fuga do Porão')
    expect(second.productName).not.toBe(first.productName)
    expect(second.appId).not.toBe(first.appId)
  })

  test('o mesmo nome dá sempre a mesma identidade', () => {
    nameProject('Pega Moedas')
    expect(exportedIdentity('saida-1')).toEqual(exportedIdentity('saida-2'))
  })

  const projectFile = () => path.join(project, 'projeto.json')
  // Tira o BOM como o build-game faz: um projeto.json salvo pelo Bloco de Notas tem um, e
  // a exportação o preserva de propósito — mexer na formatação do usuário é o que ela evita.
  const readProject = () => JSON.parse(readFileSync(projectFile(), 'utf8').replace(/^\uFEFF/, ''))

  test('a primeira exportação grava o id de volta no projeto.json', () => {
    nameProject('Pega Moedas')
    expect(readProject().id).toBeUndefined()

    const identity = exportedIdentity('saida')

    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
    // O appId é o prefixo mais o id: quem lê o projeto sabe qual pasta o jogo usa.
    expect(identity.appId).toBe(`com.stealthy.jogo.${readProject().id}`)
  })

  test('gravar o id acrescenta uma linha, e não reformata o projeto do usuário', () => {
    // O projeto.json é do usuário e costuma estar no controle de versão dele: uma exportação
    // que reserializa o arquivo aparece no diff como se tivesse reescrito o projeto inteiro.
    const compacto = '{\n  "name": "Pega Moedas",\n  "keys": { "up": ["KeyW", "ArrowUp"] }\n}\n'
    writeFileSync(projectFile(), compacto)

    exportedIdentity('saida')
    const depois = readFileSync(projectFile(), 'utf8')

    expect(depois).toContain('"keys": { "up": ["KeyW", "ArrowUp"] }')
    expect(depois.split('\n')).toHaveLength(compacto.split('\n').length + 1)
    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
  })

  test('projeto.json salvo com BOM continua sendo lido, e recebe id próprio', () => {
    // O editor de texto do Windows costuma salvar com BOM, e `JSON.parse` o recusa. Sem tirar
    // o BOM, abrir o projeto.json no Bloco de Notas e salvar fazia o jogo cair na identidade
    // de reserva — a mesma para todos —, e dois jogos assim voltavam a dividir pasta de save.
    writeFileSync(projectFile(), `\uFEFF{ "name": "Pega Moedas" }\n`)

    const identity = exportedIdentity('saida')

    expect(identity.productName).toBe('Pega Moedas')
    expect(identity.appId).toMatch(/^com\.stealthy\.jogo\.pega-moedas-[0-9a-f]{8}$/)
    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
    // O BOM continua lá: a exportação lê apesar dele, e não reescreve o arquivo do usuário.
    expect(readFileSync(projectFile(), 'utf8').startsWith('\uFEFF')).toBe(true)
  })

  test('projeto.json que não é objeto para a exportação, em vez de ser sobrescrito', () => {
    // Antes, uma lista passava pela guarda, a inserção não casava e a reserialização gravava
    // `{"0":"fase1","id":"..."}` por cima: o conteúdo do usuário sumia, sem cópia e sem aviso.
    const lista = '["fase1", "fase2"]\n'
    writeFileSync(projectFile(), lista)

    const { problems } = buildGameData(project, path.join(workspace, 'saida'))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('identidade própria')
    expect(readFileSync(projectFile(), 'utf8')).toBe(lista)
  })

  test('a prévia não escreve no projeto do usuário, e mesmo assim identifica o jogo', () => {
    // `jogo:local` existe para ver o jogo rodando. Antes desta guarda ele gravava o `id` no
    // `projeto.json` — inclusive no do exemplo, que está no git — sem dizer uma palavra.
    const antes = '{ "name": "Pega Moedas" }\n'
    writeFileSync(projectFile(), antes)
    const output = path.join(workspace, 'previa')

    expect(buildGameData(project, output, { semearId: false }).problems).toEqual([])

    expect(readFileSync(projectFile(), 'utf8')).toBe(antes)
    // A identidade continua viajando no jogo.json: o que não acontece é a gravação.
    const identity = JSON.parse(readFileSync(path.join(output, 'jogo.json'), 'utf8')).identity
    expect(identity.appId).toMatch(/^com\.stealthy\.jogo\.pega-moedas-[0-9a-f]{8}$/)
  })

  test('id bem formado porém longo demais é recusado, e não vira pasta de save', () => {
    // A forma casar não basta: o teto existe porque o `appId` vira nome de pasta e chave de
    // registro, e o caminho instalado ainda tem de caber nos 260 do Windows. Sem esta guarda,
    // um `id` de 200 caracteres passava pelo editor e era trocado na exportação — mandando o
    // save de quem já jogava para outra pasta.
    const longo = `${'a'.repeat(200)}-1a2b3c4d`
    writeFileSync(projectFile(), JSON.stringify({ name: 'Pega Moedas', id: longo }))

    exportedIdentity('saida')

    expect(readProject().id).not.toBe(longo)
    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
  })

  test('id malformado que já está no arquivo não vira chave duplicada', () => {
    writeFileSync(projectFile(), '{\n  "name": "Pega Moedas",\n  "id": "MEU-JOGO"\n}\n')

    exportedIdentity('saida')
    const depois = readFileSync(projectFile(), 'utf8')

    // Uma chave `id` só: JSON com chave repetida é imprevisível pela RFC 8259.
    expect(depois.match(/"id"/g)).toHaveLength(1)
    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
  })

  test('semear o id não come o icon, nem na inserção nem na reserialização', () => {
    // O `icon` é campo que o `writeProjectId` não conhece, e ele reescreve o `projeto.json`
    // **do usuário**. Comendo a chave, o ícone do jogo desapareceria do projeto na primeira
    // exportação, calado — e o autor só descobriria na exportação seguinte, sem ícone.
    //
    // Os dois caminhos são provados aqui porque só um deles é o fácil: a inserção por linha
    // nem olha o conteúdo, mas a reserialização reescreve o arquivo inteiro a partir de um
    // objeto, e é ali que uma chave fora de uma lista conhecida se perderia.
    const inserted = '{\n  "name": "Pega Moedas",\n  "icon": "heroi.png"\n}\n'
    writeFileSync(projectFile(), inserted)

    exportedIdentity('saida-1')

    expect(readProject().icon).toBe('heroi.png')
    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
    // Pela inserção: a linha do `icon` continua escrita como o usuário a escreveu.
    expect(readFileSync(projectFile(), 'utf8')).toContain('"icon": "heroi.png"')

    // `id` malformado já no arquivo faz `inserivel` ser falso e cai na reserialização, que é
    // o caminho que reescreve tudo.
    writeFileSync(projectFile(), '{\n  "name": "Pega Moedas",\n  "icon": "heroi.png",\n  "id": "MEU-JOGO"\n}\n')

    exportedIdentity('saida-2')

    expect(readProject().icon).toBe('heroi.png')
    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
    expect(readFileSync(projectFile(), 'utf8').match(/"id"/g)).toHaveLength(1)
  })

  test('projeto.json que a inserção não entende cai na reserialização, sem perder dado', () => {
    // Formatação imprevista não pode custar o campo: melhor um arquivo reformatado que um
    // projeto sem identidade, que é o que faria o save de quem já joga sumir na atualização.
    writeFileSync(projectFile(), '{"name":"Pega Moedas","scale":3}')

    exportedIdentity('saida')

    expect(readProject()).toMatchObject({ name: 'Pega Moedas', scale: 3 })
    expect(readProject().id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
  })

  test('o id semeado é o que o nome produzia antes dele existir', () => {
    // É esta igualdade que faz um jogo já distribuído continuar na mesma pasta de save:
    // se ela quebrar, toda atualização apaga o progresso de quem já joga.
    nameProject('Projeto de exemplo')
    expect(exportedIdentity('saida').appId).toBe('com.stealthy.jogo.projeto-de-exemplo-468e3465')
  })

  test('renomear o jogo depois de exportado não muda o appId', () => {
    nameProject('Pega Moedas')
    const antes = exportedIdentity('saida-1')
    const id = readProject().id

    writeFileSync(projectFile(), JSON.stringify({ name: 'Pega Moedas 2', id }))
    const depois = exportedIdentity('saida-2')

    expect(depois.appId).toBe(antes.appId)
    expect(depois.productName).toBe('Pega Moedas 2')
    expect(depois.productName).not.toBe(antes.productName)
  })

  test('dois projetos de mesmo nome, com id próprio, não dividem save', () => {
    writeFileSync(projectFile(), JSON.stringify({ name: 'Pega Moedas', id: 'pega-moedas-aaaaaaaa' }))
    const first = exportedIdentity('saida-1')
    writeFileSync(projectFile(), JSON.stringify({ name: 'Pega Moedas', id: 'pega-moedas-bbbbbbbb' }))
    const second = exportedIdentity('saida-2')

    expect(second.productName).toBe(first.productName)
    expect(second.appId).not.toBe(first.appId)
  })

  test('id malformado é ignorado e semeado de novo, em vez de virar pasta', () => {
    for (const bad of ['../fuga', 'MAIUSCULA-aaaaaaaa', 'sem-digest', 'nul', '']) {
      writeFileSync(projectFile(), JSON.stringify({ name: 'Pega Moedas', id: bad }))
      expect(gameIdentity(readProject()).id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
    }
  })

  test('projeto sem nome cai na identidade de reserva do package.json', () => {
    const identity = exportedIdentity('saida')

    expect(identity.productName).toBe('Jogo Stealthy')
    expect(identity.appId).toMatch(/^com\.stealthy\.jogo\.jogo-stealthy-[0-9a-f]{8}$/)
  })

  test('nome que não serve de pasta é limpo, e dois deles seguem com appId diferente', () => {
    const colon = gameIdentity({ name: 'Herói: fuga' })
    const question = gameIdentity({ name: 'Herói? fuga' })

    expect(colon.productName).toBe('Herói fuga')
    expect(question.productName).toBe(colon.productName)
    expect(question.appId).not.toBe(colon.appId)
  })

  test('nome que não sobra nada, ou nome reservado do Windows, cai na reserva', () => {
    expect(gameIdentity({ name: '   ' }).productName).toBe('Jogo Stealthy')
    expect(gameIdentity({ name: 'CON' }).productName).toBe('Jogo Stealthy')
    expect(gameIdentity({ name: 42 }).productName).toBe('Jogo Stealthy')
    expect(gameIdentity(null).productName).toBe('Jogo Stealthy')
  })
})

describe('a saída que não pode ser apagada', () => {
  test('dentro do projeto, onde apagaria os scripts', () => {
    const { problems } = buildGameData(project, path.join(project, 'scripts'))

    expect(problems.join(' ')).toContain('fica dentro da pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })

  test('a própria pasta do projeto', () => {
    expect(buildGameData(project, project).problems.join(' ')).toContain('é a própria pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })

  test('acima do projeto', () => {
    expect(buildGameData(project, workspace).problems.join(' ')).toContain('contém a pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })

  test('uma pasta qualquer com arquivos, que não é exportação anterior', () => {
    const documents = path.join(workspace, 'Documentos')
    mkdirSync(documents)
    writeFileSync(path.join(documents, 'carta.txt'), 'importante')

    expect(buildGameData(project, documents).problems.join(' ')).toContain('Escolha uma pasta vazia')
    expect(readFileSync(path.join(documents, 'carta.txt'), 'utf8')).toBe('importante')
  })

  test('um jogo.json qualquer não autoriza apagar a pasta', () => {
    const notes = path.join(workspace, 'MeuJogo')
    mkdirSync(notes)
    writeFileSync(path.join(notes, 'jogo.json'), '{"ideias": []}')
    writeFileSync(path.join(notes, 'roteiro.txt'), 'importante')

    expect(buildGameData(project, notes).problems.join(' ')).toContain('Escolha uma pasta vazia')
    expect(existsSync(path.join(notes, 'roteiro.txt'))).toBe(true)
  })

  test('um projeto cujo nome começa com dois pontos não engana a conta', () => {
    const tricky = path.join(workspace, '..jogo')
    mkdirSync(path.join(tricky, 'scripts'), { recursive: true })
    writeFileSync(path.join(tricky, 'projeto.json'), '{}')

    expect(buildGameData(tricky, workspace).problems.join(' ')).toContain('contém a pasta do projeto')
    expect(existsSync(path.join(tricky, 'projeto.json'))).toBe(true)
  })
})

describe('o que vem do projeto e não é exportado', () => {
  test('nome de arquivo que o jogo recusaria abrir', () => {
    writeFileSync(path.join(project, 'assets', 'CON.png'), 'png')

    expect(buildGameData(project, path.join(workspace, 'saida')).problems.join(' ')).toContain(
      'assets/CON.png',
    )
  })

  /** Criar link no Windows pode exigir permissão; junção de pasta costuma passar. */
  const canLink = ((): boolean => {
    const probe = mkdtempSync(path.join(os.tmpdir(), 'stealthy-link-'))
    try {
      mkdirSync(path.join(probe, 'alvo'))
      symlinkSync(path.join(probe, 'alvo'), path.join(probe, 'atalho'), 'junction')
      return true
    } catch {
      return false
    } finally {
      // A sonda roda fora de qualquer teste, então erro aqui derruba o arquivo inteiro sem falhar
      // teste nenhum. Apagar pasta com junção dentro dá EPERM no Windows, e `force` só cobre ENOENT.
      try {
        rmSync(probe, { recursive: true, force: true })
      } catch { /* sobra em tmp é inofensiva */ }
    }
  })()

  test.skipIf(!canLink)('pasta de assets que é atalho para fora', () => {
    const outside = path.join(workspace, 'fora')
    mkdirSync(outside)
    writeFileSync(path.join(outside, 'id_rsa'), 'segredo')

    rmSync(path.join(project, 'assets'), { recursive: true })
    symlinkSync(outside, path.join(project, 'assets'), 'junction')

    const output = path.join(workspace, 'saida')
    expect(buildGameData(project, output).problems.join(' ')).toContain('assets/ é um atalho')
    expect(existsSync(output)).toBe(false)
  })

  test.skipIf(!canLink)('saída atrás de um atalho quebrado', () => {
    const gone = path.join(workspace, 'sumiu')
    mkdirSync(gone)
    symlinkSync(gone, path.join(workspace, 'quebrado'), 'junction')
    rmSync(gone, { recursive: true })

    const { problems } = buildGameData(project, path.join(workspace, 'quebrado', 'saida'))
    expect(problems.join(' ')).toContain('atrás de um atalho quebrado')
  })

  test.skipIf(!canLink)('saída atrás de um atalho que leva para dentro do projeto', () => {
    symlinkSync(project, path.join(workspace, 'atalho'), 'junction')

    const { problems } = buildGameData(project, path.join(workspace, 'atalho', 'scripts'))
    expect(problems.join(' ')).toContain('fica dentro da pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })
})
