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

/**
 * Lê o manifesto e a cena inicial de uma raiz já aberta.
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
    assetUrl: (relativePath) => store.assetUrl(relativePath),
  }
}
