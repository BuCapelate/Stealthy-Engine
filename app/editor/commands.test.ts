import { describe, expect, test } from 'vitest'

import { findCommand, menus } from './commands'

import type { Command, CommandId, MenuState } from './commands'

/**
 * Sem estes testes o menu poderia sumir e o gate continuaria verde. Eles seguram que cada menu
 * existe, que cada comando está onde o usuário o procura e que o item cinza diz por que está cinza.
 */

const ready = (): MenuState => ({
  busy: false,
  dirty: true,
  playing: false,
  exporting: false,
  hasProject: true,
  storeKind: 'electron',
  tab: 'scene',
  paused: false,
  messageCount: 2,
})

function find(state: MenuState, id: CommandId): Command {
  for (const menu of menus(state)) {
    const command = menu.commands.find((candidate) => candidate.id === id)
    if (command !== undefined) return command
  }
  throw new Error(`Comando ${id} não está em nenhum menu.`)
}

describe('menus', () => {
  test('existem os menus Arquivo, Jogo e Exibir, e cada um tem comandos', () => {
    const list = menus(ready())

    expect(list.map((menu) => menu.label)).toEqual(['Arquivo', 'Jogo', 'Exibir'])
    for (const menu of list) expect(menu.commands.length).toBeGreaterThan(0)
  })

  test('cada comando aparece em um menu só', () => {
    const ids = menus(ready()).flatMap((menu) => menu.commands.map((command) => command.id))

    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(
      expect.arrayContaining([
        'open',
        'save',
        'export',
        'close',
        'play',
        'tab-scene',
        'tab-code',
        'tab-blocks',
        'clear-console',
      ]),
    )
  })

  test('Arquivo guarda abrir, salvar, exportar e fechar; Jogo guarda jogar', () => {
    const [file, game] = menus(ready())

    expect(file.commands.map((command) => command.id)).toEqual(['open', 'save', 'export', 'close'])
    expect(game.commands.map((command) => command.id)).toEqual(['play', 'pause'])
  })

  test('com projeto sujo, parado e no aplicativo, nada fica cinza além de Pausar', () => {
    const state = ready()

    for (const menu of menus(state)) {
      for (const command of menu.commands.filter((candidate) => candidate.id !== 'pause')) {
        expect(command.disabled).toBe(false)
        expect(command.title).toBeUndefined()
      }
    }
  })

  test('Pausar fica cinza com o jogo parado, e o motivo manda jogar primeiro', () => {
    const command = find(ready(), 'pause')

    expect(command.disabled).toBe(true)
    expect(command.title).toContain('Jogar')
  })

  test('jogando, Pausar vale; pausado, o mesmo botão vira Continuar', () => {
    const running = find({ ...ready(), playing: true }, 'pause')
    const frozen = find({ ...ready(), playing: true, paused: true }, 'pause')

    expect(running.disabled).toBe(false)
    expect(running.title).toBeUndefined()
    expect(frozen.disabled).toBe(false)
    expect(frozen.short).not.toBe(running.short)
    expect(frozen.label).toBe(frozen.short)
  })

  test('pausar não trava Parar nem as outras ações do jogo', () => {
    const state: MenuState = { ...ready(), playing: true, paused: true }

    expect(find(state, 'play').disabled).toBe(false)
    expect(find(state, 'play').label).toBe('Parar')
  })

  test('sem projeto, tudo que depende dele fica cinza e diz o que fazer', () => {
    const state: MenuState = { ...ready(), hasProject: false, dirty: false }

    for (const id of ['save', 'export', 'play', 'tab-scene', 'tab-code', 'tab-blocks'] as const) {
      const command = find(state, id)
      expect(command.disabled).toBe(true)
      expect(command.title).toContain('Abra um projeto')
    }

    expect(find(state, 'open').disabled).toBe(false)
  })

  test('Salvar fica cinza sem mudança, e o motivo é esse', () => {
    const command = find({ ...ready(), dirty: false }, 'save')

    expect(command.disabled).toBe(true)
    expect(command.title).toContain('mudanças')
  })

  test('com trabalho em andamento, Abrir, Salvar, Exportar e Fechar esperam', () => {
    const state: MenuState = { ...ready(), busy: true }

    for (const id of ['open', 'save', 'export', 'close'] as const) {
      const command = find(state, id)
      expect(command.disabled).toBe(true)
      expect(command.title).toContain('Espere')
    }
  })

  test('jogando, Exportar e as abas ficam cinza, e Parar continua ao alcance', () => {
    const state: MenuState = { ...ready(), playing: true }

    expect(find(state, 'export').disabled).toBe(true)
    expect(find(state, 'export').title).toContain('Pare o jogo')

    for (const id of ['tab-scene', 'tab-code', 'tab-blocks'] as const) {
      expect(find(state, id).disabled).toBe(true)
      expect(find(state, id).title).toContain('Pare o jogo')
    }

    expect(find(state, 'play').disabled).toBe(false)
    expect(find(state, 'play').label).toBe('Parar')
  })

  test('fora do aplicativo, Exportar fica cinza e diz que é no aplicativo', () => {
    const command = find({ ...ready(), storeKind: 'memory' }, 'export')

    expect(command.disabled).toBe(true)
    expect(command.title).toContain('aplicativo')
  })

  test('durante a exportação, Jogar espera', () => {
    const command = find({ ...ready(), exporting: true, busy: true }, 'play')

    expect(command.disabled).toBe(true)
    expect(command.title).toBeDefined()
  })

  test('a aba aberta vem marcada, e só ela', () => {
    const checked = menus({ ...ready(), tab: 'code' })
      .flatMap((menu) => menu.commands)
      .filter((command) => command.checked === true)
      .map((command) => command.id)

    expect(checked).toEqual(['tab-code'])
  })

  test('Limpar console só vale com mensagem para limpar', () => {
    expect(find({ ...ready(), messageCount: 0 }, 'clear-console').disabled).toBe(true)
    expect(find({ ...ready(), messageCount: 1 }, 'clear-console').disabled).toBe(false)
  })

  test('Limpar console funciona também sem projeto', () => {
    const state: MenuState = { ...ready(), hasProject: false, dirty: false, messageCount: 3 }

    expect(find(state, 'clear-console').disabled).toBe(false)
  })

  test('Fechar projeto está em Arquivo e só vale com projeto aberto', () => {
    const open = find(ready(), 'close')
    const without = find({ ...ready(), hasProject: false, dirty: false }, 'close')

    expect(open.disabled).toBe(false)
    expect(without.disabled).toBe(true)
    expect(without.title).toContain('projeto')
  })

  test('cada comando de ação tem um rótulo curto para a barra de ferramentas', () => {
    const state = ready()

    for (const menu of menus(state)) {
      for (const command of menu.commands) expect(command.short.length).toBeGreaterThan(0)
    }

    expect(find({ ...state, exporting: true }, 'export').short).not.toBe(find(state, 'export').short)
  })

  test('findCommand acha o comando e recusa id que nenhum menu tem', () => {
    const list = menus(ready())

    expect(findCommand(list, 'save').id).toBe('save')
    expect(() => findCommand([], 'save')).toThrow()
  })
})
