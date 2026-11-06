import type * as Monaco from 'monaco-editor'

/**
 * Traz o Monaco para a memória e ensina a ele o que é `stealthy`.
 *
 * O Monaco vem de `public/monaco`, por cópia local, e não do empacotador nem de CDN:
 * ele carrega os próprios workers por caminho, e o aplicativo tem que abrir sem
 * internet. Quem põe a pasta lá é o `npm install`.
 */

/** A API do Monaco, como o resto do editor a enxerga. */
export type MonacoApi = typeof Monaco

/** Onde a cópia local mora, servida pelo Next. */
const MONACO_ROOT = '/monaco/vs'

/**
 * As mensagens do Monaco em pt-BR. Entram como script comum, antes do carregador,
 * porque o arquivo só preenche uma variável global: pedi-lo pelo caminho oficial,
 * na configuração `vs/nls`, trava o carregamento — o AMD espera um `define` que
 * esse arquivo não tem.
 */
const MESSAGES = `${MONACO_ROOT}/nls/lang/pt-br.js`

/** As declarações da engine, geradas por `npm run types`. */
const TYPES_ROOT = '/types/stealthy'

/**
 * O caminho em que as declarações são registradas. É `node_modules/stealthy` de
 * propósito: assim o `import ... from 'stealthy'` do usuário resolve pela mesma
 * regra de sempre, sem truque de configuração.
 */
const TYPES_AT = 'file:///node_modules/stealthy'

/** O carregador AMD que o Monaco usa, que ele mesmo instala no window. */
interface AmdLoader {
  (modules: string[], ready: () => void): void
  config(options: { paths: Record<string, string> }): void
}

interface MonacoWindow {
  require?: AmdLoader
  monaco?: MonacoApi
}

function amdWindow(): MonacoWindow {
  return window as unknown as MonacoWindow
}

/**
 * O texto de um arquivo servido pelo Next. Confere a resposta: sem isto, uma página
 * de erro 404 viraria o conteúdo de uma declaração, e o autocomplete passaria a
 * mentir em vez de avisar.
 */
async function fetchFile(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(
      `O editor de código não achou "${url}": o servidor respondeu ${response.status}.`,
    )
  }
  return response.text()
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(`O editor de código não carregou: ${src}`))
    document.head.appendChild(script)
  })
}

export const EDITOR_THEME = 'stealthy-escuro'

let pending: Promise<MonacoApi> | null = null

/** Carrega o Monaco. Chamar várias vezes devolve a mesma carga. */
export function loadMonaco(): Promise<MonacoApi> {
  pending ??= (async () => {
    // A interface da engine é em pt-BR, e a do editor de código também. O erro de
    // tipo continua em inglês: ele vem do compilador, e não do Monaco.
    await loadScript(MESSAGES)
    await loadScript(`${MONACO_ROOT}/loader.js`)

    const amd = amdWindow().require
    if (amd === undefined) throw new Error('O carregador do editor de código não apareceu.')

    amd.config({ paths: { vs: MONACO_ROOT } })
    await new Promise<void>((resolve) => amd(['vs/editor/editor.main'], resolve))

    const api = amdWindow().monaco
    if (api === undefined) throw new Error('O editor de código não terminou de carregar.')

    // O Monaco não lê variável CSS: as cores abaixo são as de app/globals.css, algumas com transparência.
    api.editor.defineTheme(EDITOR_THEME, {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#0e1013',
        'editorGutter.background': '#0e1013',
        'editor.lineHighlightBackground': '#e2e2e80a',
        'editor.lineHighlightBorder': '#00000000',
        'editor.selectionBackground': '#10b98133',
        'editor.inactiveSelectionBackground': '#10b9811f',
        'editorLineNumber.foreground': '#bbcabf80',
        'editorLineNumber.activeForeground': '#bbcabf',
        'editorCursor.foreground': '#10b981',
        'editorSuggestWidget.background': '#1a1c20',
        'editorSuggestWidget.border': '#232730',
        'editorWidget.background': '#1a1c20',
        'editorWidget.border': '#232730',
        'editorHoverWidget.background': '#1a1c20',
        'editorHoverWidget.border': '#232730',
      },
    })

    return api
  })()

  return pending
}

let taught: Promise<void> | null = null

/**
 * Registra as declarações da engine e liga a verificação de tipos. Uma vez só:
 * o Monaco guarda isso globalmente, e registrar de novo duplicaria tudo.
 *
 * Guarda a promessa, e não um booleano: com um booleano marcado antes dos await,
 * uma falha de rede ficaria gravada como sucesso, e a tentativa seguinte abriria o
 * editor sem declaração nenhuma — todo `import from 'stealthy'` em vermelho, sem dizer
 * por quê. Assim a falha se repete, e quem chamou fica sabendo.
 */
export function teachEngine(monaco: MonacoApi): Promise<void> {
  taught ??= teach(monaco).catch((problem: unknown) => {
    taught = null
    throw problem
  })

  return taught
}

async function teach(monaco: MonacoApi): Promise<void> {
  // Em 0.56 o serviço de TypeScript saiu de `languages` e virou namespace de topo.
  const typescript = monaco.typescript
  typescript.typescriptDefaults.setCompilerOptions({
    target: typescript.ScriptTarget.ES2020,
    module: typescript.ModuleKind.ESNext,
    moduleResolution: typescript.ModuleResolutionKind.NodeJs,
    strict: true,
    noEmit: true,
    allowNonTsExtensions: true,
  })

  const manifest = JSON.parse(await fetchFile(`${TYPES_ROOT}/manifest.json`)) as {
    files?: unknown
  }

  if (!Array.isArray(manifest.files)) {
    throw new Error('A lista de tipos da engine está corrompida. Rode `npm run types`.')
  }

  const declarations = await Promise.all(
    manifest.files.map(async (name: string) => ({
      name,
      text: await fetchFile(`${TYPES_ROOT}/${name}`),
    })),
  )

  for (const declaration of declarations) {
    typescript.typescriptDefaults.addExtraLib(declaration.text, `${TYPES_AT}/${declaration.name}`)
  }
}

/** A URI de um arquivo do projeto dentro do Monaco. */
export function uriFor(monaco: MonacoApi, file: string): Monaco.Uri {
  return monaco.Uri.parse(`file:///${file}`)
}
