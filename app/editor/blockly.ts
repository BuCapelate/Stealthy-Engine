import { BLOCK_DEFINITIONS, TOOLBOX } from '@/blocks'

import type * as Blockly from 'blockly'

/**
 * Traz o Blockly para a memória e ensina a ele as peças da engine.
 *
 * Entra por import dinâmico, e não junto com a página: é a mesma lição do compilador
 * do TypeScript, que carregado de saída travava a interface antes de ela existir. Quem
 * só está mexendo na cena não paga por ele.
 *
 * A mídia vem de `public/blockly`, por cópia local, porque o aplicativo tem que abrir
 * sem internet. Quem põe a pasta lá é o `npm install`.
 */

/** A API do Blockly, como o resto do editor a enxerga. */
export type BlocklyApi = typeof Blockly

/** Onde os ícones e sons do Blockly moram, servidos pelo Next. */
const MEDIA = '/blockly/media/'

/** Nome do tema escuro das áreas de trabalho. */
const DARK_THEME_NAME = 'stealthy-dark'

let pending: Promise<BlocklyApi> | null = null
let darkTheme: Blockly.Theme | undefined

/** Carrega o Blockly, já em pt-BR e com as peças registradas. Uma vez só. */
export function loadBlockly(): Promise<BlocklyApi> {
  pending ??= importBlockly().catch((problem: unknown) => {
    // Falha não fica gravada como sucesso: a próxima tentativa carrega de novo.
    pending = null
    throw problem
  })

  return pending
}

async function importBlockly(): Promise<BlocklyApi> {
  const [blockly, messages] = await Promise.all([import('blockly'), import('blockly/msg/pt-br')])

  // A interface da engine é em pt-BR, e a das peças também. O cast é porque o módulo de
  // mensagens é declarado sem tipo de índice, e o setLocale só pede o mapa de textos.
  blockly.setLocale(messages as unknown as Record<string, string>)
  blockly.defineBlocksWithJsonArray(BLOCK_DEFINITIONS)

  return blockly
}

function defineDarkTheme(blockly: BlocklyApi): Blockly.Theme {
  // Os hexadecimais são os de app/globals.css, porque o Blockly não lê variável CSS.
  // A base Classic mantém as cores das peças.
  return blockly.Theme.defineTheme(DARK_THEME_NAME, {
    name: DARK_THEME_NAME,
    base: blockly.Themes.Classic,
    componentStyles: {
      workspaceBackgroundColour: '#111317',
      toolboxBackgroundColour: '#1a1c20',
      toolboxForegroundColour: '#e2e2e8',
      flyoutBackgroundColour: '#1e2024',
      flyoutForegroundColour: '#e2e2e8',
      flyoutOpacity: 0.95,
      scrollbarColour: '#bbcabf',
      scrollbarOpacity: 0.3,
      insertionMarkerColour: '#e2e2e8',
      insertionMarkerOpacity: 0.3,
    },
  })
}

/** Abre uma área de trabalho dentro do elemento, com a caixa de peças da engine. */
export function openWorkspace(
  blockly: BlocklyApi,
  host: HTMLElement,
): Blockly.WorkspaceSvg {
  return blockly.inject(host, {
    toolbox: TOOLBOX,
    media: MEDIA,
    renderer: 'zelos',
    theme: (darkTheme ??= defineDarkTheme(blockly)),
    trashcan: true,
    zoom: { controls: true, startScale: 0.9 },
    // Sem som: o clique de cada peça encaixada distrai mais do que ajuda quem começa.
    sounds: false,
  })
}
