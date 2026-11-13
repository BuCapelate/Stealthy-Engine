import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import layout from '../app/project/layout.json'
import projectExport from './project-export.cjs'

/**
 * A decisão do canal `project:export`. Três pontos sensíveis: de onde sai o caminho — a origem é
 * a cerca de disco e o destino é o seletor de pasta, nunca o renderer —, o que fica no disco
 * quando a exportação não sai, porque é só isso que a mensagem do botão pode prometer, e de quem
 * é o erro, porque frase que culpa a pasta errada manda o usuário consertar o que não quebrou.
 */

let workspace: string
let project: string

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-canal-exportar-'))
  project = path.join(workspace, 'meu-jogo')
  mkdirSync(project)
  writeFileSync(path.join(project, layout.projectFile), '{ "name": "Pega Moedas" }')
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

/** Uma montagem de mentira, carregada como a de verdade, que anota como foi chamada. */
function fakeBuild(problems: string[] = []) {
  const calls: Array<[string, string]> = []
  const received: unknown[][] = []
  const loadBuild = async () => async (projectDir: string, exportDir: string, ...rest: unknown[]) => {
    calls.push([projectDir, exportDir])
    received.push([projectDir, exportDir, ...rest])
    return { problems }
  }
  return { loadBuild, calls, received }
}

/** O erro que a exportação levantou: estes testes olham a frase e o `cause` dele. */
async function failureOf(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run()
  } catch (error) {
    return error as Error
  }
  throw new Error('esperava uma falha da exportação, e ela não falhou')
}

describe('de onde vem cada caminho', () => {
  test('a origem é a raiz da cerca de disco, e o destino é o do seletor de pasta', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')
    const { loadBuild, calls } = fakeBuild()

    const result = await projectExport.exportProject({
      projectRoot: () => project,
      chooseFolder: async () => chosen,
      loadBuild,
    })

    expect(calls).toEqual([[project, chosen]])
    expect(result).toEqual({ exportDir: chosen, problems: [] })
  })

  test('o siteDir dado por quem liga a exportação chega à montagem', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')
    const siteDir = path.join(workspace, 'resources', 'site')
    const { loadBuild, received } = fakeBuild()

    await projectExport.exportProject({
      projectRoot: () => project,
      chooseFolder: async () => chosen,
      siteDir,
      loadBuild,
    })

    expect(received).toEqual([[project, chosen, { siteDir }]])
  })

  test('sem siteDir a montagem recebe só os dois caminhos e as opções vazias', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')
    const { loadBuild, received } = fakeBuild()

    await projectExport.exportProject({
      projectRoot: () => project,
      chooseFolder: async () => chosen,
      loadBuild,
    })

    expect(received).toEqual([[project, chosen, {}]])
  })

  test('sem projeto aberto recusa com a frase da borda, e o seletor nem abre', async () => {
    let opened = false

    await expect(
      projectExport.exportProject({
        projectRoot: () => null,
        chooseFolder: async () => {
          opened = true
          return path.join(workspace, 'jogo-pronto')
        },
        loadBuild: fakeBuild().loadBuild,
      }),
    ).rejects.toThrow('Exportar o jogo: Nenhum projeto aberto.')

    expect(opened).toBe(false)
  })

  test('cancelar o seletor devolve null e não monta nada', async () => {
    const { loadBuild, calls } = fakeBuild()

    const result = await projectExport.exportProject({
      projectRoot: () => project,
      chooseFolder: async () => null,
      loadBuild,
    })

    expect(result).toBeNull()
    expect(calls).toEqual([])
  })
})

