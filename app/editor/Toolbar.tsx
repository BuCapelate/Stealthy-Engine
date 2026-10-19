'use client'

import { runCommand } from './actions'
import { findCommand, menus } from './commands'

import type { ActionHooks } from './actions'
import type { Command, CommandId, MenuState } from './commands'

const BUTTON =
  'rounded px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40'
const NEUTRAL = `${BUTTON} bg-neutral-800 text-neutral-100 hover:bg-neutral-700`
const PRIMARY = `${BUTTON} bg-emerald-500 text-neutral-950 hover:bg-emerald-400`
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
        className={`${TAB} ${command.checked ? 'bg-neutral-700 text-neutral-100' : 'text-neutral-400 hover:text-neutral-200'}`}
      >
        {command.short}
      </button>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Ferramentas">
      {button('open', PRIMARY)}
      {button('save', NEUTRAL)}

      <div className="flex items-center gap-1 rounded bg-neutral-900 p-1" role="tablist">
        {tab('tab-scene')}
        {tab('tab-code')}
        {tab('tab-blocks')}
      </div>

      {button('play', NEUTRAL)}
      {button('pause', NEUTRAL)}
      {button('export', NEUTRAL)}
    </div>
  )
}
