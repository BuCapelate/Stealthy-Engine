import { describe, expect, test } from 'vitest'

import windowOptions from './game-window-options.cjs'

/**
 * O que a janela do jogo exportado mostra quando o `projeto.json` está bom, e o que ela faz
 * quando não está. O caso do BOM é o que motivou este arquivo: o `projeto.json` salvo no Bloco
 * de Notas era copiado com BOM para o jogo, a página carregava — `Response.json()` tolera o
 * BOM — e só a janela abria com o nome do app e 960×540, sem uma linha de aviso.
 */

/** O BOM, escrito pelo número: literal, ele some da vista de quem lê este arquivo. */
const BOM = String.fromCharCode(0xfeff)

const APP_NAME = 'Stealthy'
const PROJECT = { name: 'Fuga do Castelo', width: 400, height: 240, scale: 2 }

/** O texto do projeto como ele chega do disco, com ou sem o BOM que o Windows costuma pôr. */
function projectText(project: unknown, withBom = false) {
  return `${withBom ? BOM : ''}${JSON.stringify(project, null, 2)}`
}

describe('o projeto manda no nome e no tamanho da janela', () => {
  test('sem BOM', () => {
    expect(windowOptions.windowOptionsFromText(projectText(PROJECT), APP_NAME)).toEqual({
      title: 'Fuga do Castelo',
      width: 800,
      height: 480,
    })
  })

  test('com BOM, que é como o Bloco de Notas salva', () => {
    // Sem a remoção do BOM este caso caía no fallback: título 'Stealthy' e 960×540.
    expect(windowOptions.windowOptionsFromText(projectText(PROJECT, true), APP_NAME)).toEqual({
      title: 'Fuga do Castelo',
      width: 800,
      height: 480,
    })
  })

  test('o BOM sai só do começo: um no meio do texto continua sendo JSON inválido', () => {
    const broken = `{"name":"Fuga"${BOM},"width":400,"height":240}`
    expect(windowOptions.windowOptionsFromText(broken, APP_NAME)).toEqual({
      title: APP_NAME,
      ...windowOptions.FALLBACK_SIZE,
    })
  })

  test('sem scale, a ampliação é 3', () => {
    const text = projectText({ name: 'Pega-moedas', width: 320, height: 180 })
    expect(windowOptions.windowOptionsFromText(text, APP_NAME)).toEqual({
      title: 'Pega-moedas',
      width: 320 * windowOptions.FALLBACK_SCALE,
      height: 180 * windowOptions.FALLBACK_SCALE,
    })
  })
})

describe('projeto que não serve só custa o nome e o tamanho', () => {
  test.each([
    ['JSON inválido', '{ isto não é json'],
    ['arquivo vazio', ''],
    ['JSON que não é objeto', '[1, 2, 3]'],
    ['o texto null', 'null'],
  ])('%s cai no nome do app e no tamanho de reserva', (_, text) => {
    expect(windowOptions.windowOptionsFromText(text, APP_NAME)).toEqual({
      title: APP_NAME,
      ...windowOptions.FALLBACK_SIZE,
    })
  })

  test('arquivo que não deu para ler chega como null e cai no mesmo lugar', () => {
    expect(windowOptions.windowOptionsFromText(null, APP_NAME)).toEqual({
      title: APP_NAME,
      ...windowOptions.FALLBACK_SIZE,
    })
  })

  test('o tamanho de reserva é o padrão da engine ampliado', () => {
    expect(windowOptions.FALLBACK_SIZE).toEqual({ width: 960, height: 540 })
  })

  test.each([
    ['nome que não é texto', { name: 42, width: 400, height: 240 }],
    ['sem nome', { width: 400, height: 240 }],
  ])('%s usa o nome do app, e o tamanho do projeto fica', (_, project) => {
    const options = windowOptions.windowOptionsFromText(projectText(project), APP_NAME)
    expect(options.title).toBe(APP_NAME)
    expect(options.width).toBe(400 * windowOptions.FALLBACK_SCALE)
  })

  test.each([
    ['tamanho zero', { width: 0, height: 0 }],
    ['tamanho negativo', { width: -400, height: -240 }],
    ['tamanho quebrado', { width: 400.5, height: 240.5 }],
    ['tamanho em texto', { width: '400', height: '240' }],
    ['sem tamanho nenhum', { name: 'Fuga do Castelo' }],
  ])('%s vira o tamanho de reserva', (_, project) => {
    const options = windowOptions.windowOptionsFromText(projectText(project), APP_NAME)
    expect({ width: options.width, height: options.height }).toEqual(windowOptions.FALLBACK_SIZE)
  })

  test('scale inválido não encolhe nem estoura a janela: vale 3', () => {
    const text = projectText({ width: 320, height: 180, scale: 0 })
    const options = windowOptions.windowOptionsFromText(text, APP_NAME)
    expect({ width: options.width, height: options.height }).toEqual(windowOptions.FALLBACK_SIZE)
  })
})