describe('o que volta quando a exportação não sai', () => {
  test('problema previsto volta como problema, para o editor mostrar a frase', async () => {
    const problems = ['a saída C:\\Documentos já tem arquivos e não é uma exportação anterior.']
    const chosen = path.join(workspace, 'documentos')

    const result = await projectExport.exportProject({
      projectRoot: () => project,
      chooseFolder: async () => chosen,
      loadBuild: fakeBuild(problems).loadBuild,
    })

    expect(result).toEqual({ exportDir: chosen, problems })
  })

  test('erro imprevisto da montagem sai em pt-BR, sem o código do sistema na frase', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')
    const denied = Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' })

    const failure = await failureOf(() =>
      projectExport.exportProject({
        projectRoot: () => project,
        chooseFolder: async () => chosen,
        loadBuild: async () => () => {
          throw denied
        },
      }),
    )

    expect(failure.message).toContain(`Exportar o jogo: não deu para montar a pasta ${chosen}`)
    expect(failure.message).toContain('a montagem parou no meio e o jogo não saiu')
    // O código do sistema não entra na frase: ele não diz a quem usa o editor o que fazer, e a
    // tradução desses códigos para pt-BR já existe na cerca de disco. O desenvolvedor lê o
    // código no `cause`; duplicar a tabela aqui criaria duas verdades para o mesmo texto.
    expect(failure.message).not.toContain('EACCES')
    expect(failure.cause).toBe('EACCES')
  })

  test('montagem que rejeita sem valor nenhum não vira frase com "undefined"', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')

    const failure = await failureOf(() =>
      projectExport.exportProject({
        projectRoot: () => project,
        chooseFolder: async () => chosen,
        loadBuild: async () => () => Promise.reject(),
      }),
    )

    expect(failure.message).not.toContain('undefined')
    expect(failure.message).not.toContain('[object Object]')
    expect(failure.cause).toBe(projectExport.UNKNOWN_REASON)
  })
})

describe('erro de instalação não é erro da pasta que o usuário escolheu', () => {
  test('montagem que não carrega diz que é da instalação, e o seletor nem abre', async () => {
    let opened = false
    const missing = Object.assign(new Error('Cannot find module build-export.mjs'), {
      code: 'ERR_MODULE_NOT_FOUND',
    })

    const failure = await failureOf(() =>
      projectExport.exportProject({
        projectRoot: () => project,
        chooseFolder: async () => {
          opened = true
          return path.join(workspace, 'jogo-pronto')
        },
        loadBuild: async () => {
          throw missing
        },
      }),
    )

    expect(failure.message).toBe(`Exportar o jogo: ${projectExport.TOOL_UNAVAILABLE}`)
    expect(failure.message).toContain('instalação da engine')
    // A frase da montagem mandaria o usuário trocar de pasta e dar permissão sem nada resolver.
    expect(failure.message).not.toContain('não deu para montar a pasta')
    expect(failure.message).not.toContain('ERR_MODULE_NOT_FOUND')
    expect(failure.cause).toBe('ERR_MODULE_NOT_FOUND')
    expect(opened).toBe(false)
  })

  test('módulo que carrega sem a função cai na mesma frase, e não na do destino', async () => {
    const failure = await failureOf(() =>
      projectExport.exportProject({
        projectRoot: () => project,
        chooseFolder: async () => path.join(workspace, 'jogo-pronto'),
        loadBuild: async () => undefined,
      }),
    )

    expect(failure.message).toBe(`Exportar o jogo: ${projectExport.TOOL_UNAVAILABLE}`)
    expect(String(failure.cause)).toContain('buildExportFolder')
  })
})

describe('a ponte com o módulo que monta a pasta', () => {
  // O import traz o compilador do TypeScript (24 MB) e, com a suíte em paralelo, passa de 5 s.
  test('o módulo ESM carrega a partir desta casca CJS', async () => {
    expect(typeof (await projectExport.loadBuildExportFolder())).toBe('function')
  }, 20_000)

  test('a decisão não depende do Electron, senão não haveria como testá-la', () => {
    const source = readFileSync(path.join(import.meta.dirname, 'project-export.cjs'), 'utf8')
    expect(source).not.toContain("require('electron')")
  })
})

