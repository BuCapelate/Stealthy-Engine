import { describe, expect, test } from 'vitest'

import projectExport from '@/electron/project-export.cjs'

import layout from '../project/layout.json'

import { exportFailure, exportMessages } from './exportResult'

/** As frases reais do `outputProblem` (tools/build-game.mjs) para a pasta que a exportação recusa. */
const PROTECTIVE_PROBLEMS = [
  String.raw`a saída D:\Projeto é a própria pasta do projeto.`,
  String.raw`a saída D:\Projeto\out fica dentro da pasta do projeto, e montá-la apagaria arquivos dele.`,
  String.raw`a saída D:\ contém a pasta do projeto, e montá-la apagaria o projeto.`,
  String.raw`a saída D:\Docs é um arquivo, e não uma pasta.`,
  String.raw`a saída D:\Docs já tem arquivos e não é uma exportação anterior. Escolha uma pasta vazia, ou apague esta se ela sobrou de uma exportação que parou no meio.`,
]

/**
 * `{ exportDir, problems }` com `problems` cheio é um objeto verdadeiro: o que separa
 * "exportou" de "não saiu" é o tamanho da lista, e é isso que estes testes seguram.
 */
describe('exportMessages', () => {
  test('cancelar o seletor não é erro', () => {
    const messages = exportMessages(null)

    expect(messages).toHaveLength(1)
    expect(messages.some((message) => message.kind === 'erro')).toBe(false)
  })

  test('sem problemas, diz onde ficou, o que há lá e que o instalador não é este passo', () => {
    const messages = exportMessages({ exportDir: String.raw`C:\Jogos\Saida`, problems: [], artifacts: [] })

    expect(messages).toHaveLength(1)
    expect(messages[0].kind).toBe('info')
    expect(messages[0].text).toContain(String.raw`C:\Jogos\Saida`)
    expect(messages[0].text).toContain(`"${layout.gameSiteFolder}"`)
    expect(messages[0].text).toContain(`"${layout.gameDataFolder}"`)
    expect(messages[0].text).toMatch(/Esta pasta não tem executável nem instalador; para gerá-los, exporte de novo/)
    expect(messages[0].text).not.toMatch(/Jogo (montado|exportado|pronto)/)
  })

  // A exportação grava o `id` no `projeto.json` do usuário, e o sucesso tem de dizer isso para
  // o arquivo alterado no controle de versão não ser surpresa. O texto exato não é o que se prende.
  test('sem problemas, avisa que a exportação registra a identidade do jogo no projeto.json', () => {
    const [message] = exportMessages({ exportDir: '/jogos/saida', problems: [], artifacts: [] })

    expect(message.text).toContain(layout.projectFile)
    expect(message.text).toMatch(/identidade/)
  })

  test('com problemas, não vira sucesso nem cita o destino como exportado', () => {
    const messages = exportMessages({ exportDir: String.raw`C:\Jogos\Saida`, problems: ['Faltou X.'], artifacts: [] })
    const text = messages.map((message) => message.text).join('\n')

    expect(messages.every((message) => message.kind === 'erro')).toBe(true)
    expect(text).toContain('não foi exportado')
    expect(text).not.toMatch(/Jogo (montado|exportado) em|Pasta de exportação pronta/)
  })

  test('repete as frases dos problemas sem alterá-las', () => {
    const problems = ['Falta o arquivo "a.ts"', 'Cena inválida: x.', 'Terceira  frase ']
    const messages = exportMessages({ exportDir: String.raw`D:\Saida`, problems, artifacts: [] })

    expect(messages.slice(1).map((message) => message.text)).toEqual(problems)
  })

  test('a linha fixa do fracasso não dá conselho nem promete destino intacto', () => {
    const [headline] = exportMessages({ exportDir: String.raw`D:\Saida`, problems: ['x'], artifacts: [] })

    expect(headline.text).toBe('O jogo não foi exportado.')
  })

  // A pasta é recusada em todos estes casos, e recusaria de novo: mandar exportar de novo para
  // ela é mandar insistir no que protege o projeto, e contradiz a frase que o canal mostra logo abaixo.
  test.each(PROTECTIVE_PROBLEMS)('com o problema protetor "%s", a linha fixa não manda reexportar nem contradiz', (problem) => {
    const messages = exportMessages({ exportDir: String.raw`D:\Saida`, problems: [problem], artifacts: [] })

    expect(messages.map((message) => message.text)).toEqual(['O jogo não foi exportado.', problem])
    expect(messages[0].text).not.toMatch(/de novo|novamente|substitui|reexport|nada (foi|ficou)|intact/i)
    expect(messages[0].text).not.toContain('D:')
  })
})

