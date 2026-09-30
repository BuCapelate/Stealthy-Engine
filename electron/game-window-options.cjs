/**
 * Nome e tamanho da janela do jogo exportado, tirados do `projeto.json`. Fica fora do
 * game-main.cjs para ser testado sem Electron: ler o projeto do disco é borda, e o que se
 * decide aqui é a primeira coisa que quem joga vê.
 *
 * Arquivo estranho aqui só custa o nome e o tamanho: quem diz o que está errado é a página,
 * que valida o projeto e mostra a frase.
 */

/** A marca de ordem de bytes que o Bloco de Notas deixa no começo do arquivo que salva. */
const BOM = String.fromCharCode(0xfeff)

/** Ampliação e tamanho quando o projeto não diz: o padrão da engine, 320×180, vezes 3. */
const FALLBACK_SCALE = 3
const FALLBACK_SIZE = { width: 320 * FALLBACK_SCALE, height: 180 * FALLBACK_SCALE }

function positiveInteger(value) {
  return Number.isInteger(value) && value > 0 ? value : null
}

/**
 * O `projeto.json` já lido, ou `null` quando o texto não traz um objeto JSON. O que não é
 * objeto simples cai fora porque o resto daqui lê campos do que vier.
 */
function parseProject(text) {
  if (typeof text !== 'string') return null

  try {
    // Editor de texto do Windows costuma salvar com BOM, e o JSON.parse não aceita. Sem esta
    // remoção, abrir o `projeto.json` no Bloco de Notas e salvar fazia a janela abrir com o
    // nome do app e o tamanho de reserva, calada — a página do jogo não reclamava, porque
    // `Response.json()` tolera o BOM. `tools/build-game.mjs` e `game-save.cjs` removem o mesmo.
    // O BOM é escrito pelo número, e nunca como caractere: literal, ele some da vista de quem
    // lê este arquivo e some também de uma busca por ele.
    const parsed = JSON.parse(text.startsWith(BOM) ? text.slice(BOM.length) : text)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * Nome e tamanho da janela, a partir do texto do `projeto.json`. `text` é `null` quando o
 * arquivo não deu para ler, e `fallbackTitle` é o nome que vale quando o projeto não diz o dele.
 */
function windowOptionsFromText(text, fallbackTitle) {
  const project = parseProject(text)
  if (project === null) return { title: fallbackTitle, ...FALLBACK_SIZE }

  const scale = positiveInteger(project.scale) ?? FALLBACK_SCALE
  const width = positiveInteger(project.width)
  const height = positiveInteger(project.height)

  return {
    title: typeof project.name === 'string' ? project.name : fallbackTitle,
    width: width === null ? FALLBACK_SIZE.width : width * scale,
    height: height === null ? FALLBACK_SIZE.height : height * scale,
  }
}

module.exports = { FALLBACK_SCALE, FALLBACK_SIZE, windowOptionsFromText }
