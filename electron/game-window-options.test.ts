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

describe('o ícone da janela é o nome que o projeto pede, e só se o nome for seguro', () => {
  const sizeOnly = { title: 'Fuga do Castelo', width: 800, height: 480 }

  test('nome seguro sai como iconName, sem mexer no resto', () => {
    const text = projectText({ ...PROJECT, icon: 'icone.png' })
    expect(windowOptions.windowOptionsFromText(text, APP_NAME)).toEqual({
      ...sizeOnly,
      iconName: 'icone.png',
    })
  })

  test('projeto sem icon não traz iconName nem aviso', () => {
    const options = windowOptions.windowOptionsFromText(projectText(PROJECT), APP_NAME)
    expect(options).not.toHaveProperty('iconName')
    expect(options).not.toHaveProperty('iconWarning')
  })

  test('com BOM o ícone também é lido', () => {
    const text = projectText({ ...PROJECT, icon: 'icone.ico' }, true)
    expect(windowOptions.windowOptionsFromText(text, APP_NAME)).toHaveProperty(
      'iconName',
      'icone.ico',
    )
  })

  test.each([
    ['caminho com barra', '../segredo.png'],
    ['pasta dentro de assets', 'sub/icone.png'],
    ['barra invertida', String.raw`sub\icone.png`],
    ['caminho absoluto', '/etc/passwd'],
    ['unidade de disco', String.raw`C:\Windows\icone.png`],
    ['só ponto', '..'],
    ['nome reservado do Windows', 'NUL.png'],
    ['vazio', ''],
    ['número', 42],
  ])('%s é recusado com frase, e a janela fica sem iconName', (_, icon) => {
    const text = projectText({ ...PROJECT, icon })
    const options = windowOptions.windowOptionsFromText(text, APP_NAME)

    expect(options).not.toHaveProperty('iconName')
    expect(options.iconWarning).toContain('ícone padrão')
    expect(options.iconWarning).toContain('pasta assets')
    expect({ title: options.title, width: options.width, height: options.height }).toEqual(
      sizeOnly,
    )
  })

  test('icon null no JSON conta como ausente', () => {
    const text = projectText({ ...PROJECT, icon: null })
    expect(windowOptions.windowOptionsFromText(text, APP_NAME)).toEqual(sizeOnly)
  })

  test('projeto ilegível não pede ícone', () => {
    expect(windowOptions.windowOptionsFromText('{ nada', APP_NAME)).not.toHaveProperty('iconName')
  })
})
