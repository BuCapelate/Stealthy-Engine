'use client'

import { runCommand } from './actions'
import { findCommand, menus } from './commands'

import type { ActionHooks } from './actions'
import type { Command, CommandId, MenuState } from './commands'

const BUTTON =
  'rounded px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40'
const NEUTRAL = `${BUTTON} bg-pane-raised text-text hover:bg-pane-border`
const PRIMARY = `${BUTTON} bg-accent text-accent-text hover:opacity-90`
const TAB = 'rounded px-3 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-40'

/** A barra de ferramentas. Rótulo, `disabled` e `title` vêm de `commands.ts`, os mesmos do menu. */
export function Toolbar({ state, hooks }: { state: MenuState; hooks: ActionHooks }) {
  const list = menus(state)

  const button = (id: CommandId, className: string) => {
    const command: Command = findCommand(list, id)

    return (
      <button
        key={id}
        type="button"
        onClick={() => runCommand(id, state.playing, hooks)}
        disabled={command.disabled}
        title={command.title}
        className={className}
      >
        {command.short}
      </button>
    )
  }

  return (
    <div
      className="grid grid-cols-3 items-center gap-2"
      role="toolbar"
      aria-label="Ferramentas"
    >
      <div className="flex items-center gap-2 justify-self-start">
        {button('open', NEUTRAL)}
        {button('save', NEUTRAL)}
      </div>

      <div className="flex items-center gap-2 justify-self-center">
        {button('play', PRIMARY)}
        {button('pause', NEUTRAL)}
      </div>

      <div className="flex items-center gap-2 justify-self-end">{button('export', NEUTRAL)}</div>
    </div>
  )
}

/** As abas do editor: Cena, Código e Blocos, montadas pelos mesmos comandos da barra. */
export function EditorTabs({ state, hooks }: { state: MenuState; hooks: ActionHooks }) {
  const list = menus(state)

  const tab = (id: CommandId) => {
    const command = findCommand(list, id)

    return (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={command.checked}
        onClick={() => runCommand(id, state.playing, hooks)}
        disabled={command.disabled}
        title={command.title}
        className={`${TAB} ${command.checked ? 'border-b-2 border-accent bg-pane-raised text-accent' : 'border-b-2 border-transparent text-text-muted hover:text-text'}`}
      >
        {command.short}
      </button>
    )
  }

  return (
    <div className="flex items-center gap-1" role="tablist">
      {tab('tab-scene')}
      {tab('tab-code')}
      {tab('tab-blocks')}
    </div>
  )
}