describe('o que fica no destino quando a exportação não sai', () => {
  /** Um site de mentira que passa pela conferência: a montagem acha a página do jogo nele. */
  function fakeSite() {
    const site = path.join(workspace, 'out-de-mentira')
    mkdirSync(site)
    writeFileSync(path.join(site, `${layout.gamePage}.html`), '<html lang="pt-BR"></html>')
    return site
  }

  /** A montagem de verdade, com o site que o teste escolher. */
  const exportWith = async (exportDir: string, siteDir: string) => {
    const buildExportFolder = await projectExport.loadBuildExportFolder()
    return projectExport.exportProject({
      projectRoot: () => project,
      chooseFolder: async () => exportDir,
      loadBuild: async () => (projectDir: string, target: string) =>
        buildExportFolder(projectDir, target, { siteDir, semearId: false }),
    })
  }

  /** O site que não existe: é o problema conferido antes da primeira escrita. */
  const exportWithMissingSite = (exportDir: string) =>
    exportWith(exportDir, path.join(workspace, 'out-que-nao-existe'))

  test('o destino não é criado quando a montagem recusa antes de escrever', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')

    const result = await exportWithMissingSite(chosen)

    expect(result?.problems.length).toBeGreaterThan(0)
    expect(existsSync(chosen)).toBe(false)
  })

  test('destino que não serve de pasta volta como problema, e o disco fica como estava', async () => {
    const chosen = path.join(workspace, 'nao-sou-pasta.txt')
    writeFileSync(chosen, 'arquivo do usuário')

    const result = await exportWithMissingSite(chosen)

    expect(result?.problems).toContain(`a saída ${chosen} é um arquivo, e não uma pasta.`)
    expect(readFileSync(chosen, 'utf8')).toBe('arquivo do usuário')
  })

  test('o projeto do usuário não é tocado quando a montagem recusa', async () => {
    await exportWithMissingSite(path.join(workspace, 'jogo-pronto'))

    expect(readFileSync(path.join(project, layout.projectFile), 'utf8')).toBe('{ "name": "Pega Moedas" }')
  })

  test('problema achado depois da marca deixa a pasta e a marca no destino', async () => {
    // A marca vai ao disco antes de a montagem olhar o projeto do usuário (decisão 97), então
    // este problema é de outra classe: aqui o destino já existe quando o erro aparece, e a
    // mensagem do botão não pode prometer que nada ficou lá.
    writeFileSync(path.join(project, layout.projectFile), 'isto não é json')
    const chosen = path.join(workspace, 'jogo-pronto')

    const result = await exportWith(chosen, fakeSite())

    expect(result?.problems.join(' ')).toContain(layout.projectFile)
    expect(existsSync(path.join(chosen, layout.exportMarker))).toBe(true)
    // A pasta dos dados, essa não: a montagem dela confere tudo antes de apagar e criar.
    expect(existsSync(path.join(chosen, layout.gameDataFolder))).toBe(false)
  })
})