describe('exportMessages com o jogo pronto', () => {
  const artifacts = [
    String.raw`C:\Jogos\Saida\jogo-pronto\Jogo Setup 1.0.0.exe`,
    String.raw`C:\Jogos\Saida\jogo-pronto\win-unpacked`,
    '/jogos/saida/jogo-pronto/jogo-1.0.0.tar.gz',
  ]

  test('diz onde saiu, o que há lá e que leva cerca de 15 minutos', () => {
    const messages = exportMessages({ exportDir: String.raw`C:\Jogos\Saida`, problems: [], artifacts })

    expect(messages).toHaveLength(1)
    expect(messages[0].kind).toBe('info')
    expect(messages[0].text).toContain(String.raw`C:\Jogos\Saida`)
    for (const artifact of artifacts) expect(messages[0].text).toContain(artifact)
    expect(messages[0].text).toMatch(/instalador/)
    expect(messages[0].text).toMatch(/pasta/)
    expect(messages[0].text).toMatch(/\.tar\.gz|Linux/)
    expect(messages[0].text).toMatch(/15 minutos/)
    expect(messages[0].text).not.toMatch(/Esta pasta não tem executável/)
  })

  test('avisa que a exportação registra a identidade do jogo no projeto.json', () => {
    const messages = exportMessages({ exportDir: '/s', problems: [], artifacts })

    expect(messages[0].text).toMatch(/identidade/)
    expect(messages[0].text).toContain('projeto.json')
  })

  test('com problemas, os artefatos não são anunciados', () => {
    const messages = exportMessages({ exportDir: '/s', problems: ['Faltou X.'], artifacts })

    expect(messages.every((message) => message.kind === 'erro')).toBe(true)
    expect(messages.map((message) => message.text).join(' ')).not.toContain('jogo-pronto')
  })
})

describe('exportFailure', () => {
  test('mantém a frase em pt-BR do empacotamento do jogo pronto', () => {
    const wrapped = new Error(
      "Error invoking remote method 'project:export': Error: Gerar o jogo: o empacotamento parou no passo 3.",
    )

    expect(exportFailure(wrapped)).toBe('Gerar o jogo: o empacotamento parou no passo 3.')
  })

  test('corta o prefixo em inglês que o Electron põe na rejeição', () => {
    const wrapped = new Error(
      "Error invoking remote method 'project:export': Error: Exportar o jogo: já tem uma exportação acontecendo.",
    )

    expect(exportFailure(wrapped)).toBe('Exportar o jogo: já tem uma exportação acontecendo.')
  })

  // O marcador que `exportFailure` procura é copiado de `electron/project-export.cjs`, que não dá
  // para importar no renderer. Aqui ele é conferido contra os erros que o canal levanta de verdade,
  // um por ponto de `throw`: se o `WHERE` de lá mudar, a frase em pt-BR some e este teste cai.
  const CHANNEL_FAILURES: [string, () => Promise<unknown>][] = [
    [
      'sem projeto aberto',
      () => projectExport.exportProject({ projectRoot: () => null, chooseFolder: async () => null }),
    ],
    [
      'montagem que não carrega',
      () =>
        projectExport.exportProject({
          projectRoot: () => '/projeto',
          chooseFolder: async () => '/saida',
          loadBuild: async () => {
            throw new Error('sem a montagem')
          },
        }),
    ],
    [
      'montagem que para no meio',
      () =>
        projectExport.exportProject({
          projectRoot: () => '/projeto',
          chooseFolder: async () => '/saida',
          loadBuild: async () => () => {
            throw new Error('disco')
          },
        }),
    ],
    [
      'exportação já em andamento',
      async () => {
        let release: () => void = () => undefined
        const run = projectExport.oneExportAtATime(
          () =>
            new Promise<null>((resolve) => {
              release = () => resolve(null)
            }),
        )
        const first = run()

        try {
          await run()
        } finally {
          release()
          await first
        }
      },
    ],
  ]

  test.each(CHANNEL_FAILURES)('a frase real do canal (%s) sobrevive ao embrulho do Electron', async (_name, fail) => {
    const real = await fail().then(
      () => null,
      (error: unknown) => error,
    )
    if (!(real instanceof Error)) throw new Error('esperava que o canal levantasse um erro')

    const wrapped = new Error(`Error invoking remote method 'project:export': Error: ${real.message}`)

    expect(exportFailure(wrapped)).toBe(real.message)
  })

  test('sem o marcador do canal, cai numa frase própria em pt-BR sem repetir o inglês', () => {
    const text = exportFailure(new Error('Error invoking remote method x: boom'))

    expect(text).not.toContain('invoking')
    expect(text).toContain('não foi exportado')
  })

  test('aceita o que não é Error', () => {
    expect(exportFailure('Exportar o jogo: sem projeto.')).toBe('Exportar o jogo: sem projeto.')
    expect(exportFailure(undefined)).toContain('não foi exportado')
  })
})
