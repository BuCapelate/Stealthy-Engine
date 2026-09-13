import { FOLDERS, PROJECT_FILE, scenePath, scriptPath } from './format'

/** De onde os arquivos do projeto vêm. */
export type StoreKind = 'electron' | 'memory'

/** Tudo que o editor precisa do disco. Quem implementa decide se é disco de verdade. */
export interface ProjectStore {
  readonly kind: StoreKind
  /** A raiz aberta agora, ou null. */
  root(): Promise<string | null>
  /** Pede ao usuário para escolher um projeto. Devolve a raiz, ou null se cancelar. */
  pick(): Promise<string | null>
  readFile(relativePath: string): Promise<string>
  writeFile(relativePath: string, contents: string): Promise<void>
  list(relativePath: string): Promise<string[]>
  /** URL que o navegador consegue carregar para um asset do projeto. */
  assetUrl(relativePath: string): string
}

/** O disco de verdade, atrás do guarda de raiz que vive no processo de sistema. */
class ElectronProjectStore implements ProjectStore {
  readonly kind = 'electron' as const

  private get bridge(): StealthyBridge['project'] {
    const bridge = window.stealthy?.project
    if (bridge === undefined) throw new Error('A ponte com o Electron não está disponível.')
    return bridge
  }

  root() {
    return this.bridge.root()
  }

  pick() {
    return this.bridge.pick()
  }

  readFile(relativePath: string) {
    return this.bridge.readFile(relativePath)
  }

  writeFile(relativePath: string, contents: string) {
    return this.bridge.writeFile(relativePath, contents)
  }

  list(relativePath: string) {
    return this.bridge.list(relativePath)
  }

  assetUrl(relativePath: string) {
    return this.bridge.assetUrl(relativePath)
  }
}

const DEMO_ROOT = 'projeto-exemplo (em memória)'

/**
 * Os assets do exemplo não passam pelo mapa de arquivos: são binários, e quem os serve
 * no navegador é o Next, de public/exemplo/. Ficam nomeados aqui para o painel de assets
 * ter o que mostrar com `npm run dev`.
 */
const DEMO_ASSETS = ['heroi.png', 'moeda.png', 'moeda.wav']

/**
 * Os scripts do exemplo vêm por busca no servidor, do mesmo `public/exemplo/`, porque
 * o registro de módulos precisa do **texto** do arquivo, e um import comum devolveria
 * a classe já compilada. A cópia em `examples/` é a que vale para o disco, e um teste
 * garante que as duas são iguais.
 */
const DEMO_SCRIPT_FILES = ['Heroi.ts', 'Moeda.ts', 'Moeda.blocos.json']

/** O texto de um arquivo servido pelo Next, em `public/`. */
async function fetchText(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`O exemplo não carregou "${url}": o servidor respondeu ${response.status}.`)
  }
  return response.text()
}

/**
 * O que roda no navegador, com `npm run dev`. Serve o projeto de exemplo e aceita
 * gravação, que vive só enquanto a aba estiver aberta. Salvar de verdade é no app.
 */
class MemoryProjectStore implements ProjectStore {
  readonly kind = 'memory' as const

  private opened = false
  private files = new Map<string, string>()

  /**
   * O projeto de exemplo entra por import dinâmico de propósito: com import estático
   * ele iria junto no pacote do app, onde esta classe nunca chega a ser criada.
   */
  private async seed(): Promise<void> {
    if (this.files.size > 0) return

    const [project, scene, ...scripts] = await Promise.all([
      import('@/examples/projeto-exemplo/projeto.json'),
      import('@/examples/projeto-exemplo/cenas/fase1.json'),
      // Nome junto do texto: casar por posição de array quebra calado ao mexer na lista.
      ...DEMO_SCRIPT_FILES.map(async (name) => ({
        name,
        source: await fetchText(`/exemplo/scripts/${name}`),
      })),
    ])

    this.files.set(PROJECT_FILE, JSON.stringify(project.default, null, 2))
    this.files.set(scenePath('fase1'), JSON.stringify(scene.default, null, 2))

    for (const script of scripts) this.files.set(scriptPath(script.name), script.source)
  }

  async root() {
    return this.opened ? DEMO_ROOT : null
  }

  async pick() {
    await this.seed()
    this.opened = true
    return DEMO_ROOT
  }

  async readFile(relativePath: string) {
    await this.seed()

    const contents = this.files.get(relativePath)
    if (contents === undefined) {
      throw new Error(`O arquivo "${relativePath}" não existe no projeto de exemplo.`)
    }
    return contents
  }

  async writeFile(relativePath: string, contents: string) {
    this.files.set(relativePath, contents)
  }

  async list(relativePath: string) {
    const prefix = `${relativePath}/`

    // Conjunto, e não lista: gravar por cima de um asset do exemplo mostraria o
    // mesmo nome duas vezes no painel.
    const names = new Set(relativePath === FOLDERS.assets ? DEMO_ASSETS : [])

    for (const key of this.files.keys()) {
      if (key.startsWith(prefix)) names.add(key.slice(prefix.length))
    }
    return [...names]
  }

  /** Os assets do exemplo já são servidos pelo Next, em `public/exemplo/`. */
  assetUrl(relativePath: string) {
    return `/exemplo/${relativePath.slice(`${FOLDERS.assets}/`.length)}`
  }
}

let store: ProjectStore | null = null

/** A camada de armazenamento desta sessão: Electron quando houver, memória quando não. */
export function projectStore(): ProjectStore {
  if (store === null) {
    const hasBridge = typeof window !== 'undefined' && window.stealthy?.project !== undefined
    store = hasBridge ? new ElectronProjectStore() : new MemoryProjectStore()
  }
  return store
}
