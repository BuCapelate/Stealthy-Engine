import { PROJECT_FILE, scenePath } from './format'
import { ProjectFormatError, readProjectFile, readSceneFile } from './validate'

import type { ProjectFile, SceneFile } from './format'
import type { ProjectStore } from './store'

/** Um projeto lido e validado, pronto para virar jogo. */
export interface OpenProject {
  root: string
  project: ProjectFile
  /** Nome do arquivo da cena aberta, sem a extensão. */
  sceneName: string
  scene: SceneFile
  /** O JSON da cena como veio do disco. A gravação parte dele para não perder campo. */
  rawScene: unknown
  /**
   * Todas as cenas do projeto, por nome. É daqui que a troca de cena do jogo se serve:
   * `game.goToScene('fase2')` precisa da cena **em memória**, porque o carregador que a
   * engine chama na troca é síncrono.
   */
  scenes: Record<string, SceneFile>
  /** Transforma um caminho do projeto na URL que o navegador carrega. */
  assetUrl: (relativePath: string) => string
}

function parse(contents: string, file: string): unknown {
  try {
    return JSON.parse(contents)
  } catch {
    throw new ProjectFormatError(file, 'não é um JSON válido')
  }
}

function describe(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

async function readScene(store: ProjectStore, name: string): Promise<SceneFile> {
  const path = scenePath(name)

  let contents: string
  try {
    contents = await store.readFile(path)
  } catch (problem) {
    // Borda de formato de projeto: o arquivo pode faltar porque alguém apagou a cena e
    // deixou o nome na lista. A frase diz as duas pontas, porque o conserto é uma das duas.
    throw new ProjectFormatError(
      path,
      `a cena "${name}" está na lista de cenas do ${PROJECT_FILE}, mas o arquivo dela não foi lido. ${describe(problem)}`,
    )
  }

  return readSceneFile(parse(contents, path), path)
}

/**
 * As cenas que o `projeto.json` lista, lidas do disco de uma vez.
 *
 * Acontece na abertura, e não na hora da troca, porque o `SceneLoader` da engine é
 * síncrono e ler disco não é. Em `already` vai a cena que quem chama já tem em mãos —
 * no editor, a da tela, com o que ainda não foi gravado —, para não ler o mesmo arquivo
 * duas vezes nem perder edição que não está no disco.
 */
export async function readScenes(
  store: ProjectStore,
  project: ProjectFile,
  already: Readonly<Record<string, SceneFile>> = {},
): Promise<Record<string, SceneFile>> {
  // Conjunto das chaves próprias, e não `already[name] !== undefined`: uma cena chamada
  // `__proto__` acharia o protótipo do objeto e não seria lida.
  const inHand = new Set(Object.keys(already))
  const missing = project.scenes.filter((name) => !inHand.has(name))

  // Nome junto da cena: casar por posição de array quebra calado ao mexer na lista.
  const read = await Promise.all(
    missing.map(async (name) => ({ name, file: await readScene(store, name) })),
  )

  const scenes: Record<string, SceneFile> = { ...already }
  for (const loaded of read) scenes[loaded.name] = loaded.file

  return scenes
}

/**
 * Lê o manifesto e as cenas de uma raiz já aberta: a inicial, que é a que o editor abre,
 * e as outras, que o jogo precisa ter em memória para trocar de cena.
 * Erro de formato sobe como ProjectFormatError, com o caminho do problema na mensagem.
 */
export async function openProject(store: ProjectStore, root: string): Promise<OpenProject> {
  const project = readProjectFile(
    parse(await store.readFile(PROJECT_FILE), PROJECT_FILE),
    PROJECT_FILE,
  )

  // O caminho vai como prefixo do erro: com várias cenas, "cena.entities[3].x" não
  // diria qual arquivo está quebrado.
  const startPath = scenePath(project.startScene)
  const rawScene = parse(await store.readFile(startPath), startPath)
  const scene = readSceneFile(rawScene, startPath)

  return {
    root,
    project,
    sceneName: project.startScene,
    scene,
    rawScene,
    // A inicial já está lida, e o validador garante que ela está na lista: sem isto, o
    // arquivo dela seria lido duas vezes a cada abertura.
    scenes: await readScenes(store, project, { [project.startScene]: scene }),
    assetUrl: (relativePath) => store.assetUrl(relativePath),
  }
}
