import { actionAvailability } from './actions'

import type { ActionInputs, Tab } from './actions'

export type CommandId =
  | 'open'
  | 'save'
  | 'export'
  | 'close'
  | 'play'
  | 'pause'
  | 'tab-scene'
  | 'tab-code'
  | 'tab-blocks'
  | 'clear-console'

/** O que a lista de menus precisa saber: as entradas da regra de `disabled` e mais dois fatos. */
export interface MenuState extends ActionInputs {
  tab: Tab
  /** A partida está congelada pelo botão Pausar; só faz sentido enquanto `playing`. */
  paused: boolean
  messageCount: number
}

export interface Command {
  id: CommandId
  label: string
  /** Rótulo curto, para o botão da barra de ferramentas. */
  short: string
  disabled: boolean
  /** Por que o comando está cinza; é o `title` do item. Só existe quando `disabled` é verdadeiro. */
  title?: string
  /** Presente nas abas: diz qual delas é a que está aberta. */
  checked?: boolean
}

export interface Menu {
  id: string
  label: string
  commands: Command[]
}

const TAB_LABELS: Record<Tab, string> = {
  scene: 'Cena',
  code: 'Código',
  blocks: 'Blocos',
}

const WAIT_FOR_WORK = 'Espere o trabalho em andamento terminar.'

/**
 * Os menus do editor e o estado de cada comando. É função pura de propósito: a lista e a regra de
 * `disabled` são o que decide se o usuário alcança uma ação, e é o que os testes seguram. A regra
 * vem de `actionAvailability`, a mesma que a barra de ferramentas usa; aqui só se acrescenta o
 * motivo de cada item cinza.
 */
export function menus(state: MenuState): Menu[] {
  const availability = actionAvailability(state)

  const open: Command = {
    id: 'open',
    label: 'Abrir projeto…',
    short: 'Abrir',
    disabled: availability.open.disabled,
    title: availability.open.disabled ? WAIT_FOR_WORK : undefined,
  }

  const save: Command = {
    id: 'save',
    label: 'Salvar',
    short: 'Salvar',
    disabled: availability.save.disabled,
    title: !availability.save.disabled
      ? undefined
      : state.busy
        ? WAIT_FOR_WORK
        : !state.hasProject
          ? 'Abra um projeto para salvar.'
          : 'Não há mudanças para salvar.',
  }

  const exportGame: Command = {
    id: 'export',
    label: 'Exportar jogo…',
    short: state.exporting ? 'Exportando…' : 'Exportar',
    disabled: availability.export.disabled,
    title: !availability.export.disabled
      ? undefined
      : (availability.export.reason ??
        (state.busy
          ? WAIT_FOR_WORK
          : !state.hasProject
            ? 'Abra um projeto para exportar.'
            : 'Exportar o jogo é no aplicativo: o navegador não tem o que fazer aqui.')),
  }

  const close: Command = {
    id: 'close',
    label: 'Fechar projeto',
    short: 'Fechar',
    disabled: availability.close.disabled,
    title: !availability.close.disabled
      ? undefined
      : state.busy
        ? WAIT_FOR_WORK
        : 'Não há projeto aberto.',
  }

  const playDisabled = availability.play.disabled || !state.hasProject
  const play: Command = {
    id: 'play',
    label: state.playing ? 'Parar' : 'Jogar',
    short: state.playing ? 'Parar' : 'Jogar',
    disabled: playDisabled,
    title: !playDisabled
      ? undefined
      : !state.hasProject
        ? 'Abra um projeto para jogar.'
        : 'Espere a exportação terminar.',
  }

  const pause: Command = {
    id: 'pause',
    label: state.paused ? 'Continuar' : 'Pausar',
    short: state.paused ? 'Continuar' : 'Pausar',
    disabled: !state.playing,
    title: state.playing ? undefined : 'Só dá para pausar com o jogo rodando. Aperte Jogar primeiro.',
  }

  const tabDisabled = availability.tabs.disabled || !state.hasProject
  const tab = (id: Tab): Command => ({
    id: `tab-${id}`,
    label: TAB_LABELS[id],
    short: TAB_LABELS[id],
    disabled: tabDisabled,
    title: !tabDisabled
      ? undefined
      : !state.hasProject
        ? 'Abra um projeto para ver este painel.'
        : 'Pare o jogo para trocar de painel.',
    checked: state.hasProject && state.tab === id,
  })

  const clearConsole: Command = {
    id: 'clear-console',
    label: 'Limpar console',
    short: 'Limpar console',
    disabled: state.messageCount === 0,
    title: state.messageCount === 0 ? 'O console já está vazio.' : undefined,
  }

  return [
    { id: 'file', label: 'Arquivo', commands: [open, save, exportGame, close] },
    { id: 'game', label: 'Jogo', commands: [play, pause] },
    {
      id: 'view',
      label: 'Exibir',
      commands: [tab('scene'), tab('code'), tab('blocks'), clearConsole],
    },
  ]
}

/** O comando de um id, dentro da lista que `menus` devolveu; a barra de ferramentas lê por aqui. */
export function findCommand(list: Menu[], id: CommandId): Command {
  for (const menu of list) {
    const command = menu.commands.find((candidate) => candidate.id === id)
    if (command !== undefined) return command
  }

  throw new Error(`Comando ${id} não está em nenhum menu.`)
}