describe('um pedido de exportação em voo por vez', () => {
  /** Uma montagem que fica parada até o teste soltá-la, para os dois pedidos se cruzarem. */
  function heldBuild() {
    const calls: Array<[string, string]> = []
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const loadBuild = async () => async (projectDir: string, exportDir: string) => {
      calls.push([projectDir, exportDir])
      await held
      return { problems: [] }
    }
    return { loadBuild, calls, release }
  }

  /** Esvazia a fila de microtarefas, para o segundo pedido ir até onde ele conseguir ir. */
  const settle = () => new Promise((resolve) => setImmediate(resolve))

  test('o segundo pedido é recusado em pt-BR, e não abre um segundo seletor de pasta', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')
    const build = heldBuild()
    let openings = 0

    const runExport = projectExport.oneExportAtATime(() =>
      projectExport.exportProject({
        projectRoot: () => project,
        chooseFolder: async () => {
          openings += 1
          return chosen
        },
        loadBuild: build.loadBuild,
      }),
    )

    // O duplo clique: os dois pedidos entram no canal antes de o primeiro terminar.
    const first = runExport()
    const second = runExport()
    const refusal = second.then(
      () => null,
      (error: Error) => error,
    )
    await settle()

    // Sem a trava, o segundo chega ao seletor e a uma segunda montagem sobre o mesmo destino, que
    // apagaria e recopiaria por cima da primeira.
    expect(openings).toBe(1)
    expect(build.calls).toEqual([[project, chosen]])

    build.release()
    await expect(first).resolves.toEqual({ exportDir: chosen, problems: [] })
    // A frase diz onde aconteceu e o que está acontecendo, que é o que o editor mostra.
    expect((await refusal)?.message).toBe(
      `Exportar o jogo: ${projectExport.EXPORT_IN_PROGRESS}`,
    )
  })

  test('terminada a primeira, o pedido seguinte passa', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')
    const { loadBuild, calls } = fakeBuild()
    let openings = 0

    const runExport = projectExport.oneExportAtATime(() =>
      projectExport.exportProject({
        projectRoot: () => project,
        chooseFolder: async () => {
          openings += 1
          return chosen
        },
        loadBuild,
      }),
    )

    await runExport()
    await runExport()

    expect(calls).toHaveLength(2)
    expect(openings).toBe(2)
  })

  test('exportação que falha não deixa o canal travado até o editor fechar', async () => {
    const chosen = path.join(workspace, 'jogo-pronto')
    const { loadBuild, calls } = fakeBuild()
    let broken = true

    const runExport = projectExport.oneExportAtATime(() =>
      projectExport.exportProject({
        projectRoot: () => project,
        chooseFolder: async () => chosen,
        loadBuild: broken
          ? async () => {
              throw new Error('Cannot find module build-export.mjs')
            }
          : loadBuild,
      }),
    )

    await expect(runExport()).rejects.toThrow(projectExport.TOOL_UNAVAILABLE)
    broken = false
    await runExport()

    expect(calls).toEqual([[project, chosen]])
  })

  test('a trava mora no fecho da ligação, e não num estado escondido no módulo', async () => {
    // Duas ligações independentes não se enxergam. Quem garante que existe uma só é o main.cjs,
    // e é por isso que o teste abaixo olha o registro do canal lá.
    const first = heldBuild()
    const second = heldBuild()
    const wire = (build: ReturnType<typeof heldBuild>) =>
      projectExport.oneExportAtATime(() =>
        projectExport.exportProject({
          projectRoot: () => project,
          chooseFolder: async () => path.join(workspace, 'jogo-pronto'),
          loadBuild: build.loadBuild,
        }),
      )

    const running = [wire(first)(), wire(second)()]
    first.release()
    second.release()
    await Promise.all(running)

    expect(first.calls).toHaveLength(1)
    expect(second.calls).toHaveLength(1)
  })

  test('o que o canal recebeu do renderer morre na trava, e não chega ao corpo', async () => {
    // O `invoke` manda o evento e o que mais o renderer quiser junto. Se a trava repassasse isso,
    // bastaria a exportação ganhar um destino, um `siteDir` ou um `semearId` por parâmetro para
    // ele passar a vir do renderer sem ninguém reescrever uma linha de validação.
    const seen: unknown[][] = []
    const runExport = projectExport.oneExportAtATime((...args: unknown[]) => {
      seen.push(args)
      return Promise.resolve(null)
    })

    // O `as` é o ponto do teste: o tipo já diz que a ligação não aceita argumento, e é justamente
    // a chamada que o tipo proíbe — a que um `invoke` faria — que precisa ser provada inofensiva.
    const asTheChannelCalls = runExport as (...args: unknown[]) => Promise<unknown>
    await asTheChannelCalls({ sender: 'evento de mentira' }, path.join(workspace, 'destino'))

    expect(seen).toEqual([[]])
  })

  test('trava por texto: o canal do editor registra a exportação travada, sem repassar argumento', () => {
    // Trava de **ligação por texto**: o `main.cjs` só roda dentro do Electron, então o que dá para
    // conferir daqui é o que está escrito nele. Por isso o padrão tolera espaço e quebra de linha —
    // travar a formatação reprovaria o gate sem regressão nenhuma.
    const main = readFileSync(path.join(import.meta.dirname, 'main.cjs'), 'utf8')

    // `() => runExport()` e não `runExport`: a ligação larga o que o `invoke` trouxe do renderer,
    // e os parênteses vazios são o ponto. Com o argumento repassado, uma exportação que amanhã
    // aceite um destino por parâmetro passaria a aceitá-lo de quem pede pelo canal.
    expect(main).toMatch(
      /handleProject\(\s*'project:export',\s*\(\s*\)\s*=>\s*runExport\(\s*\)\s*,?\s*\)/,
    )
    expect(main).toMatch(/const runExport = projectExport\.oneExportAtATime\(/)
    // A montagem é chamada uma vez só no arquivo, e de dentro da trava: fora dela, o duplo
    // clique voltava a abrir dois seletores.
    expect(main.match(/projectExport\.exportProject\(/g)).toHaveLength(1)
    expect(main.indexOf('projectExport.exportProject(')).toBeGreaterThan(
      main.indexOf('projectExport.oneExportAtATime('),
    )
  })
})
